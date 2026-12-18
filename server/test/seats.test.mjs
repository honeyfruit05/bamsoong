// 좌석 상태 4단계와 유령 만석 방지, 설비 3단계: PIN 확인, 오래된 값은 stale, 손님 테이블 메뉴에 보임, 표가 없어도 화면이 열림
// PIN 시드 없이 돈다: 시험용 가게를 직접 넣는다 (시험용 PIN)
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { seatNow, SEAT, seatRank } from '../src/bamtable.js';

// 계산만
const T0 = new Date('2026-12-18T12:00:00Z'), ago = (m) => new Date(T0.getTime() - m * 60000).toISOString();
assert.equal(seatNow(null, T0), null);
assert.equal(seatNow({ state: 'nope', state_at: ago(1) }, T0), null);
assert.equal(seatNow({ state: 'full', state_at: ago(59) }, T0), 'full');
assert.equal(seatNow({ state: 'full', state_at: ago(61) }, T0), 'stale', '만석은 60분 뒤 변동 확인 필요');
assert.equal(seatNow({ state: 'free', state_at: ago(179) }, T0), 'free');
assert.equal(seatNow({ state: 'few', state_at: ago(181) }, T0), 'stale', '다른 상태는 3시간 뒤');
assert.equal(seatNow({ state: 'some', state_at: 'garbage' }, T0), 'stale');
assert.deepEqual(SEAT.states, ['free', 'some', 'few', 'full']);

const make = (withTable) => {
  const DB = makeD1();
  let sql = fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8');
  if (!withTable) sql = sql.replace(/CREATE TABLE IF NOT EXISTS shop_seats[^;]*;/, '');
  DB.exec(sql); DB.exec(fs.readFileSync(new URL('../seed/bamtable.sql', import.meta.url), 'utf8'));
  DB.exec(`INSERT INTO shops (id, name, lat, lng, shop_pin) VALUES ('S90301', '(예시) 시험 좌석집', 37.5414, 127.0582, 'test-pin'), ('S90302', '(예시) 시험 옆집', 37.5415, 127.0583, 'test-pin2');
    INSERT INTO alley_shops VALUES ('DEMO','S90301'), ('DEMO','S90302'); INSERT INTO badges (shop_id, state) VALUES ('S90301','on'), ('S90302','on');`);
  const env = { DB, OPS_TOKEN: 'x' };
  return async (method, path, body, pin) => {
    const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...(pin ? { 'x-shop-pin': pin } : {}) }, body: body ? JSON.stringify(body) : undefined }), env);
    return { status: res.status, json: await res.json(), DB };
  };
};

const call = make(true);
const seatOf = async (id) => (await call('GET', '/api/menu?alley=DEMO')).json.shops.find((s) => s.id === id);
assert.equal((await seatOf('S90301')).seat, null, '누르기 전에는 비어 있다');
// PIN 없이, 틀린 PIN, 남의 PIN은 401
assert.equal((await call('POST', '/api/bshop/S90301/seats', { state: 'full' })).status, 401);
assert.equal((await call('POST', '/api/bshop/S90301/seats', { state: 'full' }, 'wrong')).status, 401);
assert.equal((await call('POST', '/api/bshop/S90301/seats', { state: 'full' }, 'test-pin2')).status, 401);
assert.equal((await call('POST', '/api/bshop/S90301/seats', { state: 'packed' }, 'test-pin')).status, 400);
let r = await call('POST', '/api/bshop/S90301/seats', { state: 'few' }, 'test-pin');
assert.equal(r.json.seats.state, 'few'); assert.equal(r.json.seats.kind, null);
r = await call('POST', '/api/bshop/S90301/seats', { kind: 'semi' }, 'test-pin');
assert.equal(r.json.seats.state, 'few', '설비만 바꿔도 상태는 그대로'); assert.equal(r.json.seats.kind, 'semi');
const s1 = await seatOf('S90301');
assert.equal(s1.seat, 'few'); assert.equal(s1.seat_kind, 'semi');
assert.equal((await seatOf('S90302')).seat, null, '다른 가게는 그대로');
// 가게 화면
const home = (await call('GET', '/api/bshop/S90301/home', null, 'test-pin')).json;
assert.equal(home.seats.state, 'few'); assert.equal(home.seats.kind, 'semi');
// 만석으로 둔 채 61분이 지나면 손님에게는 변동 확인 필요
await call('POST', '/api/bshop/S90301/seats', { state: 'full' }, 'test-pin');
r.DB.raw.prepare("UPDATE shop_seats SET state_at=? WHERE shop_id='S90301'").run(new Date(Date.now() - 61 * 60000).toISOString());
assert.equal((await seatOf('S90301')).seat, 'stale');
await call('POST', '/api/bshop/S90301/seats', { state: 'full' }, 'test-pin');
assert.equal((await seatOf('S90301')).seat, 'full', '다시 누르면 새로 센다');
assert.equal((await seatOf('S90301')).seat_kind, 'semi');

// 손님 테이블 메뉴는 잔여석이 많은 순서로 보인다: 여유 → 보통 → 임박 → 모름 → 만석
const order = async () => (await call('GET', '/api/menu?alley=DEMO')).json.shops.map((x) => x.id).filter((id) => id.startsWith('S903'));
assert.deepEqual(await order(), ['S90302', 'S90301'], '만석은 모름보다 뒤');
await call('POST', '/api/bshop/S90302/seats', { state: 'some' }, 'test-pin2');
await call('POST', '/api/bshop/S90301/seats', { state: 'free' }, 'test-pin');
assert.deepEqual(await order(), ['S90301', 'S90302'], '여유가 보통보다 앞');
assert.deepEqual(['full', null, 'stale', 'few', 'some', 'free'].sort((x, y) => seatRank(x) - seatRank(y)), ['free', 'some', 'few', null, 'stale', 'full']);

// 표가 없는 배포본: 가게 화면과 테이블 메뉴는 열리고 좌석 값만 비어 있다
const old = make(false);
assert.equal((await old('GET', '/api/menu?alley=DEMO')).status, 200);
assert.equal((await old('GET', '/api/menu?alley=DEMO')).json.shops[0].seat, null);
assert.equal((await old('GET', '/api/bshop/S90301/home', null, 'test-pin')).json.seats.state, null);
console.log('seats ok');
