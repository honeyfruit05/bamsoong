// 분위기 추천의 두 경우를 PIN 파일 없이 시험한다 (schema.sql 과 가게 3곳만 넣는다)
// 1) 아침 투표 시간(08:00~09:50)처럼 지금 연 곳이 없으면 '오늘 밤 여는 곳'에서 고른다
// 2) 맞는 곳이 없으면 아무 가게나 내놓지 않고 빈 목록과 basis 'none' 으로 답한다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { opensToday, cleanPicks } from '../src/bamtable.js';

const DB = makeD1();
DB.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const env = { DB, OPS_TOKEN: 'ops-test' };
const W = (a, b) => JSON.stringify(Array(7).fill([a, b]));
for (const [id, name, cat, week, vibes] of [
  ['S90001', '시험 포차 (예시)', 'pocha', W(1080, 120), '["lively"]'],    // 18:00~02:00
  ['S90002', '시험 바 (예시)', 'bar', W(1140, 180), '["cozy","solo"]'],   // 19:00~03:00
  ['S90003', '시험 식당 (예시)', 'kbbq', W(660, 1200), '["lively"]']      // 11:00~20:00, 밤 장사 아님이라 빠진다
]) {
  DB.exec(`INSERT INTO shops (id, name, cat, lat, lng) VALUES ('${id}', '${name}', '${cat}', 37.54, 127.05);`);
  DB.exec(`INSERT INTO hours (shop_id, week, at) VALUES ('${id}', '${week}', 'x');`);
  DB.exec(`INSERT INTO shop_vibes (shop_id, vibes, at) VALUES ('${id}', '${vibes}', 'x');`);
}
// 시계를 고정한다 (KST = UTC + 9)
const RealDate = Date;
const at = (iso) => { globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [iso])); } static now() { return new RealDate(iso).getTime(); } }; };
const ask = async (body) => (await worker.fetch(new Request('https://x/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }), env)).json();

try {
  // opensToday: 지금 닫혀 있고 오늘 안에 여는 칸만
  assert.deepEqual(opensToday(Array(7).fill([1080, 120]), new RealDate('2026-12-18T23:30:00Z')), [1080, 120]);   // 토 08:30, 18:00에 연다
  assert.equal(opensToday(Array(7).fill([1080, 120]), new RealDate('2026-12-18T13:30:00Z')), null);              // 금 22:30, 이미 열었다
  assert.equal(opensToday([null, null, null, null, null, null, null], new RealDate('2026-12-18T23:30:00Z')), null);

  // 1) 투표 시간 토 08:30: 연 곳 0, 오늘 밤 여는 곳에서 고른다
  at('2026-12-18T23:30:00Z');
  let a = await ask({ text: 'quiet and cozy', lang: 'en' });
  assert.equal(a.when, 'tonight'); assert.equal(a.open, 0); assert.equal(a.basis, 'match');
  assert.equal(a.shops.length, 1); assert.equal(a.shops[0].id, 'S90002'); assert.equal(a.shops[0].opens, 1140);
  a = await ask({ text: 'lively', lang: 'en' });
  assert.deepEqual(a.shops.map((s) => s.id), ['S90001']);   // 낮 장사 식당은 넣지 않는다

  // 2) 금 22:30, 두 곳 영업 중
  at('2026-12-18T13:30:00Z');
  a = await ask({ text: 'quiet and cozy', lang: 'en' });
  assert.equal(a.when, 'now'); assert.equal(a.open, 2); assert.equal(a.shops[0].id, 'S90002'); assert.equal(a.shops[0].opens, null);
  a = await ask({ text: 'zzzz', lang: 'en' });   // 알아듣지 못함: 아무 가게나 내놓지 않는다
  assert.equal(a.basis, 'none'); assert.equal(a.shops.length, 0); assert.equal(a.heard.vibes.length + a.heard.cats.length, 0);
  a = await ask({ text: '고기 먹고 싶어', lang: 'ko' });   // 알아들었지만 지금 연 곳 중 맞는 곳이 없음
  assert.equal(a.basis, 'none'); assert.equal(a.shops.length, 0); assert.ok(a.heard.cats.includes('kbbq'));

  // AI: 일부러 빈 picks 로 정직하게 답하면 그대로 쓰고, 목록 밖 가게만 골랐으면 버린다
  assert.deepEqual(cleanPicks({ say: '맞는 곳이 없어요.', picks: [] }, [{ id: 'S90001' }]), { say: '맞는 곳이 없어요.', picks: [] });
  assert.equal(cleanPicks({ say: 'x', picks: [{ id: 'S99999' }] }, [{ id: 'S90001' }]), null);
  const realFetch = globalThis.fetch; let sent = null;
  globalThis.fetch = async (u, o) => { sent = JSON.parse(o.body); return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ say: '말씀하신 곳은 없어요.', picks: [] }) }] }), { status: 200 }); };
  env.ANTHROPIC_API_KEY = 'test';
  a = await ask({ text: '수영장 있는 곳', lang: 'ko' });
  assert.equal(a.mode, 'ai'); assert.equal(a.basis, 'none'); assert.equal(a.shops.length, 0); assert.equal(a.say, '말씀하신 곳은 없어요.');
  assert.ok(sent.system.includes('Open now'));
  at('2026-12-18T23:30:00Z');
  globalThis.fetch = async (u, o) => { sent = JSON.parse(o.body); return new Response(JSON.stringify({ content: [{ type: 'text', text: JSON.stringify({ say: '오늘 밤 19시에 여는 곳이에요.', picks: [{ id: 'S90002', why: '조용해요' }] }) }] }), { status: 200 }); };
  a = await ask({ text: '조용한 곳', lang: 'ko' });
  assert.equal(a.mode, 'ai'); assert.equal(a.when, 'tonight'); assert.equal(a.shops[0].opens, 1140);
  assert.ok(sent.system.includes('Opens later today')); assert.ok(sent.system.includes('"opens":"19:00"'));
  globalThis.fetch = realFetch; delete env.ANTHROPIC_API_KEY;
} finally { globalThis.Date = RealDate; }
console.log('ask ok');
