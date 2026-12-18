// 3분 체험(/tour/): PIN 없이 열리는 것은 밤숭이네의 첫 화면과 번호 확인뿐인지, 다섯 걸음이 점수까지 이어지는지
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/seed.sql', '../seed/bamtable.sql', '../seed/seoul.sql', '../seed/demo_shop_PRIVATE.sql', '../seed/example_shops_PRIVATE.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
await DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('venue_since', '2099-01-01T00:00:00.000Z')").run();
const env = { DB, OPS_TOKEN: 'ops-test' };
const call = async (method, path, body, headers = {}) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};
const count = async (sql) => (await DB.prepare(sql).first()).n;

// 체험 가게는 대회장 골목에만 속한다. 다른 골목에 넣으면 PIN 없는 확인이 그 골목 기록까지 바꾼다
assert.deepEqual((await DB.prepare("SELECT alley_id FROM alley_shops WHERE shop_id='S99901'").all()).results.map((r) => r.alley_id), ['DEMO']);

// 다섯 걸음
const g = 'abcdef0123456789';
const before = (await call('GET', '/api/menu?alley=DEMO')).json.loop;
const sit = await call('POST', '/api/visit', { alley: 'DEMO', table: 7, g, lang: 'en' });
assert.equal(sit.json.table, 7);
const sitAgain = await call('POST', '/api/visit', { alley: 'DEMO', table: 30, g, lang: 'en' });
assert.equal(sitAgain.json.table, 7);   // 같은 기기는 처음 앉은 테이블 그대로
const home = await call('GET', '/api/bshop/S99901/home');
assert.equal(home.status, 200);
assert.ok(!/pin/i.test(JSON.stringify(home.json)), '첫 화면 응답에 PIN이 없어야 한다');
const ok = await call('POST', '/api/confirm', { shop: 'S99901', code: sit.json.code });
assert.equal(ok.status, 200);
assert.equal(ok.json.table, 7);
assert.equal((await call('POST', '/api/rate', { sitting: sit.json.sitting, again: true, vibes: ['cozy'], shops: { S99901: true }, lang: 'en' })).status, 200);
assert.equal((await call('POST', '/api/vote', { alley: 'DEMO', v: 'noisy', g })).status, 200);
const after = (await call('GET', '/api/menu?alley=DEMO')).json.loop;
assert.equal(after.sittings, before.sittings + 1);
assert.equal(after.visits, before.visits + 1);
assert.equal(after.noisy, before.noisy + 1);
assert.equal(after.rating.n, before.rating.n + 1);
assert.deepEqual(after.rating.tags, [{ k: 'cozy', n: 1 }]);
assert.notEqual(after.trend.score, before.trend.score);

// 실제 가게는 PIN 없이 아무것도 열리지 않는다. 시연용 가상 가게(S99)는 보기만 열리고 메뉴와 약속은 못 바꾼다 (12/19)
const real = (await DB.prepare("SELECT id FROM shops WHERE id NOT LIKE 'S999%' LIMIT 1").first()).id;
assert.equal((await call('GET', '/api/bshop/S99902/home')).status, 200);
for (const w of ['pledge', 'menu']) assert.equal((await call('POST', `/api/bshop/S99902/${w}`, {})).status, 401);
for (const id of [real]) {
  assert.equal((await call('GET', `/api/bshop/${id}/home`)).status, 401);
  assert.equal((await call('POST', '/api/confirm', { shop: id, code: sit.json.code })).status, 401);
}
// 가게 번호를 빼거나 배열로 보내도 열리지 않는다
assert.equal((await call('POST', '/api/confirm', { code: sit.json.code })).status >= 400, true);
assert.equal((await call('POST', '/api/confirm', { shop: ['S99901'], code: sit.json.code })).status >= 400, true);

// 밤숭이네도 약속과 메뉴는 PIN 없이 못 바꾸고, 틀린 PIN은 막힌다
const p0 = await count("SELECT COUNT(*) n FROM promises WHERE shop_id='S99901' AND v='yes'"), m0 = await count("SELECT COUNT(*) n FROM menu_items WHERE shop_id='S99901'");
assert.equal((await call('POST', '/api/bshop/S99901/pledge', { card: 'no' })).status, 401);
assert.equal((await call('POST', '/api/bshop/S99901/menu', { ko: '시험' })).status, 401);
assert.equal((await call('POST', '/api/bshop/S99901/home', {})).status, 401);
assert.equal((await call('GET', '/api/bshop/S99901/home', null, { 'x-shop-pin': 'wrong' })).status, 401);
assert.equal((await call('POST', '/api/confirm', { shop: 'S99901', code: sit.json.code }, { 'x-shop-pin': 'wrong' })).status, 401);
assert.equal((await call('GET', '/api/shop/S99901/info')).status, 404);   // 예전 가게 API는 정리됐다
assert.equal(await count("SELECT COUNT(*) n FROM promises WHERE shop_id='S99901' AND v='yes'"), p0);
assert.equal(await count("SELECT COUNT(*) n FROM menu_items WHERE shop_id='S99901'"), m0);
// 주간 마감은 계속 운영 토큰이 있어야 한다
assert.equal((await call('POST', '/api/ops/close-week', {})).status, 403);
console.log('tour ok');
