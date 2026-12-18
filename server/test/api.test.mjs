import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';

const DB = makeD1();
DB.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
DB.exec(fs.readFileSync(new URL('../seed/seed.sql', import.meta.url), 'utf8'));
// 시험용 골목: 현장 확인이 끝난 가게 3곳만 있는 곳
const t = '2026-12-13T12:00:00Z';
DB.exec(`INSERT INTO shops (id,name,cats,lat,lng,zone,night_candidate,exists_state,shop_pin) VALUES
 ('S90001','시험 와인바','["기타"]',37.5414,127.0582,'TESTZONE',1,'open','1111'),
 ('S90002','시험 이자카야','["일식"]',37.5415,127.0583,'TESTZONE',1,'open','2222'),
 ('S90003','시험 포차','["호프/통닭"]',37.5416,127.0584,'TESTZONE',1,'open','3333');`);
const set = (s, k, v) => DB.exec(`INSERT INTO attrs (shop_id,key,v,how,by_who,at) VALUES ('${s}','${k}','${v}','field','test','${t}')`);
for (const s of ['S90001', 'S90002', 'S90003']) for (const k of ['open_after_22', 'foreign_card', 'serves_alcohol', 'price_shown']) set(s, k, 'yes');
set('S90001', 'quiet', 'yes'); set('S90001', 'solo_ok', 'yes'); set('S90001', 'english_menu', 'no');
set('S90002', 'solo_ok', 'yes'); set('S90002', 'english_menu', 'no'); set('S90002', 'quiet', 'no');
set('S90003', 'solo_ok', 'no'); set('S90003', 'english_menu', 'yes'); set('S90003', 'quiet', 'no');
// 현장에서 확인한 카테고리·주력 술·단체 인원
const drinks = { S90001: ['wine', 'whisky'], S90002: ['soju', 'beer'], S90003: ['beer', 'soju'] };
for (const [s, ds] of Object.entries(drinks)) for (const d of ['wine', 'cocktail', 'whisky', 'beer', 'soju']) set(s, 'drink_' + d, ds.includes(d) ? 'yes' : 'no');
const cats = { S90001: 'bar', S90002: 'pocha', S90003: 'chimaek' };
for (const [s, c] of Object.entries(cats)) for (const k of ['kbbq', 'pocha', 'chimaek', 'bar', 'beer', 'live']) set(s, 'cat_' + k, k === c ? 'yes' : 'no');
set('S90001', 'group_max', '6'); set('S90002', 'group_max', '12'); set('S90003', 'group_max', '30');
// 현장에서 본 분위기 관찰 칸
const obs = { S90001: { lively: 'no', crowd_local: 'no', light_dim: 'yes', photo_spot: 'yes', price_low: 'no', price_high: 'yes', seat_counter: 'yes' },
              S90002: { lively: 'yes', crowd_local: 'yes', light_dim: 'no', photo_spot: 'no', price_low: 'yes', price_high: 'no', seat_counter: 'no' },
              S90003: { lively: 'yes', crowd_local: 'yes', light_dim: 'no', photo_spot: 'no', price_low: 'yes', price_high: 'no', seat_counter: 'no', outdoor_seat: 'yes' } };
for (const [s, o] of Object.entries(obs)) for (const [k, v] of Object.entries(o)) set(s, k, v);

// Workers AI 번역 모델 흉내: 정해 둔 문장만 번역한다
const DICT = { 'es>en:Quiero un lugar animado donde vayan los locales': 'I want a lively place where locals go',
  'vi>en:Tôi muốn một quán nhậu đông vui, chỗ người địa phương hay đi': 'I want a lively drinking place where local people often go' };
const AI = { calls: 0, async run(model, { text, source_lang, target_lang }) { this.calls++; if (target_lang === 'en') return { translated_text: DICT[source_lang + '>en:' + text] || text }; return { translated_text: '[' + target_lang + '] ' + text }; } };
const env = { DB, AI, OPS_TOKEN: 'ops-test', ORIGINS: JSON.stringify({ test: { lat: 37.5414, lng: 127.0582, zones: ['TESTZONE'] }, venue: { lat: 37.54142, lng: 127.058195, zones: ['성수역', '성수동카페거리', '성수119안전센터'] } }) };
const call = async (method, path, body, headers = {}) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};

// 1) 혼자 조용히 와인 → 시험 와인바가 1순위로 켜짐
let r = await call('POST', '/api/guest/ask', { origin: 'test', text: 'Cozy and quiet, just me, a glass of wine' });
assert.equal(r.json.status, 'found'); assert.equal(r.json.shops[0].id, 'S90001');
assert.ok(!('result' in r.json) && !JSON.stringify(r.json).includes('dark'), '손님 응답에 행정 용어 없음');
const req1 = r.json.request;

// 2) 혼자, 영어 메뉴, 위스키 → 세 곳 모두 확인된 no가 있어 꺼진 불. 놓친 손님 기록
r = await call('POST', '/api/guest/ask', { origin: 'test', text: 'Quiet whisky bar, solo, English menu' });
assert.equal(r.json.status, 'none');
// 3) 일본어 요청도 규칙으로 태그
r = await call('POST', '/api/guest/ask', { origin: 'test', text: '一人で静かにワイン、英語メニュー' });
assert.equal(r.json.status, 'none');

// 4) 대회장 실제 가게 기준선: 존재 확인 전이라 꺼진 불이 아니라 확인 필요로 남아야 함
r = await call('POST', '/api/guest/ask', { origin: 'venue', text: 'quiet wine alone english menu' });
// 확인 전이어도 손님에게는 공식 자료로 어림한 곳을 추천한다 (12/16 방침)
assert.equal(r.json.status, 'found'); assert.ok(r.json.shops.length >= 1 && r.json.shops.every((x) => x.basis === 'estimated'));
const v = DB.raw.prepare(`SELECT result FROM requests ORDER BY at DESC LIMIT 1`).get();
assert.equal(v.result, 'unknown', '모르는 칸이 남으면 꺼진 불로 세지 않는다');

// 5) 쿠폰: 추천받은 가게만, 가게 PIN 필요, 금액 기록, 존재 확인
r = await call('POST', '/api/guest/coupon', { request: req1, shop: 'S90002' });
const c = await call('POST', '/api/guest/coupon', { request: req1, shop: 'S90001' });
assert.equal(c.status, 200); assert.equal(c.json.code.length, 4);
assert.equal((await call('POST', '/api/shop/S90001/redeem', { code: c.json.code }, { 'x-shop-pin': '9999' })).status, 401);
assert.equal((await call('POST', '/api/shop/S90001/redeem', { code: c.json.code, amount: 23000 }, { 'x-shop-pin': '1111' })).json.ok, true);
assert.equal((await call('POST', '/api/shop/S90001/redeem', { code: c.json.code }, { 'x-shop-pin': '1111' })).status, 404, '두 번은 못 씀');

// 6) 가게 화면: 놓친 손님
r = await call('GET', '/api/shop/S90001/gaps', null, { 'x-shop-pin': '1111' });
assert.equal(r.json.missed[0].key, 'english_menu');
assert.equal(r.json.missed[0].n, 2);

// 7) 공직자 화면: 토큰 없으면 막힘, 요약은 꺼진 불과 확인 필요를 따로 셈
assert.equal((await call('GET', '/api/ops/summary')).status, 403);
r = await call('GET', '/api/ops/summary?since=2000-01-01', null, { 'x-ops-token': 'ops-test' });
assert.equal(r.json.requests, 4); assert.equal(r.json.dark, 2); assert.equal(r.json.unknown, 1); assert.equal(r.json.lit, 1);
assert.equal(r.json.coupon_redeemed, 1); assert.equal(r.json.avg_amount, 23000);
assert.deepEqual(r.json.dark_by_lang, { en: 1, ja: 1 });

// 8) 처방: TESTZONE 영어 메뉴판 지원 2곳이면 꺼진 불 2건이 켜짐
r = await call('POST', '/api/ops/simulate', { rx: [{ key: 'english_menu', zone: 'TESTZONE', count: 2 }] }, { 'x-ops-token': 'ops-test' });
assert.equal(r.json.lit, 2); assert.equal(r.json.of, 2);

// 9) 확인 순서: 대회장 요청에서 막힌 칸이 나와야 함
r = await call('GET', '/api/ops/queue', null, { 'x-ops-token': 'ops-test' });
assert.ok(r.json.queue.length > 0 && r.json.queue[0].requests >= 1);

// 10) 가게가 영어 메뉴를 켜면 같은 요청이 켜짐 (가게 입력도 확인으로 인정)
await call('POST', '/api/shop/S90001/attr', { key: 'english_menu', v: 'yes' }, { 'x-shop-pin': '1111' });
r = await call('POST', '/api/guest/ask', { origin: 'test', text: 'Quiet whisky bar, solo, English menu' });
assert.equal(r.json.status, 'found'); assert.equal(r.json.shops[0].id, 'S90001');

// 11) 단체: 20명 치맥 뒷풀이 → 30명 받는 시험 포차만 켜짐, 인원과 단체 표시
r = await call('POST', '/api/guest/ask', { origin: 'test', text: 'After-party for 20 people, fried chicken and beer' });
assert.equal(r.json.status, 'found'); assert.equal(r.json.group, true); assert.equal(r.json.party, 20);
assert.deepEqual(r.json.shops.map((s) => s.id), ['S90003']); assert.equal(r.json.shops[0].seats, 30); assert.equal(r.json.shops[0].kind, 'Chicken & beer');
const greq = r.json.request;
// 12) 단체 문의 → 가게 수락 → 손님이 쿠폰을 받음
const gi = await call('POST', '/api/guest/group', { request: greq, shop: 'S90003' });
assert.equal(gi.json.status, 'pending');
assert.equal((await call('GET', '/api/shop/S90003/group', null, { 'x-shop-pin': '3333' })).json.pending[0].party, 20);
const acc = await call('POST', '/api/shop/S90003/group/' + gi.json.inquiry, { accept: true }, { 'x-shop-pin': '3333' });
assert.equal(acc.json.status, 'accepted');
const gs = await call('GET', '/api/guest/group/' + gi.json.inquiry);
assert.equal(gs.json.status, 'accepted'); assert.equal(gs.json.code, acc.json.code);
// 13) 2명 요청은 단체 문의를 못 보냄
assert.equal((await call('POST', '/api/guest/group', { request: req1, shop: 'S90001' })).status, 400);
// 14) 40명 와인 → 세 곳 모두 인원 초과(확인된 no) → 꺼진 불, 공직자 요약에 단체 미충족으로 잡힘
r = await call('POST', '/api/guest/ask', { origin: 'test', text: 'We are 40 people, any place with wine or beer' });
assert.equal(r.json.status, 'none');
r = await call('GET', '/api/ops/summary?since=2000-01-01', null, { 'x-ops-token': 'ops-test' });
assert.equal(r.json.group_requests, 2); assert.equal(r.json.group_dark, 1); assert.equal(r.json.group_inquiries.accepted, 1);
assert.ok(r.json.dark_by_want.drink_whisky >= 1);
// 15) 거절 사유가 인원 초과면 그 가게 최대 인원이 기록됨
r = await call('POST', '/api/guest/ask', { origin: 'test', party: 10, text: 'soju and beer, Korean pub' });
assert.equal(r.json.shops[0].id, 'S90002');
const g2 = await call('POST', '/api/guest/group', { request: r.json.request, shop: 'S90002' });
await call('POST', '/api/shop/S90002/group/' + g2.json.inquiry, { accept: false, reason: 'too_many' }, { 'x-shop-pin': '2222' });
r = await call('POST', '/api/guest/ask', { origin: 'test', party: 10, text: 'soju and beer, Korean pub' });
assert.equal(r.json.status, 'none', '인원 초과 거절이 반영되어 같은 요청이 꺼짐');

// 16) 분위기로만 말함: 현지인 가는 시끌벅적한 곳 → 메뉴·술을 몰라도 S90002·S90003이 켜짐, 알아들은 분위기를 돌려줌
r = await call('POST', '/api/guest/ask', { origin: 'test', text: 'Somewhere lively where locals actually go, not touristy' });
assert.equal(r.json.status, 'found'); assert.deepEqual(r.json.shops.map((s) => s.id).sort(), ['S90002', 'S90003']);
assert.ok(r.json.vibes.includes('Where locals go') && r.json.vibes.includes('Lively'));
assert.ok(r.json.shops[0].tags.includes('Mostly local crowd'));
// 17) 데이트: 조용함이 조건, 은은한 조명·가격대는 순위 → 와인바
r = await call('POST', '/api/guest/ask', { origin: 'test', text: 'a romantic spot for a date with my girlfriend' });
assert.equal(r.json.shops[0].id, 'S90001'); assert.ok(r.json.shops[0].tags.includes('Soft lighting'));
// 18) 한국 체험: 고기·포차·치맥 중 하나 → 야외석 있는 S90003이 먼저
r = await call('POST', '/api/guest/ask', { origin: 'test', text: 'something very Korean, like in the dramas' });
assert.equal(r.json.shops[0].id, 'S90003');
// 19) 사진 예쁜 저렴한 곳 → 둘 다 맞는 곳이 없어 꺼진 불, 공직자 요약에 분위기별로 잡힘
r = await call('POST', '/api/guest/ask', { origin: 'test', text: 'cheap but instagrammable' });
assert.equal(r.json.status, 'none');
r = await call('GET', '/api/ops/summary?since=2000-01-01', null, { 'x-ops-token': 'ops-test' });
assert.ok(r.json.dark_by_want.vibe_trendy >= 1 && r.json.dark_by_want.vibe_casual >= 1);

// 20) 규칙이 모르는 언어(스페인어·베트남어)도 번역해서 같은 판정, 라벨은 손님 언어로
for (const [txt, lang] of [['Quiero un lugar animado donde vayan los locales', 'es'], ['Tôi muốn một quán nhậu đông vui, chỗ người địa phương hay đi', 'vi']]) {
  r = await call('POST', '/api/guest/ask', { origin: 'test', text: txt });
  assert.equal(r.json.lang, lang); assert.equal(r.json.status, 'found');
  assert.deepEqual(r.json.shops.map((s) => s.id).sort(), ['S90002', 'S90003']);
  assert.ok(r.json.vibes.length && r.json.vibes.every((v) => !v.startsWith('[')), '다듬은 번역이 없는 언어는 라벨을 영어로 (기계 번역이 낱말 뜻을 틀려서)');
}
// 21) 화면 문구 번역은 D1에 저장돼 두 번째부터 모델을 부르지 않는다
const before = AI.calls;
const ui1 = await call('GET', '/api/guest/ui?lang=th');
const mid = AI.calls;
const ui2 = await call('GET', '/api/guest/ui?lang=th');
assert.ok(mid > before); assert.equal(AI.calls, mid); assert.equal(ui1.json.strings['Show places'], '[th] Show places'); assert.deepEqual(ui1.json, ui2.json);
console.log('ok: API 시나리오 21개 통과');
