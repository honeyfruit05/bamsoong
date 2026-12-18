// 골목 평가: 가게 확인을 받은 손님만 한 번, 손님 점수의 네 번째 부분, 캐릭터는 기준 수를 채운 뒤 꼬리표 이름 그대로
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { RULES, ratingOf, moodOf } from '../src/bamtable.js';
import { VIBES } from '../src/vibes.js';
import { VIBE, RATE, charHtml } from '../public/rate.js';

// 계산 조각
const R = (again, vibes = [], shops = {}, lang = 'ko') => ({ again, vibes: JSON.stringify(vibes), shops: JSON.stringify(shops), lang });
const min = RULES.min_data.ratings;
assert.equal(ratingOf([]).part, null);
assert.equal(ratingOf(Array(min - 1).fill(R(1, ['cozy']))).part, null);
assert.deepEqual(ratingOf(Array(min - 1).fill(R(1, ['cozy']))).view.character, []);
assert.equal(ratingOf(Array(min).fill(R(1))).part, 1);   // 가게 평가가 없으면 골목 비율만
const good = ratingOf(Array(min).fill(R(1, [], { S1: true }))).part, bad = ratingOf(Array(min).fill(R(1, [], { S1: false }))).part;
assert.ok(Math.abs(good - bad - RULES.shop_share) < 1e-9, '가게 평가만으로는 shop_share 이상 움직이지 않는다');
const mix = ratingOf([R(1, ['cozy', 'solo'], {}, 'en'), R(1, ['cozy', 'solo']), R(0, ['cozy', 'local']), R(1, [])]).view;
assert.deepEqual(mix.character, [{ k: 'cozy', n: 3 }, { k: 'solo', n: 2 }]);
assert.deepEqual(mix.tags.map((t) => t.k), ['cozy', 'solo', 'local']);
assert.equal(mix.again, 0.75); assert.equal(mix.foreign, 0.25);
assert.equal(ratingOf([R(1, ['cozy']), R(1, ['cozy']), R(1, ['solo'])]).view.character.length, 1);   // 한 명만 고른 두 번째 꼬리표는 붙이지 않는다

// 북적이는 곳 / 조용한 곳
const V = (...vs) => ratingOf(vs.map((v) => R(1, [v]))).view, none = ratingOf([]).view;
assert.equal(moodOf(none, 0, 0), null);
assert.equal(moodOf(none, 1, 0), null);   // 주민 한 명으로는 정하지 않는다
assert.equal(moodOf(none, 3, 0), 'calm'); assert.equal(moodOf(none, 0, 3), 'lively'); assert.equal(moodOf(none, 3, 3), null);
assert.equal(moodOf(V('lively', 'lively', 'solo'), 0, 0), 'lively'); assert.equal(moodOf(V('cozy', 'cozy', 'solo'), 0, 0), 'calm');
assert.equal(moodOf(V('lively', 'lively', 'solo'), 3, 0), null);   // 손님과 주민이 어긋남

// 화면 말: 꼬리표 열쇠가 서버와 같고, 문구 열쇠가 다섯 언어에 다 있다
for (const l of ['ko', 'en', 'ja', 'zh-CN', 'zh-TW']) {
  assert.deepEqual(Object.keys(VIBE[l]), Object.keys(VIBES), l);
  assert.deepEqual(Object.keys(RATE[l]), Object.keys(RATE.ko), l);
  for (const rating of [none, mix]) { const h = charHtml({ rating, quiet: 5, noisy: 1 }, l, true); assert.ok(!/undefined|NaN|\{\w\}/.test(h) && h.includes(RATE[l].demo), l); }
}
assert.ok(charHtml({ rating: none, quiet: 0, noisy: 0 }, 'ko').includes('평가를 모으는 중'));
assert.equal(charHtml({ rating: null, quiet: 0, noisy: 0 }, 'ko'), '');

// API
const DB = makeD1();
for (const f of ['../schema.sql', '../seed/seed.sql', '../seed/bamtable.sql', '../seed/seoul.sql', '../seed/demo_shop_PRIVATE.sql', '../seed/example_shops_PRIVATE.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
await DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('venue_since', '2099-01-01T00:00:00.000Z')").run();
const env = { DB, OPS_TOKEN: 'ops-test' };
const call = async (method, path, body) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};
const demo = async () => (await call('GET', '/api/scorecard')).json.alleys.find((a) => a.id === 'DEMO');
const sits = [];
for (let i = 0; i < 6; i++) sits.push((await call('POST', '/api/visit', { alley: 'DEMO', table: 1 + i, g: i.toString(16).padStart(16, 'b'), lang: i ? 'ko' : 'en' })).json);
const send = (i, body) => call('POST', '/api/rate', { sitting: sits[i].sitting, lang: i ? 'ko' : 'en', ...body });

// 앉기만 한 손님과 QR 없이 들어온 사람은 거절
assert.equal((await send(0, { again: true })).status, 403);
assert.equal((await call('POST', '/api/rate', { again: true })).status, 404);
assert.equal((await call('POST', '/api/rate', { sitting: 'T000000000000', again: true })).status, 404);
for (const s of sits.slice(0, 5)) assert.equal((await call('POST', '/api/confirm', { shop: 'S99901', code: s.code })).status, 200);
assert.equal((await send(5, { again: true })).status, 403);
// 잘못된 값
for (const b of [{}, { again: 1 }, { again: true, vibes: ['nope'] }, { again: true, vibes: ['toString'] }, { again: true, vibes: ['cozy', 'cozy'] }, { again: true, vibes: ['cozy', 'solo', 'local', 'snack'] }, { again: true, vibes: 'cozy' }, { again: true, shops: { S99902: true } }, { again: true, shops: { S99901: 5 } }, { again: true, shops: [] }, { again: true, axes: { s: 'loud' } }, { again: true, axes: { s: 'loud', c: 'group', g: 'x' } }, { again: true, axes: { s: 'loud', c: 'group', g: 'local', z: 1 } }, { again: true, axes: [] }]) assert.equal((await send(0, b)).status, 400, JSON.stringify(b));
assert.equal((await DB.prepare('SELECT COUNT(*) n FROM alley_ratings').first()).n, 0);

// 평가가 없거나 기준 수 전이면 점수는 그대로
const before = await demo();
assert.equal(before.rating.n, 0);
for (let i = 0; i < min - 1; i++) assert.deepEqual((await send(i, { again: false, vibes: ['cozy'], shops: { S99901: true } })).json, { ok: true, already: false, same: null });
let d = await demo();
assert.equal(d.trend.guest, before.trend.guest); assert.equal(d.score, before.score); assert.deepEqual(d.rating.character, []); assert.equal(d.rating.need, 1);
// 한 자리에 한 번: 두 번째는 세지 않고 처음 값이 남는다
assert.equal((await send(0, { again: true })).json.already, true);
d = await demo(); assert.equal(d.rating.n, min - 1); assert.equal(d.rating.again, 0);
// 기준 수를 채우면 손님 점수가 움직이고 캐릭터가 나온다
await send(min - 1, { again: true, vibes: ['cozy', 'solo'] });
d = await demo();
assert.notEqual(d.trend.guest, before.trend.guest);
assert.deepEqual(d.rating.character, [{ k: 'cozy', n: min }]);
assert.equal(d.rating.mood, 'calm');
const shop = d.shops.find((s) => s.id === 'S99901');
assert.deepEqual([shop.good, shop.bad], [min - 1, 0]);

// 손님 화면: 캐릭터와 내가 남겼는지만. 가게별 수는 성적표에만 있다
const m = (await call('GET', '/api/menu?alley=DEMO&sitting=' + sits[0].sitting)).json;
assert.equal(m.rated, true); assert.equal(m.loop.rating.n, min);
assert.ok(m.shops.every((s) => !('good' in s) && !('bad' in s)));
assert.equal((await call('GET', '/api/menu?alley=DEMO&sitting=' + sits[4].sitting)).json.rated, false);
const map = (await call('GET', '/api/map')).json.alleys;
assert.equal(map.find((a) => a.id === 'DEMO').mood, 'calm');
assert.ok(map.filter((a) => a.id !== 'DEMO').every((a) => a.mood === null));
assert.equal((await call('GET', '/api/menu?alley=D3120053')).json.loop.rating, null);   // 달빛야장은 캐릭터를 만들지 않는다

// 세 축 평가: 같은 유형 비율을 돌려주고, 3개가 모이면 골목 유형이 생긴다
assert.deepEqual((await send(min, { again: true, axes: { s: 'loud', c: 'group', g: 'local' } })).json.same, { n: 1, p: 100 });
assert.deepEqual((await send(min + 1, { again: true, axes: { s: 'quiet', c: 'group', g: 'local' } })).json.same, { n: 2, p: 50 });
assert.equal((await demo()).rating.type, null);
// 표를 만들기 전에 코드가 먼저 배포돼도 화면은 돈다
DB.exec('DROP TABLE alley_ratings');
assert.equal((await demo()).trend.guest, before.trend.guest);
assert.equal((await call('GET', '/api/map?lang=ja')).status, 200);
assert.equal((await call('GET', '/api/menu?alley=DEMO&sitting=' + sits[0].sitting)).json.rated, false);
console.log('rating ok');
