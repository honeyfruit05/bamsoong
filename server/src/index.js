// 서울 밤빛지도 API (Cloudflare Worker + D1)
// 바인딩: DB (D1), AI (Workers AI 번역). 비밀값: OPS_TOKEN(공직자 화면), 선택: ANTHROPIC_API_KEY, SEOUL_KEY(열린데이터광장), DATA_GO_KR_KEY(공공데이터포털). 변수: ORIGINS
// 사용자 경로(/api/guest, /api/shop)와 공직자 경로(/api/ops)는 분리한다. 공직자 경로는 집계만 돌려준다.

import { judge, foldAttrs, coverage, checkQueue, simulate, KEYS, GROUP_FROM, CATS, state } from './judge.js';
import { intent, toReq } from './intent.js';
import { VIBES } from './vibes.js';
import { localize, UI_STRINGS } from './lang.js';
import { normLang, zhVariant } from './fixed_i18n.js';
import { runEval } from './evalset.js';
import { fillEstimated, estimateKey } from './estimate.js';
import { romanize } from './romanize.js';
import { OBS_KEYS } from './vibes.js';
import { handle as bamtable, collectLive } from './bamtable.js';
import { loadExtras, lineOf, ratingOf, isChain, trKo, STAMPS_TO_UNLOCK, RATING_MIN } from './extras.js';
import { homeGuide, cityNow, nightBusNow, seoulGet, pickCity, AREA, NIGHT_BUS } from './transit.js';

// 출발점(QR이 붙은 곳)별로 걸어서 갈 골목. 시연 기본값은 본선 대회장(상상플래닛 성수) 주변.
const DEFAULT_ORIGINS = {
  venue: { lat: 37.54142, lng: 127.058195, zones: ['성수역', '성수동카페거리', '성수119안전센터'] }
};

const J = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });
const now = () => new Date().toISOString();
const rid = (p) => p + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
const code4 = () => String(Math.floor(1000 + Math.random() * 9000));
const kstHour = (d = new Date()) => (d.getUTCHours() + 9) % 24;

async function loadShops(env, zones) {
  const qs = zones.map(() => '?').join(',');
  const shops = (await env.DB.prepare(`SELECT * FROM shops WHERE zone IN (${qs})`).bind(...zones).all()).results;
  if (!shops.length) return [];
  const ids = shops.map((s) => s.id);
  const rows = [];
  for (let i = 0; i < ids.length; i += 90) {
    const part = ids.slice(i, i + 90);
    rows.push(...(await env.DB.prepare(`SELECT * FROM attrs WHERE shop_id IN (${part.map(() => '?').join(',')})`).bind(...part).all()).results);
  }
  const folded = foldAttrs(rows);
  return shops.map((s) => ({ ...s, cats: JSON.parse(s.cats || '[]'), attrs: folded[s.id] || {} }));
}

function rank(matchedIds, shops, soft, issuedToday, origin) {
  const byId = Object.fromEntries(shops.map((s) => [s.id, s]));
  // 1) 분위기 순위 신호(soft)가 확인된 예로 많이 맞는 곳 2) 오늘 추천이 덜 간 곳(분산) 3) 가까운 곳
  const m = (s) => -(soft || []).filter((k) => state(s.attrs, k) === 'yes').length;
  const d = (s) => Math.hypot((s.lat - origin.lat) * 111000, (s.lng - origin.lng) * 88200);
  return matchedIds.map((id) => byId[id]).sort((a, b) => m(a) - m(b) || (issuedToday[a.id] || 0) - (issuedToday[b.id] || 0) || d(a) - d(b));
}

const WHY = { good_price: 'Listed fair-price shop', model_restaurant: 'District-certified clean kitchen', tourist_restaurant: 'Registered tourist restaurant', lively: 'Lively', crowd_local: 'Mostly local crowd', light_dim: 'Soft lighting', photo_spot: 'Photogenic', price_low: 'Budget-friendly', price_high: 'Special-occasion prices', seat_counter: 'Bar counter', seat_floor: 'Floor seating', seat_room: 'Private room', table_grill: 'Grill at your table', quiet: 'Quiet room', solo_ok: 'Solo OK', english_menu: 'English menu', price_shown: 'Prices shown', foreign_card: 'Foreign cards', serves_alcohol: 'Drinks', outdoor_seat: 'Outdoor seats', vegetarian: 'Vegetarian options', open_after_22: 'Open late', private_hire: 'Private hire' };
// 카테고리 이름 (stores/taxonomy.py CATS의 영어 이름과 같다)
const CAT_EN = { kbbq: 'Korean BBQ', pocha: 'Pocha & Korean pub', chimaek: 'Chicken & beer', bar: 'Bar', beer: 'Beer, pub, brewery', live: 'Live music', kmeal: 'Korean meal', seafood: 'Seafood', japanese: 'Japanese', chinese: 'Chinese', western: 'Western', world: 'Asian & world food', snack: 'Street food & snacks', cafe: 'Cafe & dessert', conv: 'Convenience store' };
const GLOW = { pocha: 0, kbbq: 0, chimaek: 0, seafood: 0, bar: 1, beer: 1, live: 1, kmeal: 2, snack: 2, chinese: 2, japanese: 2, western: 2, world: 2, cafe: 3, conv: 4 };
const catOf = (s) => CATS.find((c) => state(s.attrs, 'cat_' + c) === 'yes') || s.cat;
const DRINK_EN = { wine: 'Wine', cocktail: 'Cocktails', whisky: 'Whisky', beer: 'Beer', soju: 'Soju & makgeolli' };

async function guestAsk(env, body) {
  const origins = env.ORIGINS ? JSON.parse(env.ORIGINS) : DEFAULT_ORIGINS;
  const origin = origins[body.origin || 'venue'] || DEFAULT_ORIGINS.venue;
  const it = await intent(env, String(body.text || ''));
  // 화면에서 인원을 고르면 그 값이 문장보다 우선한다
  if (Number.isFinite(+body.party) && +body.party >= 1) it.party = Math.min(Math.round(+body.party), 200);
  const shops = await loadShops(env, origin.zones);
  const q = toReq(it);
  const r = judge({ ...q, zones: origin.zones }, shops);
  const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const issued = (await env.DB.prepare(`SELECT shop_id, COUNT(*) n FROM coupons WHERE substr(issued_at,1,10) >= ? GROUP BY shop_id`).bind(today).all()).results;
  const issuedToday = Object.fromEntries(issued.map((x) => [x.shop_id, x.n]));
  const confirmed = rank(r.matched, shops, q.soft, issuedToday, origin).slice(0, 3);
  // 확인된 곳이 3곳보다 적으면 공식 자료로 어림한 확인 전 가게로 채운다 (공직자 지표는 r.result 그대로)
  const est = fillEstimated({ ...q, zones: origin.zones }, shops, confirmed.map((x) => x.id), 3, origin);
  const top = [...confirmed.map((x) => ({ s: x, basis: 'confirmed' })), ...est.map((x) => ({ s: x.s, basis: 'estimated', score: x.score }))];
  const dist = (x) => Math.round(Math.hypot((x.lat - origin.lat) * 111000, (x.lng - origin.lng) * 88200));
  const id = rid('R');
  const h = kstHour();
  await env.DB.prepare(`INSERT INTO requests (id, at, lang, zones, need, want, party, mood, result, matched, one_short, check_pairs, late) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, now(), it.lang, JSON.stringify(origin.zones), JSON.stringify(it.need), JSON.stringify({ cats: it.cats, drinks: it.drinks, vibes: it.vibes }), it.party, it.mood, r.result, JSON.stringify(top.map((x) => x.s.id)), JSON.stringify(r.oneShort), JSON.stringify(r.check), h >= 1 && h < 5 ? 1 : 0).run();
  // 손님에게는 추천과 상태만. 꺼진 불·확인 필요라는 행정 용어는 보내지 않는다.
  const out = {
    request: id,
    status: top.length ? 'found' : 'none',
    party: it.party,
    vibes: (it.vibes || []).map((v) => VIBES[v].en),   // 손님 말을 어떻게 알아들었는지 화면에 보여 준다
    group: it.party >= GROUP_FROM,   // 단체면 화면에 '단체 문의 보내기' 버튼
    shops: top.map(({ s, basis }) => {
      const ok = (k) => (basis === 'confirmed' ? state(s.attrs, k) === 'yes' : estimateKey(s, k) >= 0.6);
      const keys = [...new Set([...q.need, ...(q.soft || [])])].filter((k) => WHY[k] && k !== 'foreign_card' && ok(k));
      const m = dist(s);
      return {
        id: s.id, name: s.name, name_en: romanize(s.name), lat: s.lat, lng: s.lng, floor: s.floor, basis,
        dist_m: m, walk_min: Math.max(1, Math.round((m * 1.3) / 75)),
        kind: CAT_EN[catOf(s)] || null,
        glow: GLOW[catOf(s)] ?? 5,   // 지도 불빛 색 (lights.json groups 순서)
        tags: (() => {
          const drinks = it.drinks.filter((d) => ok('drink_' + d)).map((d) => DRINK_EN[d]);
          const soft = keys.filter((k) => (q.soft || []).includes(k) || OBS_KEYS.includes(k));
          const base = keys.filter((k) => !soft.includes(k) && !(k === 'serves_alcohol' && drinks.length));
          return [...drinks, ...soft.map((k) => WHY[k]), ...base.map((k) => WHY[k])].slice(0, 4);
        })(),
        seats: it.party >= GROUP_FROM && s.attrs.group_max ? +s.attrs.group_max.v : undefined
      };
    })
  };
  // 한 줄 설명(출처 있는 것만), 쿠폰 쓴 손님 별점, 운영자가 검증한 동네 가게
  const langForLine = body.lang ? normLang(body.lang) : (it.lang === 'zh' ? zhVariant(body.text) : it.lang);
  const ex = await loadExtras(env, out.shops.map((x) => x.id));
  for (const sh of out.shops) { sh.line = await lineOf(env, ex, sh.id, langForLine); sh.rating = ratingOf(ex, sh.id); sh.pick = !!ex.picks[sh.id]; }
  // 라벨을 손님 언어로 (번역 모델이 있을 때). 가게 이름은 그대로 둔다
  // 앱에서 고른 화면 언어가 있으면 라벨은 그 언어로 (칩은 영어 문장을 보내고 화면 언어를 함께 보낸다)
  out.lang = body.lang ? normLang(body.lang) : it.lang === 'zh' ? zhVariant(body.text) : it.lang;
  if (out.lang && out.lang !== 'en') {
    const all = [...out.vibes, ...out.shops.flatMap((s) => [s.kind, ...s.tags]).filter(Boolean)];
    const tr = await localize(env, all, out.lang, { mt: false }); // 라벨은 다듬은 번역만, 없으면 영어
    out.vibes = out.vibes.map((v) => tr[v]);
    out.shops = out.shops.map((s) => ({ ...s, kind: s.kind && tr[s.kind], tags: s.tags.map((t) => tr[t]) }));
  }
  return J(out);
}

async function guestCoupon(env, body) {
  const req = await env.DB.prepare('SELECT matched FROM requests WHERE id=?').bind(body.request).first();
  if (!req || !JSON.parse(req.matched || '[]').includes(body.shop)) return J({ error: '추천받은 가게에서만 쿠폰을 받을 수 있어요' }, 400);
  const dup = await env.DB.prepare('SELECT id, code, expires_at FROM coupons WHERE request_id=? AND shop_id=?').bind(body.request, body.shop).first();
  if (dup) return J({ coupon: dup.id, code: dup.code, expires: dup.expires_at });
  const id = rid('C'), code = code4(), exp = new Date(Date.now() + 3 * 3600e3).toISOString();
  await env.DB.prepare('INSERT INTO coupons (id, request_id, shop_id, code, issued_at, expires_at, guest) VALUES (?,?,?,?,?,?,?)').bind(id, body.request, body.shop, code, now(), exp, guestId(body.g)).run();
  return J({ coupon: id, code, expires: exp });
}

// 손님 기기 번호: 앱이 처음 열릴 때 만든 무작위 16자리. 이름·연락처와 묶지 않는다
const guestId = (g) => (/^[0-9a-f]{16}$/.test(String(g || '')) ? String(g) : null);

// 쿠폰 상태: 가게가 확인하면 도장이 찍힌다
async function guestCouponStatus(env, id) {
  const c = await env.DB.prepare('SELECT c.redeemed_at, c.shop_id, r.stars FROM coupons c LEFT JOIN ratings r ON r.coupon_id=c.id WHERE c.id=?').bind(id).first();
  if (!c) return J({ error: 'not found' }, 404);
  return J({ redeemed: !!c.redeemed_at, stamp: !!c.redeemed_at, rated: c.stars != null, stars: c.stars ?? undefined });
}

// 별점: 쿠폰을 쓴 뒤 한 번만
async function guestRate(env, body) {
  const c = await env.DB.prepare('SELECT shop_id, redeemed_at FROM coupons WHERE id=?').bind(body.coupon).first();
  const st = Math.round(+body.stars);
  if (!c || !c.redeemed_at || !(st >= 1 && st <= 5)) return J({ error: '쿠폰을 쓴 뒤에만 별점을 남길 수 있어요' }, 400);
  await env.DB.prepare('INSERT OR IGNORE INTO ratings (coupon_id, shop_id, stars, at) VALUES (?,?,?,?)').bind(body.coupon, c.shop_id, st, now()).run();
  return J({ ok: true });
}

// 도장 수첩: 이 기기로 받은 쿠폰 중 가게가 확인한 것
async function stampsOf(env, g) {
  if (!g) return [];
  return (await env.DB.prepare(`SELECT c.shop_id, c.redeemed_at at, s.name, s.zone, (p.shop_id IS NOT NULL) pick FROM coupons c JOIN shops s ON s.id=c.shop_id LEFT JOIN picks p ON p.shop_id=c.shop_id WHERE c.guest=? AND c.redeemed_at IS NOT NULL ORDER BY c.redeemed_at`).bind(g).all()).results;
}
async function guestStamps(env, url) {
  const st = await stampsOf(env, guestId(url.searchParams.get('g')));
  const picks = (await env.DB.prepare('SELECT COUNT(*) n FROM picks').first()).n;
  return J({ stamps: st.map((x) => ({ shop: x.shop_id, name: x.name, at: x.at, pick: !!x.pick })), need: STAMPS_TO_UNLOCK, unlocked: st.length >= STAMPS_TO_UNLOCK, picks });
}

// 동네 가게: 구청 운영자가 현장 확인하고 지정한 곳. 도장 3개를 모은 손님에게 열린다
async function guestPicks(env, url) {
  const g = guestId(url.searchParams.get('g'));
  const lang = normLang(url.searchParams.get('lang'));
  const st = await stampsOf(env, g);
  const rows = (await env.DB.prepare('SELECT s.*, p.note_ko, p.at picked_at FROM picks p JOIN shops s ON s.id=p.shop_id ORDER BY p.at DESC').all()).results;
  if (st.length < STAMPS_TO_UNLOCK) return J({ locked: true, have: st.length, need: STAMPS_TO_UNLOCK, count: rows.length });
  const ex = await loadExtras(env, rows.map((r) => r.id));
  const o = DEFAULT_ORIGINS.venue;
  const visited = new Set(st.map((x) => x.shop_id));
  const out = [];
  for (const r of rows) {
    const m = Math.round(Math.hypot((r.lat - o.lat) * 111000, (r.lng - o.lng) * 88200));
    out.push({ id: r.id, name: r.name, name_en: romanize(r.name), lat: r.lat, lng: r.lng, glow: GLOW[r.cat] ?? 5, kind: CAT_EN[r.cat] || null, walk_min: Math.max(1, Math.round((m * 1.3) / 75)), line: await lineOf(env, ex, r.id, lang), rating: ratingOf(ex, r.id), visited: visited.has(r.id) });
  }
  if (lang !== 'en') {
    const tr = await localize(env, out.map((x) => x.kind).filter(Boolean), lang, { mt: false });
    out.forEach((x) => { if (x.kind) x.kind = tr[x.kind]; });
  }
  return J({ locked: false, picks: out });
}

// 동네 가게 쿠폰: 추천 요청 없이 받으므로 요청 기록을 따로 남긴다 (result='pick', 지표의 요청 수에는 넣지 않는다)
async function guestPickCoupon(env, body) {
  const g = guestId(body.g);
  if ((await stampsOf(env, g)).length < STAMPS_TO_UNLOCK) return J({ error: '도장 3개를 모아야 받을 수 있어요' }, 403);
  const p = await env.DB.prepare('SELECT p.shop_id, s.zone FROM picks p JOIN shops s ON s.id=p.shop_id WHERE p.shop_id=?').bind(body.shop).first();
  if (!p) return J({ error: '동네 가게가 아니에요' }, 400);
  const id = rid('R');
  await env.DB.prepare(`INSERT INTO requests (id, at, lang, zones, need, want, party, mood, result, matched, one_short, check_pairs, late) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, now(), normLang(body.lang), JSON.stringify([p.zone]), '[]', JSON.stringify({ via: 'pick' }), 1, null, 'pick', JSON.stringify([p.shop_id]), '[]', '[]', 0).run();
  return guestCoupon(env, { request: id, shop: p.shop_id, g });
}

// 쿠폰을 쓴 손님이 한 번 답한다: "영어 메뉴 있었나요?" 같은 칸. 2명 이상 같은 답이면 guest 출처로 인정.
async function guestConfirm(env, body) {
  const c = await env.DB.prepare('SELECT shop_id, redeemed_at FROM coupons WHERE id=?').bind(body.coupon).first();
  if (!c || !c.redeemed_at || !KEYS.includes(body.key) || !['yes', 'no'].includes(body.v)) return J({ error: '쿠폰을 쓴 뒤에만 답할 수 있어요' }, 400);
  await env.DB.prepare('INSERT INTO attrs (shop_id, key, v, how, by_who, at) VALUES (?,?,?,?,?,?)').bind(c.shop_id, body.key, body.v, 'guest_vote', body.coupon, now()).run();
  const votes = (await env.DB.prepare(`SELECT v, COUNT(*) n FROM attrs WHERE shop_id=? AND key=? AND how='guest_vote' GROUP BY v`).bind(c.shop_id, body.key).all()).results;
  const win = votes.find((x) => x.n >= 2 && x.n > (votes.find((y) => y.v !== x.v)?.n || 0));
  if (win) await env.DB.prepare('INSERT OR IGNORE INTO attrs (shop_id, key, v, how, by_who, at) VALUES (?,?,?,?,?,?)').bind(c.shop_id, body.key, win.v, 'guest', 'votes', now()).run();
  return J({ ok: true });
}

// 단체 문의: 손님이 추천받은 가게에 '우리 N명 지금 가도 되나요'를 보낸다. 가게가 수락하면 쿠폰이 나간다.
async function guestGroup(env, body) {
  const req = await env.DB.prepare('SELECT matched, party FROM requests WHERE id=?').bind(body.request).first();
  if (!req || !JSON.parse(req.matched || '[]').includes(body.shop)) return J({ error: '추천받은 가게에만 문의할 수 있어요' }, 400);
  if ((req.party || 1) < GROUP_FROM) return J({ error: '단체(5명 이상) 요청에서만 보낼 수 있어요' }, 400);
  const dup = await env.DB.prepare('SELECT id, status FROM group_inquiries WHERE request_id=? AND shop_id=?').bind(body.request, body.shop).first();
  if (dup) return J({ inquiry: dup.id, status: dup.status });
  const id = rid('G');
  await env.DB.prepare('INSERT INTO group_inquiries (id, request_id, shop_id, party, status, created_at) VALUES (?,?,?,?,?,?)').bind(id, body.request, body.shop, req.party, 'pending', now()).run();
  return J({ inquiry: id, status: 'pending' });
}

async function guestGroupStatus(env, gid) {
  const g = await env.DB.prepare('SELECT g.status, g.coupon_id, c.code, c.expires_at FROM group_inquiries g LEFT JOIN coupons c ON c.id=g.coupon_id WHERE g.id=?').bind(gid).first();
  if (!g) return J({ error: 'not found' }, 404);
  return J({ status: g.status, coupon: g.coupon_id || undefined, code: g.code || undefined, expires: g.expires_at || undefined });
}

async function shopGroups(env, shopId) {
  const rows = (await env.DB.prepare(`SELECT id, party, created_at FROM group_inquiries WHERE shop_id=? AND status='pending' ORDER BY created_at`).bind(shopId).all()).results;
  return J({ pending: rows });
}

async function shopGroupDecide(env, shopId, gid, body) {
  const g = await env.DB.prepare(`SELECT * FROM group_inquiries WHERE id=? AND shop_id=? AND status='pending'`).bind(gid, shopId).first();
  if (!g) return J({ error: '대기 중인 문의가 아니에요' }, 404);
  const t = now();
  if (body.accept) {
    const cid = rid('C'), code = code4(), exp = new Date(Date.now() + 3 * 3600e3).toISOString();
    await env.DB.prepare('INSERT INTO coupons (id, request_id, shop_id, code, issued_at, expires_at) VALUES (?,?,?,?,?,?)').bind(cid, g.request_id, shopId, code, t, exp).run();
    await env.DB.prepare(`UPDATE group_inquiries SET status='accepted', decided_at=?, coupon_id=? WHERE id=?`).bind(t, cid, gid).run();
    // 수락은 그 인원을 받을 수 있다는 가게 확인이다. 이미 확인된 최대 인원보다 크면 올린다.
    const cur = foldAttrs((await env.DB.prepare(`SELECT * FROM attrs WHERE shop_id=? AND key='group_max'`).bind(shopId).all()).results)[shopId]?.group_max;
    if (!cur || +cur.v < g.party) await env.DB.prepare('INSERT INTO attrs (shop_id, key, v, how, by_who, at) VALUES (?,?,?,?,?,?)').bind(shopId, 'group_max', String(g.party), 'shop', 'group_accept', t).run();
    return J({ ok: true, status: 'accepted', code });
  }
  await env.DB.prepare(`UPDATE group_inquiries SET status='declined', decided_at=?, reason=? WHERE id=?`).bind(t, body.reason || null, gid).run();
  // '인원이 너무 많아요'로 거절하면 그 인원은 못 받는다는 확인이다. 오늘 자리가 없다는 거절은 인원 정보로 쓰지 않는다.
  if (body.reason === 'too_many') await env.DB.prepare('INSERT INTO attrs (shop_id, key, v, how, by_who, at) VALUES (?,?,?,?,?,?)').bind(shopId, 'group_max', String(g.party - 1), 'shop', 'group_decline', t).run();
  return J({ ok: true, status: 'declined' });
}

async function shopAuth(env, shopId, pin) {
  const s = await env.DB.prepare('SELECT id, shop_pin FROM shops WHERE id=?').bind(shopId).first();
  return s && s.shop_pin && s.shop_pin === pin;
}

async function shopRedeem(env, shopId, body) {
  const c = await env.DB.prepare('SELECT * FROM coupons WHERE shop_id=? AND code=? AND redeemed_at IS NULL ORDER BY issued_at DESC').bind(shopId, String(body.code || '')).first();
  if (!c) return J({ error: '오늘 이 가게에서 쓸 수 있는 쿠폰이 아니에요' }, 404);
  if (c.expires_at < now()) return J({ error: '유효 시간이 지난 쿠폰이에요' }, 410);
  const amt = Number.isFinite(+body.amount) && +body.amount > 0 ? Math.round(+body.amount) : null;
  await env.DB.prepare('UPDATE coupons SET redeemed_at=?, amount=? WHERE id=?').bind(now(), amt, c.id).run();
  // 쿠폰 사용 = 가게가 실제로 열려 있다는 확인
  await env.DB.prepare(`UPDATE shops SET exists_state='open' WHERE id=?`).bind(shopId).run();
  return J({ ok: true, coupon: c.id });
}

async function shopGaps(env, shopId) {
  const rows = (await env.DB.prepare(`SELECT one_short FROM requests WHERE result!='lit' AND one_short LIKE ?`).bind('%' + shopId + '%').all()).results;
  const t = {};
  for (const r of rows) for (const [sid, k] of JSON.parse(r.one_short)) if (sid === shopId) t[k] = (t[k] || 0) + 1;
  return J({ shop: shopId, missed: Object.entries(t).map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n) });
}

const validAttr = (key, v) => (key === 'group_max' ? Number.isInteger(+v) && +v >= 1 && +v <= 500 : KEYS.includes(key) && ['yes', 'no'].includes(v));

async function shopSetAttr(env, shopId, body) {
  if (!validAttr(body.key, String(body.v))) return J({ error: 'bad attr' }, 400);
  await env.DB.prepare('INSERT INTO attrs (shop_id, key, v, how, by_who, at) VALUES (?,?,?,?,?,?)').bind(shopId, body.key, String(body.v), 'shop', shopId, now()).run();
  return J({ ok: true });
}

async function opsSummary(env, url) {
  const since = url.searchParams.get('since') || new Date(Date.now() - 7 * 864e5).toISOString();
  const reqs = (await env.DB.prepare("SELECT * FROM requests WHERE at >= ? AND result != 'pick'").bind(since).all()).results.map((r) => ({ ...r, zones: JSON.parse(r.zones), need: JSON.parse(r.need), want: JSON.parse(r.want || '{}'), oneShort: JSON.parse(r.one_short || '[]'), check: JSON.parse(r.check_pairs || '[]') }));
  const n = reqs.length, by = (k) => reqs.filter((r) => r.result === k).length;
  const cps = (await env.DB.prepare('SELECT * FROM coupons WHERE issued_at >= ?').bind(since).all()).results;
  const red = cps.filter((c) => c.redeemed_at), amts = red.filter((c) => c.amount).map((c) => c.amount);
  const zones = [...new Set(reqs.flatMap((r) => r.zones))];
  const shops = zones.length ? await loadShops(env, zones) : [];
  const cov = Object.fromEntries(zones.map((z) => [z, coverage(shops, z, ['foreign_card', 'english_menu', 'solo_ok', 'price_shown', 'open_after_22'])]));
  const langs = {};
  reqs.filter((r) => r.result === 'dark').forEach((r) => { langs[r.lang] = (langs[r.lang] || 0) + 1; });
  // 무엇을 찾다가 꺼졌나: 요청한 카테고리·술별 꺼진 불 수
  const darkByWant = {};
  for (const r of reqs.filter((x) => x.result === 'dark')) for (const w of [...(r.want.cats || []), ...(r.want.drinks || []).map((d) => 'drink_' + d), ...(r.want.vibes || []).map((v) => 'vibe_' + v)]) darkByWant[w] = (darkByWant[w] || 0) + 1;
  const groups = reqs.filter((r) => (r.party || 1) >= GROUP_FROM);
  const gq = (await env.DB.prepare('SELECT status, COUNT(*) n FROM group_inquiries WHERE created_at >= ? GROUP BY status').bind(since).all()).results;
  return J({
    period_from: since, requests: n, lit: by('lit'), dark: by('dark'), unknown: by('unknown'),
    unmet_rate: n ? by('dark') / n : null,               // 꺼진 불만 미충족으로 센다
    unknown_rate: n ? by('unknown') / n : null,          // 우리가 모르는 비율은 따로 보여 준다
    coupon_issued: cps.length, coupon_redeemed: red.length,
    conversion: cps.length ? red.length / cps.length : null,
    avg_amount: amts.length ? Math.round(amts.reduce((a, b) => a + b, 0) / amts.length) : null,
    late_share: n ? reqs.filter((r) => r.late).length / n : null,
    dark_by_lang: langs, dark_by_want: darkByWant, coverage: cov,
    group_requests: groups.length,
    group_dark: groups.filter((r) => r.result === 'dark').length,
    group_unmet_rate: groups.length ? groups.filter((r) => r.result === 'dark').length / groups.length : null,
    group_inquiries: Object.fromEntries(gq.map((x) => [x.status, x.n]))
  });
}

// 귀가 안내. ?at=ISO시각 을 주면 그 시각 기준으로 계산한다 (시연용)
const HOME_MSG = {
  ok: 'You still have time before the last train.',
  hurry: 'Leave now to catch the last train.',
  night_bus: 'The last train has gone. Night bus N73 stops near Seongsu Station.',
  after_service: 'Trains start again at 5:30. A taxi is the fastest way back now.'
};
async function guestHome(env, url) {
  const lang = normLang(url.searchParams.get('lang'));
  const at = url.searchParams.get('at');
  const d = at && !isNaN(Date.parse(at)) ? new Date(at) : new Date();
  const g = homeGuide(d);
  const [area, bus] = await Promise.all([cityNow(env), g.phase === 'night_bus' || g.phase === 'hurry' ? nightBusNow(env) : null]);
  const t = await localize(env, ['Getting back to your hotel', HOME_MSG[g.phase]], lang);
  return J({
    lang, title: t['Getting back to your hotel'], message: t[HOME_MSG[g.phase]], ...g,
    area_now: area ? { area: area.area, congestion: area.congestion, at: area.at, trains: area.trains } : null,
    night_bus_now: bus
  });
}

// 공직자: 성수카페거리 지금 상태 (혼잡도, 비거주 인구 비율, 상권 단계)
async function opsArea(env) {
  const a = await cityNow(env);
  if (!a) return J({ area: AREA, available: false, reason: 'SEOUL_KEY 없음' });
  return J({ available: true, area: a.area, congestion: a.congestion, non_resident_rate: a.non_resident_rate, commerce: a.commerce, at: a.at, note: '비거주 인구 비율은 외국인 비율이 아니다' });
}

// 배포 뒤 확인용: 실시간 API가 실제로 붙는지 (8088 포트 소켓, 버스 API)
async function opsTransitCheck(env) {
  const out = { seoul_key: !!env.SEOUL_KEY, data_go_kr_key: !!env.DATA_GO_KR_KEY };
  if (env.SEOUL_KEY) {
    try { const c = pickCity(await seoulGet(env, `/${encodeURIComponent(env.SEOUL_KEY)}/json/citydata_eng/1/5/${encodeURIComponent(AREA)}`)); out.citydata = c ? { ok: true, congestion: c.congestion, at: c.at, trains: c.trains.length } : { ok: false, reason: '응답에 CITYDATA 없음' }; }
    catch (e) { out.citydata = { ok: false, reason: String(e.message || e).slice(0, 200) }; }
  }
  if (env.DATA_GO_KR_KEY) {
    try { const b = await nightBusNow({ ...env, DB: null }); out.bus = b.map((x) => ({ ars: x.ars, found: !x.missing, stop: x.stop, arrival1: x.arrival1 })); }
    catch (e) { out.bus = { ok: false, reason: String(e.message || e).slice(0, 200) }; }
  }
  return J(out);
}

// 손님 문장 해석 모델 채점 (공직자 토큰). 무료 한도 안에서 쓰는 후보만 허용
// qwen3-30b는 2026-11-20에 서비스 종료라 뺐다 (12/16 채점에서 5028 오류로 확인)
export const EVAL_MODELS = ['rules', '@cf/zai-org/glm-4.7-flash', '@cf/google/gemma-4-26b-a4b-it', '@cf/mistralai/mistral-small-3.1-24b-instruct', '@cf/meta/llama-3.3-70b-instruct-fp8-fast'];
async function opsLlmEval(env, body) {
  const model = body.model || 'rules';
  const inner = model.startsWith('hybrid:') ? model.slice(7) : model;
  if (!EVAL_MODELS.includes(inner) || inner === 'rules' && model !== 'rules') return J({ error: 'model not allowed', allowed: EVAL_MODELS, hybrid: 'hybrid:<모델>' }, 400);
  if (model !== 'rules' && !env.AI) return J({ error: 'AI binding 없음' }, 400);
  const set = ['main', 'holdout', 'all'].includes(body.set) ? body.set : 'main';
  return J({ ...(await runEval(env, model, body.ids, set)), current: env.AI_INTENT_MODEL || null, route: env.AI_ROUTE || 'hybrid' });
}

// 동네 가게 검증: 후보는 체인점이 아니고, 쿠폰 방문·별점·공식 지정 중 하나라도 근거가 있는 곳
async function opsPicks(env) {
  const picks = (await env.DB.prepare('SELECT p.*, s.name, s.zone, s.lat, s.lng FROM picks p JOIN shops s ON s.id=p.shop_id ORDER BY p.at DESC').all()).results;
  const visits = (await env.DB.prepare('SELECT shop_id, COUNT(*) n FROM coupons WHERE redeemed_at IS NOT NULL GROUP BY shop_id').all()).results;
  const rates = (await env.DB.prepare('SELECT shop_id, AVG(stars) avg, COUNT(*) n FROM ratings GROUP BY shop_id').all()).results;
  const off = (await env.DB.prepare(`SELECT shop_id, GROUP_CONCAT(DISTINCT key) k FROM attrs WHERE how='official' AND v='yes' AND key IN ('good_price','model_restaurant','tourist_restaurant') GROUP BY shop_id`).all()).results;
  const V = Object.fromEntries(visits.map((x) => [x.shop_id, x.n])), R = Object.fromEntries(rates.map((x) => [x.shop_id, x])), O = Object.fromEntries(off.map((x) => [x.shop_id, x.k.split(',')]));
  const ids = [...new Set([...Object.keys(V), ...Object.keys(R), ...Object.keys(O)])].filter((id) => !picks.some((p) => p.shop_id === id));
  const info = await shopInfo(env, ids);
  const cands = ids.map((id) => ({ id, name: info[id]?.name, zone: info[id]?.zone, lat: info[id]?.lat, lng: info[id]?.lng, visits: V[id] || 0, rating: R[id] ? { avg: Math.round(R[id].avg * 10) / 10, n: R[id].n } : null, official: O[id] || [] }))
    .filter((c) => c.name && !isChain(c.name))
    .map((c) => ({ ...c, score: c.visits * 2 + (c.rating && c.rating.n >= RATING_MIN ? (c.rating.avg - 3) * 4 + c.rating.n : 0) + c.official.length * 1.5 }))
    .sort((a, b) => b.score - a.score).slice(0, 30);
  const guests = (await env.DB.prepare(`SELECT guest, COUNT(*) n FROM coupons WHERE guest IS NOT NULL AND redeemed_at IS NOT NULL GROUP BY guest`).all()).results;
  const pickVisits = (await env.DB.prepare(`SELECT COUNT(*) n FROM coupons c JOIN requests r ON r.id=c.request_id WHERE r.result='pick' AND c.redeemed_at IS NOT NULL`).first()).n;
  return J({ picks, candidates: cands, stats: { stamp_guests: guests.length, unlocked: guests.filter((x) => x.n >= STAMPS_TO_UNLOCK).length, pick_visits: pickVisits, need: STAMPS_TO_UNLOCK } });
}
async function opsSetPick(env, body) {
  if (!/^S\d{5}$/.test(String(body.shop || ''))) return J({ error: 'bad shop' }, 400);
  if (body.remove) { await env.DB.prepare('DELETE FROM picks WHERE shop_id=?').bind(body.shop).run(); return J({ ok: true }); }
  const note = String(body.note || '').trim().slice(0, 80);
  await env.DB.prepare('INSERT OR REPLACE INTO picks (shop_id, note_ko, by_who, at) VALUES (?,?,?,?)').bind(body.shop, note || null, 'ops', now()).run();
  return J({ ok: true });
}

// 가게 주인 한 줄 소개 (한국어 60자까지). 비우면 지운다
async function shopSetLine(env, shopId, body) {
  const t = String(body.text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
  if (!t) { await env.DB.prepare('DELETE FROM shop_lines WHERE shop_id=?').bind(shopId).run(); return J({ ok: true }); }
  await env.DB.prepare('INSERT OR REPLACE INTO shop_lines (shop_id, text_ko, at, hidden) VALUES (?,?,?,0)').bind(shopId, t, now()).run();
  return J({ ok: true });
}
async function shopInfoFull(env, shopId) {
  const s = await env.DB.prepare('SELECT id, name, lat, lng, zone FROM shops WHERE id=?').bind(shopId).first();
  const line = await env.DB.prepare('SELECT text_ko FROM shop_lines WHERE shop_id=?').bind(shopId).first();
  const r = await env.DB.prepare('SELECT AVG(stars) avg, COUNT(*) n FROM ratings WHERE shop_id=?').bind(shopId).first();
  const stamps = (await env.DB.prepare('SELECT COUNT(*) n FROM coupons WHERE shop_id=? AND redeemed_at IS NOT NULL').bind(shopId).first()).n;
  const pick = await env.DB.prepare('SELECT at FROM picks WHERE shop_id=?').bind(shopId).first();
  return J({ ...s, line: line?.text_ko || '', rating: r.n ? { avg: Math.round(r.avg * 10) / 10, n: r.n } : null, stamps, pick: !!pick, rating_min: RATING_MIN });
}

// 가게 번호에 이름과 좌표를 붙인다 (공직자 화면 지도용)
async function shopInfo(env, ids) {
  const u = [...new Set(ids)];
  if (!u.length) return {};
  const rows = (await env.DB.prepare(`SELECT id, name, lat, lng, zone FROM shops WHERE id IN (${u.map(() => '?').join(',')})`).bind(...u).all()).results;
  return Object.fromEntries(rows.map((r) => [r.id, r]));
}

async function opsQueue(env) {
  const reqs = (await env.DB.prepare(`SELECT check_pairs FROM requests WHERE result='unknown'`).all()).results.map((r) => ({ check: JSON.parse(r.check_pairs || '[]') }));
  const q = checkQueue(reqs).slice(0, 50);
  const info = await shopInfo(env, q.map((x) => x.shop));
  return J({ queue: q.map((x) => ({ ...x, ...(info[x.shop] ? { name: info[x.shop].name, lat: info[x.shop].lat, lng: info[x.shop].lng, zone: info[x.shop].zone } : {}) })) });
}

async function opsSimulate(env, body) {
  const reqs = (await env.DB.prepare(`SELECT zones, one_short FROM requests WHERE result='dark'`).all()).results.map((r) => ({ zones: JSON.parse(r.zones), oneShort: JSON.parse(r.one_short || '[]') }));
  const out = simulate(reqs, body.rx || []);
  const info = await shopInfo(env, out.fixedShops.map((x) => x[0]));
  out.shops = out.fixedShops.map(([id, key]) => ({ id, key, name: info[id]?.name, lat: info[id]?.lat, lng: info[id]?.lng }));
  return J(out);
}

async function opsSetAttr(env, body) {
  // 현장 확인 시트에서 넘어온 값. how='field'
  for (const a of body.attrs || []) {
    if (!validAttr(a.key, String(a.v))) continue;
    await env.DB.prepare('INSERT OR REPLACE INTO attrs (shop_id, key, v, how, by_who, at) VALUES (?,?,?,?,?,?)').bind(a.shop, a.key, String(a.v), 'field', a.by || 'team', a.at || now()).run();
  }
  for (const e of body.exists || []) await env.DB.prepare('UPDATE shops SET exists_state=? WHERE id=?').bind(e.state, e.shop).run();
  return J({ ok: true });
}

export default {
  // 5분마다 성수카페거리와 인사동의 실시간 도시데이터를 남긴다 (어젯밤 재생, 비교 장소)
  async scheduled(event, env, ctx) { ctx.waitUntil(collectLive(env)); },
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;
    if (request.method === 'OPTIONS') return new Response(null, { headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, x-shop-pin, x-ops-token', 'access-control-allow-methods': 'GET, POST' } });
    const body = request.method === 'POST' ? await request.json().catch(() => ({})) : {};
    try {
      // 밤테이블 (예선 기획안): 테이블 QR, 가게 확인, 주민 평가, 골목 성적표
      const bt = await bamtable(env, request, url, body, { shopAuth });
      if (bt) return bt;
      // 사용자 화면 (외국인)
      if (p === '/api/guest/ask' && request.method === 'POST') return guestAsk(env, body);
      if (p === '/api/guest/coupon' && request.method === 'POST') return guestCoupon(env, body);
      if (p === '/api/guest/confirm' && request.method === 'POST') return guestConfirm(env, body);
      if (p === '/api/guest/group' && request.method === 'POST') return guestGroup(env, body);
      if (p === '/api/guest/home') return guestHome(env, url);
      if (p === '/api/guest/rate' && request.method === 'POST') return guestRate(env, body);
      if (p === '/api/guest/stamps') return guestStamps(env, url);
      if (p === '/api/guest/picks') return guestPicks(env, url);
      if (p === '/api/guest/pick' && request.method === 'POST') return guestPickCoupon(env, body);
      const cm = p.match(/^\/api\/guest\/coupon\/(C[0-9a-f]{12})$/);
      if (cm) return guestCouponStatus(env, cm[1]);
      if (p === '/api/guest/ui') { const lang = normLang(url.searchParams.get('lang')); return J({ lang, strings: await localize(env, UI_STRINGS, lang) }); }
      const gm = p.match(/^\/api\/guest\/group\/(G[0-9a-f]{12})$/);
      if (gm) return guestGroupStatus(env, gm[1]);
      // 사용자 화면 (가게)
      const m = p.match(/^\/api\/shop\/(S\d{5})\/(redeem|gaps|attr|group|info|line)(?:\/(G[0-9a-f]{12}))?$/);
      if (m) {
        if (!(await shopAuth(env, m[1], request.headers.get('x-shop-pin')))) return J({ error: '가게 PIN이 맞지 않아요' }, 401);
        if (m[2] === 'redeem') return shopRedeem(env, m[1], body);
        if (m[2] === 'gaps') return shopGaps(env, m[1]);
        if (m[2] === 'info') return shopInfoFull(env, m[1]);
        if (m[2] === 'line' && request.method === 'POST') return shopSetLine(env, m[1], body);
        if (m[2] === 'attr') return shopSetAttr(env, m[1], body);
        if (m[2] === 'group' && !m[3]) return shopGroups(env, m[1]);
        if (m[2] === 'group' && m[3] && request.method === 'POST') return shopGroupDecide(env, m[1], m[3], body);
      }
      // 공직자 화면: 토큰이 맞을 때만, 집계만
      if (p.startsWith('/api/ops/')) {
        if (!env.OPS_TOKEN || request.headers.get('x-ops-token') !== env.OPS_TOKEN) return J({ error: 'forbidden' }, 403);
        if (p === '/api/ops/summary') return opsSummary(env, url);
        if (p === '/api/ops/queue') return opsQueue(env);
        if (p === '/api/ops/picks') return opsPicks(env);
        if (p === '/api/ops/pick' && request.method === 'POST') return opsSetPick(env, body);
        if (p === '/api/ops/area') return opsArea(env);
        if (p === '/api/ops/llm/eval' && request.method === 'POST') return opsLlmEval(env, body);
        if (p === '/api/ops/transit/check') return opsTransitCheck(env);
        if (p === '/api/ops/simulate' && request.method === 'POST') return opsSimulate(env, body);
        if (p === '/api/ops/field' && request.method === 'POST') return opsSetAttr(env, body);
      }
      return J({ error: 'not found' }, 404);
    } catch (e) {
      return J({ error: String(e.message || e) }, 500);
    }
  }
};
