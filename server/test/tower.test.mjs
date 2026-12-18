// 공급자 관제판(/api/tower): 오늘 밤 시작, 자리 상태, 지금 앉은 테이블, 번호 확인, 손님 앱 골목 순서. PIN 시드 없이 돈다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { nightStart, actOf } from '../src/bamtable.js';

// 오늘 밤 = 가장 가까운 지난 18:00 KST
assert.equal(nightStart(new Date('2026-12-18T15:00:00Z')).toISOString(), '2026-12-18T09:00:00.000Z');   // 자정 KST
assert.equal(nightStart(new Date('2026-12-18T08:00:00Z')).toISOString(), '2026-12-17T09:00:00.000Z');   // 17시 KST 는 어제 밤
assert.equal(nightStart(new Date('2026-12-18T10:00:00Z')).toISOString(), '2026-12-18T09:00:00.000Z');

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/bamtable.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
DB.exec(`INSERT INTO shops (id, name, lat, lng, shop_pin) VALUES ('S90501', '(예시) 관제 포차', 37.5414, 127.0582, 'pin-t');
  INSERT INTO alley_shops VALUES ('DEMO','S90501'); INSERT INTO badges (shop_id, state) VALUES ('S90501','on');
  INSERT OR REPLACE INTO kv (k, v) VALUES ('venue_since', '2000-01-01T00:00:00.000Z');`);
const env = { DB, OPS_TOKEN: 'x' };
const call = async (method, path, body, pin) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...(pin ? { 'x-shop-pin': pin } : {}) }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};
const t0 = (await call('GET', '/api/tower')).json;
assert.deepEqual(t0.alleys.map((a) => a.role).sort(), ['demo', 'pilot', 'pilot'], '테이블을 내는 세 골목');
assert.ok(!JSON.stringify(t0).includes('관제 포차'), '가게 이름은 없다');
const demo0 = t0.alleys.find((a) => a.id === 'DEMO');
assert.equal(demo0.occupied, 0); assert.equal(demo0.free, demo0.tables);
// 상상플래닛 테이블을 모두 채우면 만석, 손님 앱 순서에서 맨 뒤 (활기는 가장 높아도)
const codes = [];
for (let i = 1; i <= demo0.tables; i++) codes.push((await call('POST', '/api/visit', { alley: 'DEMO', table: i, g: 'd'.repeat(15) + i, lang: 'en' })).json.code);
await call('POST', '/api/visit', { alley: 'DEMO', table: 1, g: 'e'.repeat(16), lang: 'ko' });   // 같은 테이블 두 번째 팀: 테이블 수는 그대로
for (const c of codes.slice(0, 2)) assert.equal((await call('POST', '/api/confirm', { shop: 'S90501', code: c }, 'pin-t')).status, 200);
const t1 = (await call('GET', '/api/tower')).json, d1 = t1.alleys.find((a) => a.id === 'DEMO');
assert.equal(d1.occupied, demo0.tables); assert.equal(d1.free, 0); assert.equal(d1.seat, 'full');
assert.equal(d1.tonight, demo0.tables + 1); assert.equal(d1.confirmed, 2);
const r = t1.rank.find((x) => x.id === 'DEMO');
assert.equal(r.base, 1, '자리 빼고 보면 가장 활기'); assert.equal(r.rank, 3, '만석이라 맨 뒤');
assert.equal(t1.bins.reduce((s, b) => s + (b.n.DEMO || 0), 0), demo0.tables + 1, '10분 막대 합 = 오늘 밤 앉은 팀');
// 손님 첫 화면(/api/now)과 같은 값: 순서, 잔여석, 활기
const now = (await call('GET', '/api/now')).json;
assert.deepEqual(t1.rank.map((x) => x.id), now.alleys.map((x) => x.id), '손님 화면과 같은 순서');
for (const x of now.alleys) { const y = t1.alleys.find((a) => a.id === x.id); assert.equal(y.free, x.free); assert.equal(y.seat, x.seat); assert.equal(y.act, x.act); assert.deepEqual(y.char, x.char); }
// 활기 흐름의 마지막 점은 지금 활기와 같다
assert.equal(d1.act_line.at(-1).act, d1.act); assert.equal(d1.act, actOf(d1.src));
console.log('tower ok');
