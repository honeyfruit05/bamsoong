// 확인 전 가게의 분위기·조건 추정 (공식 자료 기반).
// 현장·손님·가게가 확인한 값이 있으면 그 값(예 1, 아니요 0)을 쓰고, 없을 때만 업종·지정 명단·상권·층·면적으로 어림한다.
// 추정은 추천 순서에만 쓰고, 공직자 지표(켜짐·꺼짐·확인 필요)는 바꾸지 않는다.
import { state, conditions, GROUP_FROM } from './judge.js';

// 업종별 사전값 (0~1). 근거: 업종의 일반적인 영업 형태. 확인된 값이 들어오면 바로 덮인다
const P = {
  //            lively crowd_local quiet photo price_low price_high solo counter grill late  alcohol english
  pocha:    [.85, .75, .10, .30, .60, .15, .30, .20, .10, .90, 1.0, .25],
  chimaek:  [.80, .70, .10, .20, .60, .10, .25, .05, .00, .85, 1.0, .30],
  beer:     [.70, .40, .25, .55, .35, .30, .55, .45, .00, .85, 1.0, .65],
  bar:      [.30, .30, .75, .55, .15, .60, .75, .85, .00, .90, 1.0, .55],
  live:     [.75, .35, .15, .55, .25, .40, .50, .35, .00, .85, .95, .50],
  kbbq:     [.70, .75, .15, .30, .40, .40, .10, .05, .90, .65, .90, .30],
  kmeal:    [.40, .80, .35, .15, .75, .15, .75, .15, .10, .45, .60, .25],
  seafood:  [.55, .70, .25, .25, .30, .55, .20, .15, .05, .60, .90, .20],
  japanese: [.35, .40, .55, .45, .30, .55, .55, .55, .10, .55, .80, .40],
  chinese:  [.40, .60, .30, .20, .60, .25, .45, .05, .00, .45, .70, .25],
  western:  [.40, .25, .45, .60, .25, .55, .45, .20, .00, .45, .70, .65],
  world:    [.40, .30, .40, .50, .50, .30, .55, .15, .00, .40, .50, .55],
  snack:    [.40, .70, .30, .30, .90, .05, .85, .20, .00, .35, .25, .30],
  cafe:     [.20, .25, .70, .80, .35, .35, .85, .35, .00, .15, .15, .55],
  conv:     [.10, .60, .40, .05, .95, .00, .95, .00, .00, 1.0, .90, .60]
};
const COL = { lively: 0, crowd_local: 1, quiet: 2, photo_spot: 3, price_low: 4, price_high: 5, solo_ok: 6, seat_counter: 7, table_grill: 8, open_after_22: 9, serves_alcohol: 10, english_menu: 11 };
const NEUTRAL = .4;
const CONF = { high: .95, medium: .8, low: .5, none: .25 };
const clamp = (x) => Math.max(0, Math.min(1, x));

// 술 종류: 업종별로 그 술을 낼 가능성
const DRINK_P = {
  soju: { pocha: .95, kbbq: .9, kmeal: .6, seafood: .85, chimaek: .5, chinese: .5, conv: .9 },
  beer: { beer: 1, chimaek: .95, pocha: .75, kbbq: .7, live: .8, bar: .5, western: .5, japanese: .6, conv: .9 },
  wine: { bar: .7, western: .6, japanese: .2, live: .4, cafe: .1 },
  cocktail: { bar: .75, live: .5, western: .25, beer: .2 },
  whisky: { bar: .65, live: .35, japanese: .2 }
};

export function estimateKey(s, key) {
  const st = key === 'group_max' ? null : state(s.attrs, key);
  if (st === 'yes') return 1;
  if (st === 'no') return 0;
  const conf = CONF[s.cat_conf] ?? .25;
  if (key.startsWith('cat_')) return s.cat === key.slice(4) ? conf : 0.02;
  if (key.startsWith('drink_')) {
    if (state(s.attrs, 'serves_alcohol') === 'no') return 0;
    const p = (DRINK_P[key.slice(6)] || {})[s.cat];
    return p == null ? .05 : p * (.5 + conf / 2);
  }
  const official = state(s.attrs, 'good_price') === 'yes' || state(s.attrs, 'model_restaurant') === 'yes';
  const row = P[s.cat];
  let v = row && COL[key] != null ? row[COL[key]] * (.6 + conf * .4) + NEUTRAL * (1 - (.6 + conf * .4)) : NEUTRAL;
  // 공식 지정 명단: 동네 손님이 많고 값이 부담 없는 쪽으로
  if (official && (key === 'crowd_local' || key === 'price_low')) v += .15;
  if (official && key === 'price_high') v -= .1;
  // 상권: 카페거리는 사진·트렌디, 역 앞은 동네 손님·늦게까지
  if (s.zone === '성수동카페거리' && key === 'photo_spot') v += .12;
  if (s.zone === '성수동카페거리' && key === 'crowd_local') v -= .1;
  // 층: 지하나 2층 이상 바는 조용한 편
  const fl = String(s.floor || '');
  if ((/지하|B/.test(fl) || +fl >= 2) && key === 'quiet') v += .08;
  // 면적: 넓으면 활기·단체 쪽
  if (s.area_m2 && s.area_m2 >= 120 && key === 'lively') v += .08;
  if (key === 'foreign_card') v = .75; // 대부분 카드 단말이 해외 카드를 받는다고 보되, 확인 전이라 1로 두지 않는다
  if (key === 'light_dim') v = s.cat === 'bar' ? .8 : s.cat === 'cafe' || s.cat === 'western' ? .45 : .25;
  if (key === 'seat_floor') v = s.cat === 'kbbq' || s.cat === 'pocha' ? .35 : .05;
  if (key === 'seat_room') v = s.cat === 'kbbq' || s.cat === 'japanese' || s.cat === 'chinese' ? .3 : .1;
  if (key === 'outdoor_seat') v = s.cat === 'pocha' ? .5 : .15;
  if (key === 'private_hire') v = s.area_m2 && s.area_m2 >= 80 ? .35 : .15;
  if (key === 'price_shown') v = .6;
  if (key === 'vegetarian') v = s.cat === 'cafe' || s.cat === 'western' || s.cat === 'world' ? .45 : .15;
  return clamp(v);
}

// 요청 조건을 다 만족할 어림 확률 (조건끼리 독립이라고 본 곱). 확인된 '아니요'가 하나라도 있으면 0
export function estimateScore(req, s) {
  let p = 1;
  for (const k of req.need || []) p *= estimateKey(s, k);
  for (const g of req.anyOf || []) if (g.length) p *= Math.max(...g.map((k) => estimateKey(s, k)));
  if ((req.party || 1) >= GROUP_FROM) {
    const gm = s.attrs.group_max ? +s.attrs.group_max.v : null;
    p *= gm != null ? (gm >= req.party ? 1 : 0) : s.area_m2 ? clamp(s.area_m2 / (req.party * 6)) : .3;
  }
  // 분위기 순위 신호(soft)는 곱하지 않고 약하게 더한다
  const soft = req.soft || [];
  const bonus = soft.length ? soft.reduce((a, k) => a + estimateKey(s, k), 0) / soft.length : 0;
  return p * (0.85 + 0.15 * bonus);
}

// 확인된 곳이 3곳보다 적으면 추정 점수가 높은 확인 전 가게로 채운다
export function fillEstimated(req, shops, matchedIds, n = 3, origin) {
  const conds = conditions(req);
  const zones = new Set(req.zones);
  const taken = new Set(matchedIds);
  const d = (s) => origin ? Math.hypot((s.lat - origin.lat) * 111000, (s.lng - origin.lng) * 88200) : 0;
  const pool = shops.filter((s) => s.night_candidate && zones.has(s.zone) && !taken.has(s.id) && !s.hold
    && s.exists_state !== 'closed' && s.exists_state !== 'not_found'
    && !conds.some((c) => c.st(s) === 'no'));
  const wantsConv = (req.anyOf || []).some((g) => g.includes('cat_conv'));
  return pool.map((s) => {
    let score = estimateScore(req, s);
    if (s.cat === 'conv' && !wantsConv) score *= 0.3; // 편의점은 찾지 않았으면 뒤로
    // 걸어갈 거리: 700m마다 점수가 약 1/e로 준다
    return { s, score, dist: d(s), rankScore: score * Math.exp(-d(s) / 700) };
  })
    .filter((x) => x.score > 0.02)
    .sort((a, b) => b.rankScore - a.rankScore || a.dist - b.dist)
    .slice(0, Math.max(0, n - matchedIds.length));
}
