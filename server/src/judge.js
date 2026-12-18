// 꺼진 불 판정. 규칙과 테스트는 stores/judge.py와 같은 원칙을 따른다.
// 꺼진 불은 '후보 가게 전부가 필요한 조건 중 하나 이상을 확인된 no로 가진 경우'에만 센다.
// 모르는 칸이 하나라도 남으면 꺼진 불이 아니라 확인 필요(unknown)다.

export const BASE_KEYS = ['foreign_card', 'english_menu', 'solo_ok', 'price_shown', 'open_after_22', 'serves_alcohol', 'quiet', 'outdoor_seat', 'vegetarian'];
// 카테고리 (stores/taxonomy.py CATS와 같은 순서·코드)
export const CATS = ['kbbq', 'pocha', 'chimaek', 'bar', 'beer', 'live', 'kmeal', 'seafood', 'japanese', 'chinese', 'western', 'world', 'snack', 'cafe', 'conv'];
export const DRINKS = ['wine', 'cocktail', 'whisky', 'beer', 'soju'];
import { OBS_KEYS } from './vibes.js';
// 공식 지정 표시: 착한가격업소(행정안전부), 모범음식점(구청), 관광식당(관광진흥법). 순위 신호로만 쓴다
export const OFFICIAL_FLAGS = ['good_price', 'model_restaurant', 'tourist_restaurant'];
export const KEYS = [...BASE_KEYS, ...OFFICIAL_FLAGS, ...CATS.map((c) => 'cat_' + c), ...DRINKS.map((d) => 'drink_' + d), 'private_hire', ...OBS_KEYS];
export const GROUP_FROM = 5; // 5명부터 단체 조건을 본다 (4인 테이블 하나를 넘는 인원. 운영 가정이며 현장 확인 때 가게별 최대 인원을 받는다)

const CONFIRMED = new Set(['field', 'guest', 'shop']);
// 같은 칸에 여러 출처가 있으면 이 순서로 믿는다. law: 휴게음식점은 음주 불가(식품위생법 시행령 제21조 제8호 가목)
const TRUST = { field: 6, guest: 5, shop: 4, law: 3, official: 2, name: 1, inferred: 1 };
const isCatOrDrink = (k) => k.startsWith('cat_') || k.startsWith('drink_');

// rows: attrs 테이블 줄들 → { shopId: { key: {v, how, at} } } (가장 믿을 만한 최신 값 하나)
export function foldAttrs(rows) {
  const out = {};
  const day = (x) => new Date(new Date(x).getTime() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜 기준
  for (const r of rows) {
    if (!(r.how in TRUST)) continue; // guest_vote 같은 중간 기록은 판정에 안 쓴다
    const s = (out[r.shop_id] ||= {});
    const cur = s[r.key];
    // 날짜가 더 최근인 값이 이긴다 (가게가 영어 메뉴판을 새로 만들면 반영). 같은 날이면 더 믿을 만한 출처가 이긴다.
    const better = !cur || day(r.at) > day(cur.at) || (day(r.at) === day(cur.at) && (TRUST[r.how] > TRUST[cur.how] || (TRUST[r.how] === TRUST[cur.how] && r.at > cur.at)));
    if (better) s[r.key] = { v: r.v, how: r.how, at: r.at };
  }
  return out;
}

export function state(attrs, key) {
  const a = (attrs || {})[key];
  if (!a) return 'unknown';
  if ((a.v === 'yes' || a.v === 'no') && CONFIRMED.has(a.how)) return a.v;
  // 법이 정한 아니요: 휴게음식점의 술, 술이 있어야 하는 카테고리, 술 종류
  if (a.v === 'no' && a.how === 'law' && (key === 'serves_alcohol' || isCatOrDrink(key))) return 'no';
  // 공식 코드(인허가 업태, 상가정보 업종)와 검증된 상호명 키워드가 말하는 예
  if (a.v === 'yes' && (a.how === 'official' || a.how === 'name') && (isCatOrDrink(key) || key === 'serves_alcohol')) return 'yes';
  if (a.v === 'yes' && a.how === 'inferred' && key === 'serves_alcohol') return 'yes';
  if (a.v === 'yes' && a.how === 'official' && OFFICIAL_FLAGS.includes(key)) return 'yes';
  return 'unknown';
}

// 단체 인원: 가게가 받을 수 있는 최대 인원(현장 확인이나 가게 입력)으로만 판정한다. 인허가 면적으로 추정하지 않는다.
export function groupState(attrs, party) {
  const a = (attrs || {}).group_max;
  if (!a || !CONFIRMED.has(a.how) || !Number.isFinite(+a.v)) return 'unknown';
  return +a.v >= party ? 'yes' : 'no';
}

// 조건 목록: need(모두), anyOf(묶음마다 하나 이상), party(단체)
export function conditions(req) {
  const conds = (req.need || []).map((k) => ({ id: k, st: (s) => state(s.attrs, k) }));
  for (const g of req.anyOf || []) {
    if (!g.length) continue;
    conds.push({
      id: g.join('|'),
      st: (s) => {
        const xs = g.map((k) => state(s.attrs, k));
        return xs.includes('yes') ? 'yes' : xs.every((x) => x === 'no') ? 'no' : 'unknown';
      }
    });
  }
  if ((req.party || 1) >= GROUP_FROM) conds.push({ id: 'group_max', st: (s) => groupState(s.attrs, req.party) });
  return conds;
}

// shops: [{id, zone, night_candidate, exists_state, hold, attrs}]
export function judge(req, shops) {
  const zones = new Set(req.zones);
  const cands = shops.filter((s) => s.night_candidate && zones.has(s.zone) && s.exists_state !== 'closed' && s.exists_state !== 'not_found' && !(s.hold && s.exists_state !== 'open'));
  const conds = conditions(req);
  const matched = [], check = [], oneShort = [];
  for (const s of cands) {
    const st = conds.map((c) => [c.id, c.st(s)]);
    const nos = st.filter(([, v]) => v === 'no').map(([k]) => k);
    const unk = st.filter(([, v]) => v === 'unknown').map(([k]) => k);
    if (s.exists_state === 'unknown') unk.push('exists');
    if (!nos.length && !unk.length) matched.push(s.id);
    else if (!nos.length) unk.forEach((k) => check.push([s.id, k]));
    else if (nos.length === 1 && !unk.length) oneShort.push([s.id, nos[0]]);
  }
  const result = matched.length ? 'lit' : check.length ? 'unknown' : 'dark';
  return { result, matched, check, oneShort, candidates: cands.length };
}

export function coverage(shops, zone, keys) {
  const cs = shops.filter((s) => s.zone === zone && s.night_candidate && s.exists_state !== 'closed' && s.exists_state !== 'not_found');
  if (!cs.length) return null;
  let ok = 0;
  for (const s of cs) for (const k of keys) if ((k === 'group_max' ? groupState(s.attrs, 1) : state(s.attrs, k)) !== 'unknown') ok++;
  return ok / (cs.length * keys.length);
}

export function checkQueue(requests) {
  const q = new Map();
  for (const r of requests) for (const [sid, k] of r.check || []) {
    const id = sid + '|' + k;
    q.set(id, (q.get(id) || 0) + 1);
  }
  return [...q.entries()].sort((a, b) => b[1] - a[1]).map(([id, n]) => { const i = id.indexOf('|'); return { shop: id.slice(0, i), key: id.slice(i + 1), requests: n }; });
}

// 처방 시뮬레이션: rx = [{key, zone, count}] → 그 골목에서 그 조건 하나만 모자랐던 가게 count곳이 갖추면 켜지는 꺼진 불 수
export function simulate(darkRequests, rx) {
  const fixed = new Set();
  for (const p of rx) {
    // 그 조건으로 가장 많이 막힌 가게부터 고친다
    const tally = new Map();
    for (const r of darkRequests) for (const [sid, k] of r.oneShort || []) if (k === p.key && (!p.zone || r.zones.includes(p.zone))) tally.set(sid, (tally.get(sid) || 0) + 1);
    [...tally.entries()].sort((a, b) => b[1] - a[1]).slice(0, p.count ?? 5).forEach(([sid]) => fixed.add(sid + '\u0000' + p.key));
  }
  let lit = 0;
  for (const r of darkRequests) if ((r.oneShort || []).some(([sid, k]) => fixed.has(sid + '\u0000' + k))) lit++;
  return { lit, of: darkRequests.length, fixedShops: [...fixed].map((x) => x.split('\u0000')) };
}
