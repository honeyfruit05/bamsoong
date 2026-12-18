// 평점·한 줄 설명·도장·동네 가게 흐름
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';

const DB = makeD1();
DB.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
DB.exec(fs.readFileSync(new URL('../seed/seed.sql', import.meta.url), 'utf8'));
DB.exec(fs.readFileSync(new URL('../seed/facts.sql', import.meta.url), 'utf8'));
const env = { DB, OPS_TOKEN: 'ops-test' };
const call = async (method, path, body, headers = {}) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};
const G = '0123456789abcdef';
const pin = (id) => DB.prepare('SELECT shop_pin FROM shops WHERE id=?').bind(id).first().then((r) => r.shop_pin);

// 1. 추천에 한 줄 설명이 붙고, 별점은 3개 전에는 없다
const a = await call('POST', '/api/guest/ask', { text: 'korean bbq and soju', party: 2 });
assert.equal(a.json.status, 'found');
const s0 = a.json.shops[0];
assert.ok(a.json.shops.some((s) => s.line && s.line.text), '한 줄 설명이 있는 가게가 있어야 한다');
assert.equal(s0.rating, null);

// 2. 쿠폰 → 가게 확인 → 도장 → 별점 (같은 가게 3번 방문)
for (let i = 0; i < 3; i++) {
  const r = await call('POST', '/api/guest/ask', { text: 'korean bbq and soju', party: 2 });
  const c = await call('POST', '/api/guest/coupon', { request: r.json.request, shop: s0.id, g: G });
  let st = await call('GET', '/api/guest/coupon/' + c.json.coupon);
  assert.equal(st.json.redeemed, false);
  assert.equal((await call('POST', '/api/guest/rate', { coupon: c.json.coupon, stars: 5 })).status, 400, '쓰기 전 별점 불가');
  assert.equal((await call('POST', `/api/shop/${s0.id}/redeem`, { code: c.json.code }, { 'x-shop-pin': await pin(s0.id) })).status, 200);
  st = await call('GET', '/api/guest/coupon/' + c.json.coupon);
  assert.equal(st.json.stamp, true);
  assert.equal((await call('POST', '/api/guest/rate', { coupon: c.json.coupon, stars: [5, 4, 4][i] })).status, 200);
}
const stamps = await call('GET', '/api/guest/stamps?g=' + G);
assert.equal(stamps.json.stamps.length, 3);
assert.equal(stamps.json.unlocked, true);
const b = await call('POST', '/api/guest/ask', { text: 'korean bbq and soju', party: 2 });
const rated = b.json.shops.find((s) => s.id === s0.id);
assert.deepEqual(rated.rating, { avg: 4.3, n: 3 });

// 3. 동네 가게: 운영자가 지정 → 도장 3개 손님에게만 열린다
const ops = { 'x-ops-token': 'ops-test' };
const cand = await call('GET', '/api/ops/picks', null, ops);
assert.ok(cand.json.candidates.length > 0);
assert.ok(cand.json.candidates.every((c) => !/\(\S*점\)/.test(c.name)), '체인점은 후보에서 빠진다');
const pickId = cand.json.candidates[0].id;
assert.equal((await call('POST', '/api/ops/pick', { shop: pickId, note: '사장님이 30년째 직접 굽는 집' }, ops)).status, 200);
assert.equal((await call('GET', '/api/guest/picks?g=ffffffffffffffff')).json.locked, true);
const open = await call('GET', '/api/guest/picks?g=' + G);
assert.equal(open.json.locked, false);
assert.equal(open.json.picks[0].id, pickId);
assert.equal(open.json.picks[0].line.ko, '사장님이 30년째 직접 굽는 집');
const pc = await call('POST', '/api/guest/pick', { shop: pickId, g: G });
assert.ok(pc.json.code);
assert.equal((await call('POST', '/api/guest/pick', { shop: pickId, g: 'ffffffffffffffff' })).status, 403);
// 동네 가게 쿠폰 요청은 손님 요청 수에 넣지 않는다
const sum = await call('GET', '/api/ops/summary', null, ops);
assert.equal(sum.json.requests, 5);

// 4. 가게 한 줄 소개가 공식 자료보다 앞선다
assert.equal((await call('POST', `/api/shop/${s0.id}/line`, { text: '  숯불에 굽는 동네 고깃집  ' }, { 'x-shop-pin': await pin(s0.id) })).status, 200);
const info = await call('GET', `/api/shop/${s0.id}/info`, null, { 'x-shop-pin': await pin(s0.id) });
assert.equal(info.json.line, '숯불에 굽는 동네 고깃집');
assert.equal(info.json.stamps, 3);
const c2 = await call('POST', '/api/guest/ask', { text: 'korean bbq and soju', party: 2 });
assert.equal(c2.json.shops.find((s) => s.id === s0.id).line.ko, '숯불에 굽는 동네 고깃집');
console.log('stamps ok');
