// 골목 데이터판: 누구나 골목 합계만(가게 이름 없음), 가입 가게는 PIN으로 우리 가게 숫자까지, 성적표와 같은 숫자
// PIN 시드 없이 돈다: 시험용 가게를 직접 넣는다 (시험용 PIN)
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/bamtable.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
DB.exec(`INSERT INTO shops (id, name, lat, lng, shop_pin) VALUES ('S90401', '(예시) 데이터 포차', 37.5414, 127.0582, 'pin-a'), ('S90402', '(예시) 데이터 바', 37.5415, 127.0583, 'pin-b'), ('S90403', '(예시) 데이터 밖', 37.5415, 127.0583, 'pin-c');
  INSERT INTO alley_shops VALUES ('DEMO','S90401'), ('DEMO','S90402'); INSERT INTO badges (shop_id, state) VALUES ('S90401','on'), ('S90402','on');
  INSERT OR REPLACE INTO kv (k, v) VALUES ('venue_since', '2000-01-01T00:00:00.000Z');`);
const env = { DB, OPS_TOKEN: 'x' };
const call = async (method, path, body, pin) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...(pin ? { 'x-shop-pin': pin } : {}) }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};
// 손님 기록: 세 팀이 앉고(한 팀은 일본어), 가게 확인 4번(포차 3, 바 1)
const codes = [], sits = [];
for (const [i, lang] of [[1, 'ko'], [2, 'ja'], [3, 'en']]) { const v = (await call('POST', '/api/visit', { alley: 'DEMO', table: i, g: 'a'.repeat(15) + i, lang })).json; codes.push(v.code); sits.push(v.sitting); }
for (const [shop, pin, c] of [['S90401', 'pin-a', codes[0]], ['S90401', 'pin-a', codes[1]], ['S90401', 'pin-a', codes[2]], ['S90402', 'pin-b', codes[0]]]) assert.equal((await call('POST', '/api/confirm', { shop, code: c }, pin)).status, 200);

// 야장 캐릭터: 평가 2건이면 아직 없고, 3건째에 가장 많이 고른 꼬리표가 붙는다
const rate = (i, vibes) => call('POST', '/api/rate', { sitting: sits[i], again: true, vibes });
await rate(0, ['cozy', 'local']); await rate(1, ['cozy']);
let rt = (await call('GET', '/api/data?alley=DEMO')).json.rating;
assert.equal(rt.n, 2); assert.equal(rt.need, 1); assert.deepEqual(rt.character, []);
await rate(2, ['cozy', 'local']);
rt = (await call('GET', '/api/data?alley=DEMO')).json.rating;
assert.deepEqual(rt.character, ['cozy', 'local']); assert.deepEqual(rt.tags.map((t) => [t.k, t.n]), [['cozy', 3], ['local', 2]]); assert.equal(rt.again, 1);
const pub = await call('GET', '/api/data?alley=DEMO');
assert.equal(pub.status, 200);
assert.equal(pub.json.guest.sittings, 3); assert.equal(pub.json.guest.visits, 4);
assert.deepEqual(pub.json.shops.visits, [3, 1], '가게별 분포');
assert.equal(pub.json.mine, undefined, 'PIN 없으면 우리 가게 숫자 없음');
// 추천 순서(손님 화면에 그대로 보이는 값)만 가게 이름이 있고, 이용 수는 이름과 함께 오지 않는다
const { rank, seat_count, ...rest } = pub.json;
assert.ok(!JSON.stringify(rest).includes('데이터 포차') && !JSON.stringify(rest).includes('S90401'), '추천 순서 밖에는 가게 이름과 번호가 없다');
assert.ok(rank.every((r) => !('visits' in r)), '추천 순서에 이용 수가 없다');
assert.deepEqual(rank.map((r) => r.rank), [1, 2]); assert.equal(seat_count.none, 2);
// 잔여석이 순서를 바꾼다: 두 번째였던 가게가 여유를 누르면 1위, 원래 순서(base)는 그대로
const second = rank[1].id, pin2 = second === 'S90401' ? 'pin-a' : 'pin-b';
await call('POST', `/api/bshop/${second}/seats`, { state: 'free' }, pin2);
await call('POST', `/api/bshop/${rank[0].id}/seats`, { state: 'full' }, pin2 === 'pin-a' ? 'pin-b' : 'pin-a');
const r2 = (await call('GET', '/api/data?alley=DEMO')).json;
assert.equal(r2.rank[0].id, second); assert.equal(r2.rank[0].base, 2); assert.equal(r2.rank[1].base, 1);
assert.equal(r2.seat_count.free, 1); assert.equal(r2.seat_count.full, 1);
// 손님 테이블 메뉴와 같은 순서
assert.deepEqual((await call('GET', '/api/menu?alley=DEMO')).json.shops.map((x) => x.id), r2.rank.map((x) => x.id));
assert.equal(pub.json.demo, true);
assert.equal(pub.json.guest.langs.find((l) => l.lang === 'ja').n, 1);
assert.equal(pub.json.timeline.length, 12);
// 성적표와 같은 숫자
const sc = (await call('GET', '/api/scorecard')).json.alleys.find((a) => a.id === 'DEMO');
assert.equal(sc.guest.sittings, pub.json.guest.sittings); assert.equal(sc.trend.score, pub.json.score.trend); assert.equal(sc.ways.direct, pub.json.ways.direct);
// 없는 골목, 비교 장소는 404
assert.equal((await call('GET', '/api/data?alley=INSADONG')).status, 404);
assert.equal((await call('GET', '/api/data?alley=nope')).status, 404);

// 가입 가게: PIN이 맞아야 우리 가게 숫자
assert.equal((await call('GET', '/api/bshop/S90401/data')).status, 401);
assert.equal((await call('GET', '/api/bshop/S90401/data', null, 'pin-b')).status, 401);
const mine = (await call('GET', '/api/bshop/S90401/data', null, 'pin-a')).json.mine;
assert.equal(mine.visits, 3); assert.equal(mine.rank, 1); assert.equal(mine.share, 0.75);
assert.equal(Math.round(mine.foreign * 100), 67);
assert.equal(mine.hours.reduce((s, h) => s + h.visit, 0), 3);
const other = (await call('GET', '/api/bshop/S90402/data', null, 'pin-b')).json;
assert.equal(other.mine.visits, 1); assert.equal(other.mine.rank, 2);
{ const { rank: _r, ...o } = other; assert.ok(!JSON.stringify(o).includes('데이터 포차'), '추천 순서 밖에는 다른 가게 이름이 없다'); }
// 골목에 없는 가게는 404
assert.equal((await call('GET', '/api/bshop/S90403/data', null, 'pin-c')).status, 404);
console.log('data ok');

// 홍보 신청: promos 표가 없으면 503(화면은 준비 중), 표가 있으면 켜고 끄기. PIN 필요, 참여 가게만
DB.exec('DROP TABLE IF EXISTS promos');   // schema.sql 에 표가 있어도(PR 33) 없는 경우를 먼저 본다
let h = (await call('GET', '/api/bshop/S90401/home', null, 'pin-a')).json;
assert.deepEqual(h.promo, { ready: false, on: false, until: null });
assert.equal((await call('POST', '/api/bshop/S90401/promo', { on: true }, 'pin-a')).status, 503);
DB.exec("CREATE TABLE IF NOT EXISTS promos (id TEXT PRIMARY KEY, shop_id TEXT NOT NULL, alley_id TEXT, state TEXT NOT NULL, start_at TEXT, end_at TEXT, at TEXT NOT NULL)");
assert.equal((await call('POST', '/api/bshop/S90401/promo', { on: true }, 'pin-b')).status, 401);
assert.equal((await call('POST', '/api/bshop/S90401/promo', { on: 'yes' }, 'pin-a')).status, 400);
assert.equal((await call('POST', '/api/bshop/S90403/promo', { on: true }, 'pin-c')).status, 400, '참여 가게 아님');
let pr = (await call('POST', '/api/bshop/S90401/promo', { on: true }, 'pin-a')).json.promo;
assert.equal(pr.on, true); assert.ok(Date.parse(pr.until) - Date.now() > 6.9 * 864e5);
await call('POST', '/api/bshop/S90401/promo', { on: true }, 'pin-a');
assert.equal((await DB.prepare("SELECT COUNT(*) n FROM promos WHERE shop_id='S90401' AND state='on'").first()).n, 1, '다시 눌러도 켜진 건 하나');
assert.equal((await DB.prepare("SELECT alley_id FROM promos WHERE shop_id='S90401' AND state='on'").first()).alley_id, 'DEMO');
pr = (await call('POST', '/api/bshop/S90401/promo', { on: false }, 'pin-a')).json.promo;
assert.equal(pr.on, false);
console.log('promo ok');

