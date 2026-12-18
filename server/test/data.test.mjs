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
const codes = [];
for (const [i, lang] of [[1, 'ko'], [2, 'ja'], [3, 'en']]) codes.push((await call('POST', '/api/visit', { alley: 'DEMO', table: i, g: 'a'.repeat(15) + i, lang })).json.code);
for (const [shop, pin, c] of [['S90401', 'pin-a', codes[0]], ['S90401', 'pin-a', codes[1]], ['S90401', 'pin-a', codes[2]], ['S90402', 'pin-b', codes[0]]]) assert.equal((await call('POST', '/api/confirm', { shop, code: c }, pin)).status, 200);

const pub = await call('GET', '/api/data?alley=DEMO');
assert.equal(pub.status, 200);
assert.equal(pub.json.guest.sittings, 3); assert.equal(pub.json.guest.visits, 4);
assert.deepEqual(pub.json.shops.visits, [3, 1], '가게별 분포');
assert.equal(pub.json.mine, undefined, 'PIN 없으면 우리 가게 숫자 없음');
assert.ok(!JSON.stringify(pub.json).includes('데이터 포차') && !JSON.stringify(pub.json).includes('S90401'), '공개 응답에 가게 이름과 번호가 없다');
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
assert.ok(!JSON.stringify(other).includes('데이터 포차'), '다른 가게 이름은 가입 가게에게도 보이지 않는다');
// 골목에 없는 가게는 404
assert.equal((await call('GET', '/api/bshop/S90403/data', null, 'pin-c')).status, 404);
console.log('data ok');
