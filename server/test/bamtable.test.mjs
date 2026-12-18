// 밤테이블 시연 흐름: 서약 → 메뉴 → 테이블 QR → 가게 확인 → 주민 평가 → 성적표 → 주간 마감
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { neighborScore, gini, weekStart, baseTables, sinceFor, zoneOf, VENUE, kstIso, openNow, matchShop, cleanPicks } from '../src/bamtable.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/seed.sql', '../seed/bamtable.sql', '../seed/seoul.sql', '../seed/demo_shop_PRIVATE.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const env = { DB, OPS_TOKEN: 'ops-test' };
const call = async (method, path, body, headers = {}) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};
const pin = async (id) => (await DB.prepare('SELECT shop_pin FROM shops WHERE id=?').bind(id).first()).shop_pin;
const ALL = { card: 'yes', menu_en: 'yes', solo: 'yes', price: 'yes', quiet: 'yes', trash: 'yes', close: 'yes' };

// 계산 조각
assert.equal(gini([1, 1, 1, 1]), 0);
assert.ok(gini([0, 0, 0, 10]) > 0.7);
assert.equal(baseTables(0.04), 15);
assert.equal(baseTables(0.34), 8);
assert.ok(new Date(weekStart(new Date('2026-12-19T01:00:00Z'))).toISOString().startsWith('2026-12-13T15:00'));
// 대회장 골목은 본선 시작(12/18 15:00) 뒤부터만 센다. 시작 전과 다른 골목은 월요일부터
assert.equal(sinceFor({ id: 'DEMO' }, VENUE.since, new Date('2026-12-17T12:00:00Z')), '2026-12-13T15:00:00.000Z');
assert.equal(sinceFor({ id: 'DEMO' }, VENUE.since, new Date('2026-12-18T20:00:00Z')), '2026-12-18T06:00:00.000Z');
assert.equal(sinceFor({ id: 'A3130070' }, VENUE.since, new Date('2026-12-18T20:00:00Z')), '2026-12-13T15:00:00.000Z');
assert.equal(zoneOf(7).ko, '3층 라운지');
assert.equal(zoneOf(23).ko, '1층 커넥트홀');
assert.equal(zoneOf(77), null);
assert.equal(kstIso('2026-12-17 21:20'), '2026-12-17T12:20:00.000Z');
assert.equal(kstIso(null), null);
// 실시간 기록: 예전 한국 시간 글자 기록과 새 ISO 기록을 함께 읽는다
{
  const k = new Date(Date.now() + 9 * 3600e3 - 60e3).toISOString().slice(0, 16).replace('T', ' ');
  await DB.prepare("INSERT INTO live (place, at, congest) VALUES ('성수카페거리', ?, '여유')").bind(k).run();
  await DB.prepare("INSERT INTO live (place, at, congest) VALUES ('성수카페거리', ?, '보통')").bind(new Date().toISOString()).run();
  const lv = await call('GET', '/api/live?place=' + encodeURIComponent('성수카페거리'));
  assert.equal(lv.json.rows.length, 2);
  assert.ok(lv.json.rows.every((r) => r.at.includes('T')));
  assert.equal(lv.json.total, 2);
  // 서울 키가 없으면 수집은 0곳이고, 그 결과와 이유가 남는다
  const cl = await call('POST', '/api/ops/collect-live', {}, { 'x-ops-token': 'ops-test' });
  assert.deepEqual(cl.json.ok, []);
  const lv2 = await call('GET', '/api/live?place=' + encodeURIComponent('성수카페거리'));
  assert.equal(lv2.json.last.by, 'ops');
  assert.equal(lv2.json.last.err.length, 2);
  // 카페거리 19~23시가 붐비면 시범 골목 다음 주 테이블 +2 (기록 6건 이상일 때만)
  await DB.prepare("DELETE FROM live").run();   // 앞 시험이 지금 시각으로 넣은 기록을 지운다 (밤에 돌리면 19~23시에 걸림)
  let sc0 = await call('GET', '/api/scorecard');
  assert.equal(sc0.json.spill.rate, null);
  const base0 = sc0.json.alleys.find((a) => a.id === 'A3130070').next.tables;
  const ws = Date.parse(weekStart());
  for (let i = 0; i < 8; i++) {
    const at = new Date(ws + (20 + i * 0.5) * 3600e3).toISOString();   // 월요일 20:00~23:30 (한국 시간)
    await DB.prepare("INSERT OR IGNORE INTO live (place, at, congest) VALUES ('성수카페거리', ?, ?)").bind(at, i < 4 ? 'Crowded' : 'Comfortable').run();
  }
  sc0 = await call('GET', '/api/scorecard');
  assert.equal(sc0.json.spill.records, 6);   // 23시대 두 건은 19~22시 밖
  assert.equal(sc0.json.spill.crowded, 4);
  const pilot = sc0.json.alleys.find((a) => a.id === 'A3130070');
  assert.equal(pilot.next.spill, 2);
  assert.equal(pilot.next.tables, base0 + 2);
  assert.equal(sc0.json.alleys.find((a) => a.id === 'DEMO').next.spill, 0);
  assert.equal(sc0.json.alleys.find((a) => a.id === 'A3110131').next.spill, 0);   // 붐비는 카페거리 자신은 받지 않는다
  await DB.prepare("DELETE FROM live WHERE place='성수카페거리' AND congest IN ('Crowded','Comfortable')").run();
}
// 시험은 실제 시계로 돌기 때문에, 대회장 기록 시작을 먼 미래로 두고 시작한다
await DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('venue_since', '2099-01-01T00:00:00.000Z')").run();

// 지도: 성수(시범 2곳 + 시연 골목) + 서울 달빛야장 6곳 + 제안 골목. 기준 골목(성수119)은 손님 지도에 없다
const map = await call('GET', '/api/map');
const ids = map.json.alleys.map((a) => a.id);
for (const id of ['A3110131', 'A3130070', 'DEMO']) assert.ok(ids.includes(id));
assert.ok(!ids.includes('A3110134'));
assert.equal(map.json.alleys.filter((a) => a.role === 'dalbit').length, 6);
assert.ok(map.json.alleys.filter((a) => a.role === 'proposed').length >= 1);
assert.equal(map.json.alleys[0].id, 'DEMO');
assert.equal(map.json.alleys.find((a) => a.id === 'A3130070').tables, 13);

// 서약 전에는 테이블 화면에 가게가 없다
let menu = await call('GET', '/api/menu?alley=DEMO');
assert.equal(menu.json.shops.length, 0);
assert.ok(menu.json.not_yet > 0);

// 가게 두 곳 서약 (시연 가게 + 실제 후보 한 곳은 시험 안에서만)
const real = (await DB.prepare("SELECT shop_id FROM alley_shops WHERE alley_id='DEMO' AND shop_id!='S99901' LIMIT 1").first()).shop_id;
for (const id of ['S99901', real]) {
  const r = await call('POST', `/api/bshop/${id}/pledge`, ALL, { 'x-shop-pin': await pin(id) });
  assert.equal(r.json.member, true);
}
assert.equal((await call('POST', '/api/bshop/S99901/pledge', ALL, { 'x-shop-pin': '000000' })).status, 401);
await call('POST', '/api/bshop/S99901/menu', { ko: '김치전', en: 'Kimchi pancake', price: '9,000', solo: true }, { 'x-shop-pin': await pin('S99901') });
menu = await call('GET', '/api/menu?alley=DEMO');
assert.equal(menu.json.shops.length, 2);
const demo = menu.json.shops.find((s) => s.id === 'S99901');
assert.deepEqual(demo.menu[0], { id: demo.menu[0].id, ko: '김치전', en: 'Kimchi pancake', price: 9000, solo: true });
assert.equal(demo.promises.length, 7);

// 손님 6명이 테이블 QR을 찍고, 가게 확인
const G = (i) => i.toString(16).padStart(16, 'a');
const codes = [];
for (let i = 0; i < 6; i++) {
  const s = await call('POST', '/api/visit', { alley: 'DEMO', table: 1 + (i % 3), g: G(i), lang: i < 4 ? 'en' : 'ko' });
  codes.push(s.json);
}
const again = await call('POST', '/api/visit', { alley: 'DEMO', table: 1, g: G(0) });
assert.equal(again.json.again, true);
assert.equal(again.json.code, codes[0].code);
for (let i = 0; i < 6; i++) {
  const c = await call('POST', '/api/confirm', { shop: 'S99901', code: codes[i].code }, { 'x-shop-pin': await pin('S99901') });
  assert.equal(c.status, 200);
}
// 두 명은 옆 가게도 이용 (여러 가게 이용)
for (const i of [0, 1]) await call('POST', '/api/confirm', { shop: real, code: codes[i].code }, { 'x-shop-pin': await pin(real) });
assert.equal((await call('POST', '/api/confirm', { shop: 'S99901', code: '0000' }, { 'x-shop-pin': await pin('S99901') })).status, 404);
menu = await call('GET', '/api/menu?alley=DEMO&sitting=' + codes[0].sitting);
assert.equal(menu.json.shops.filter((s) => s.visited).length, 2);

// 이웃 점수: S-DoT 몫 × 35 에서 신고 1건마다 -2, 0 밑으로는 안 간다. S-DoT 가 없으면 만점에서 뺀다
assert.equal(neighborScore(1, 0), 35);
assert.equal(neighborScore(0.5, 2), 13.5);
assert.equal(neighborScore(null, 1), 33);
assert.equal(neighborScore(0.1, 9), 0);
// 주민: '시끄러워요' 신고만, 하루 한 번 (12/19). '조용해요'는 받지 않는다
assert.equal((await call('POST', '/api/vote', { alley: 'DEMO', v: 'quiet', g: G(99) })).status, 400);
await call('POST', '/api/vote', { alley: 'DEMO', v: 'noisy', g: G(100) });
const dupv = await call('POST', '/api/vote', { alley: 'DEMO', v: 'noisy', g: G(100) });
assert.equal(dupv.json.already, true);
assert.deepEqual(dupv.json.week, { quiet: 0, noisy: 1 });
// 약속 가게 바로 옆(30m 안) 기기가 보낸 신고는 세지 않는다
const shopAt = await DB.prepare("SELECT lat, lng FROM shops WHERE id='S99901'").first();
const nearv = await call('POST', '/api/vote', { alley: 'DEMO', v: 'noisy', g: G(101), lat: shopAt.lat, lng: shopAt.lng });
assert.deepEqual(nearv.json.week, { quiet: 0, noisy: 1 }, '가게 옆 신고는 안 센다');
const farv = await call('POST', '/api/vote', { alley: 'DEMO', v: 'noisy', g: G(102), lat: shopAt.lat + 0.002, lng: shopAt.lng });
assert.deepEqual(farv.json.week, { quiet: 0, noisy: 2 }, '200m 떨어진 신고는 센다');
assert.ok(dupv.json.sdot && dupv.json.sdot.mean > 30);

// 성적표
let sc = await call('GET', '/api/scorecard');
let d = sc.json.alleys.find((a) => a.id === 'DEMO');
assert.equal(d.guest.sittings, 6);
assert.equal(d.guest.visits, 8);
assert.equal(Math.round(d.guest.multi * 100), 33);
assert.equal(Math.round(d.guest.foreign * 100), 67);
assert.equal(d.neighbor.quiet_rate, 0);
assert.equal(d.neighbor.noisy, 2);
assert.equal(d.promise.compliance, 1);
assert.ok(d.score > 0 && d.grade !== 'hold');
const before = d.score;
assert.equal(sc.json.alleys.find((a) => a.id === 'A3130070').grade, 'hold');

// 손님 약속 위반 신고와 시끄러워요가 늘면 점수가 내려간다
await call('POST', '/api/report', { sitting: codes[2].sitting, shop: 'S99901', k: 'menu_en' });
for (let i = 0; i < 6; i++) await call('POST', '/api/vote', { alley: 'DEMO', v: 'noisy', g: G(200 + i) });
sc = await call('GET', '/api/scorecard');
d = sc.json.alleys.find((a) => a.id === 'DEMO');
assert.ok(d.score < before, `점수 ${before} → ${d.score}`);
assert.ok(d.promise.compliance < 1);

// 주간 마감: 다음 주 테이블 수와 마감 시각 적용
assert.equal((await call('POST', '/api/ops/close-week', {})).status, 403);
const cw = await call('POST', '/api/ops/close-week', {}, { 'x-ops-token': 'ops-test' });
const row = cw.json.alleys.find((a) => a.id === 'DEMO');
assert.equal(row.tables, d.next.tables);
const m2 = await call('GET', '/api/map');
assert.equal(m2.json.alleys.find((a) => a.id === 'DEMO').tables, d.next.tables);
const sh = await call('GET', '/api/bshop/S99901/home', null, { 'x-shop-pin': await pin('S99901') });
assert.equal(sh.json.badge.miss_weeks, 1);
assert.equal(sh.json.today.visits, 6);

// 두 번 마감은 막는다 (테이블이 두 번 바뀌지 않게). force일 때만 다시
const cw2 = await call('POST', '/api/ops/close-week', {}, { 'x-ops-token': 'ops-test' });
assert.equal(cw2.status, 409);
assert.ok(cw2.json.error.includes('이미'));
assert.equal((await call('GET', '/api/map')).json.alleys.find((a) => a.id === 'DEMO').tables, d.next.tables);
sc = await call('GET', '/api/scorecard');
assert.equal(sc.json.venue.closed.prev_tables, d.tables);
assert.equal(sc.json.venue.closed.tables, d.next.tables);
assert.equal(sc.json.venue.closed.sittings, 6);

// 최근 기록: 테이블 번호, 언어, 가게 이름만 (기기 번호와 4자리 번호는 없다)
let fd = await call('GET', '/api/feed?alley=DEMO&n=30');
assert.ok(fd.json.rows.some((r) => r.k === 'visit' && r.shop === '밤숭이네 (Demo shop)'));
assert.ok(fd.json.rows.some((r) => r.k === 'noisy'));
assert.ok(fd.json.rows.every((r) => !('code' in r) && !('guest' in r) && !('sitting' in r)));
assert.ok(!JSON.stringify(fd.json.rows).includes(G(0)));

// 대회장 기록 시작: 이 시각 전의 기록(팀 시험)은 빼고, 시험 마감 결과를 비운다
assert.equal((await call('POST', '/api/ops/venue-start', {})).status, 403);
const vsAt = new Date(Date.now() + 30).toISOString();
const vs = await call('POST', '/api/ops/venue-start', { since: vsAt }, { 'x-ops-token': 'ops-test' });
assert.equal(vs.json.since, vsAt);
await new Promise((r) => setTimeout(r, 60));
sc = await call('GET', '/api/scorecard');
d = sc.json.alleys.find((a) => a.id === 'DEMO');
assert.equal(d.guest.sittings, 0);
assert.equal(d.neighbor.quiet + d.neighbor.noisy, 0);
assert.equal(d.tables, 12);
assert.equal(sc.json.venue.closed, null);
assert.equal(sc.json.venue.started, true);
assert.equal(sc.json.alleys.find((a) => a.id === 'A3130070').since, weekStart());
const sh2 = await call('GET', '/api/bshop/S99901/home', null, { 'x-shop-pin': await pin('S99901') });
assert.equal(sh2.json.badge.miss_weeks, 0);

// 대회장: 3층 라운지 7번, 1층 커넥트홀 23번
const v1 = await call('POST', '/api/visit', { alley: 'DEMO', table: 7, g: G(300), lang: 'ja' });
const v2 = await call('POST', '/api/visit', { alley: 'DEMO', table: 23, g: G(301), lang: 'en' });
assert.notEqual(v1.json.code, v2.json.code);
await call('POST', '/api/confirm', { shop: 'S99901', code: v2.json.code }, { 'x-shop-pin': await pin('S99901') });
await call('POST', '/api/vote', { alley: 'DEMO', v: 'noisy', g: G(302) });
sc = await call('GET', '/api/scorecard');
d = sc.json.alleys.find((a) => a.id === 'DEMO');
assert.deepEqual(d.venue.zones.map((z) => z.sittings), [1, 1]);
assert.equal(d.guest.sittings, 2);
assert.equal(d.neighbor.noisy, 1);
fd = await call('GET', '/api/feed?alley=DEMO');
assert.equal(fd.json.rows.length, 4);
assert.equal(fd.json.rows.find((r) => r.k === 'sit' && r.table === 23).zone, '1층 커넥트홀');
const rv = await call('GET', '/api/vote?alley=DEMO');
assert.deepEqual(rv.json.week, { quiet: 0, noisy: 1 });
assert.equal(rv.json.alley.entrance, '3층 개발장 입구');
assert.equal(rv.json.alley.dong, '성수2가1동');
menu = await call('GET', '/api/menu?alley=DEMO');
assert.equal(menu.json.venue.zones.length, 2);
assert.equal(menu.json.alley.name, '상상플래닛 야장');

// 분위기 추천: 지금 열려 있는 확인 가게 안에서만, 팀이 고른 분위기와 업종으로 고른다
{
  const W = (a, b) => Array(7).fill([a, b]);
  const fri2230 = new Date('2026-12-18T13:30:00Z'), sat0100 = new Date('2026-12-18T16:00:00Z'), fri1000 = new Date('2026-12-18T01:00:00Z');
  assert.equal(openNow(W(1020, 120), fri2230), 120);    // 17:00~02:00, 금 22:30 영업 중
  assert.equal(openNow(W(1020, 120), sat0100), 120);    // 자정 넘어 전날 영업이 이어짐
  assert.equal(openNow(W(1020, 120), fri1000), null);   // 금 10:00 닫힘
  assert.equal(openNow(W(660, 1320), fri2230), null);   // 22:00에 닫음
  assert.equal(matchShop({ vibes: ['cozy'], cats: ['bar'], drinks: [] }, { cat: 'bar', vibes: ['cozy', 'solo'] }).score, 4);
  assert.equal(matchShop({ vibes: ['lively'], cats: [], drinks: [] }, { cat: 'bar', vibes: [] }).score, 0);
  const pick = (await env.DB.prepare("SELECT id, cat FROM shops WHERE cat IN ('bar','kbbq') ORDER BY cat, id").all()).results;
  const bar = pick.find((x) => x.cat === 'bar').id, bbq = pick.find((x) => x.cat === 'kbbq').id;
  const ops = { 'x-ops-token': 'ops-test' };
  for (const id of [bar, bbq]) assert.equal((await call('POST', '/api/ops/hours', { shop: id, week: Array(7).fill([0, 1440]) }, ops)).status, 200);
  assert.equal((await call('POST', '/api/ops/vibes', { shop: bar, vibes: ['cozy', 'nope'], line: '창가 자리' })).status, 403);
  assert.equal((await call('POST', '/api/ops/vibes', { shop: bar, vibes: ['cozy', 'nope'], line: '창가 자리' }, ops)).status, 200);
  let a = await call('POST', '/api/ask', { text: 'somewhere quiet and cozy' });
  assert.equal(a.json.basis, 'match'); assert.equal(a.json.shops[0].id, bar); assert.deepEqual(a.json.shops[0].why.vibes, ['cozy']); assert.equal(a.json.shops[0].line, '창가 자리');
  a = await call('POST', '/api/ask', { text: '고기 먹고 싶어' });
  assert.equal(a.json.shops[0].id, bbq); assert.equal(a.json.shops[0].why.cat, true);
  a = await call('POST', '/api/ask', { text: 'zzzz' });
  assert.equal(a.json.basis, 'none'); assert.equal(a.json.shops.length, 0); assert.equal(a.json.open, 2);   // 맞는 곳이 없으면 아무 가게나 내놓지 않는다
  assert.equal((await call('POST', '/api/ask', { text: '' })).status, 400);
  // AI 안내: 목록 밖 가게와 중복은 버리고, 답이 깨지거나 상한을 넘으면 규칙으로 내려간다
  assert.equal(cleanPicks({ say: 'x', picks: [{ id: 'S99999', why: 'made up' }] }, [{ id: bar }]), null);
  const realFetch = globalThis.fetch; let sent = null, reply = null;
  globalThis.fetch = async (u, o) => { sent = JSON.parse(o.body); return new Response(JSON.stringify({ content: [{ type: 'text', text: reply }] }), { status: 200 }); };
  env.ANTHROPIC_API_KEY = 'test'; env.ASK_DAILY_CAP = 2;
  reply = JSON.stringify({ say: '조용한 곳을 골랐어요.', picks: [{ id: bar, why: '조용하고 아늑해요' }, { id: 'S99999', why: '없는 가게' }, { id: bar, why: '중복' }] });
  a = await call('POST', '/api/ask', { text: '조용한 곳', lang: 'ko', history: [{ q: '안녕', a: '안녕하세요' }] });
  assert.equal(a.json.mode, 'ai'); assert.equal(a.json.shops.length, 1); assert.equal(a.json.shops[0].id, bar); assert.equal(a.json.shops[0].reason, '조용하고 아늑해요'); assert.equal(sent.thinking.type, 'disabled');
  assert.equal(sent.messages.length, 3); assert.ok(sent.system.includes(bar)); assert.ok(sent.system.includes('Korean'));
  reply = 'sorry, not json';
  a = await call('POST', '/api/ask', { text: 'somewhere quiet and cozy', lang: 'en' });
  assert.equal(a.json.mode, 'rules'); assert.equal(a.json.shops[0].id, bar);
  sent = null;
  a = await call('POST', '/api/ask', { text: 'somewhere quiet and cozy', lang: 'en' });   // 상한 2회를 넘음
  assert.equal(a.json.mode, 'rules'); assert.equal(sent, null);
  globalThis.fetch = realFetch; delete env.ANTHROPIC_API_KEY; delete env.ASK_DAILY_CAP;
  const todo = await call('GET', '/api/hours/todo?n=1100');
  assert.deepEqual(todo.json.rows.find((r) => r.id === bar).vibes, ['cozy']);
  for (const id of [bar, bbq]) await call('POST', '/api/ops/hours', { shop: id, week: null }, ops);
}
console.log('bamtable ok', { before, after: d.score, grade: d.grade, next: d.next });
