// 밤테이블: 약속을 지킨 골목에 밤 테이블을 내주고, 손님과 주민이 함께 매기는 골목 야장 (예선 기획안 그대로)
// 손님 테이블 QR → 가게 확인 버튼 → 주민 입구 QR → 주간 골목 성적표 → 다음 주 테이블 배정
import { romanize } from './romanize.js';
import { homeGuide, cityNow } from './transit.js';
import { intent } from './intent.js';
import { VIBES } from './vibes.js';

const J = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*' } });
const now = () => new Date().toISOString();
const rid = (p) => p + crypto.randomUUID().replace(/-/g, '').slice(0, 12);
const kstDay = (d = new Date()) => new Date(d.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
// 이번 주 월요일 00시(한국 시간)를 UTC ISO로
export function weekStart(d = new Date()) {
  const k = new Date(d.getTime() + 9 * 3600e3);
  const dow = (k.getUTCDay() + 6) % 7;
  const mon = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - dow);
  return new Date(mon - 9 * 3600e3).toISOString();
}
const weekKey = (d = new Date()) => kstDay(new Date(weekStart(d)));

// 일곱 가지 약속: 손님과의 약속 4개, 이웃과의 약속 3개
export const PROMISES = [
  { k: 'card', side: 'guest', ko: '해외카드 결제' },
  { k: 'menu_en', side: 'guest', ko: '영어 메뉴' },
  { k: 'solo', side: 'guest', ko: '1인 주문' },
  { k: 'price', side: 'guest', ko: '가격 공개' },
  { k: 'quiet', side: 'neighbor', ko: '22시 이후 소음 줄이기' },
  { k: 'trash', side: 'neighbor', ko: '쓰레기 정리' },
  { k: 'close', side: 'neighbor', ko: '마감 시각 지키기' }
];
const PKEYS = PROMISES.map((p) => p.k);

// 점수 규칙 (발표·화면에 그대로 공개)
export const RULES = {
  weights: { guest: 40, neighbor: 35, promise: 25 },
  target_sittings: 40,   // 골목당 주 40회 이용 (기획안: 3곳 하루 30명, 목~일)
  gini_ok: 0.4,          // 가게별 이용 쏠림 지니 0.4 이하
  multi_ok: 0.2,         // 한 번 앉아 2곳 이상 이용 20% 이상
  quiet_ok: 0.7,         // (예전) 주민 조용해요 70% 이상. 12/19부터 점수에는 안 쓰고 moodOf 에만
  noise_report_pts: 2,   // 주민 소음 신고 1건마다 이웃 점수 -2 (35점 안에서). 신고가 없으면 감점 없음
  report_near_m: 30,     // 약속 가게에서 30m 안의 기기가 보낸 신고는 세지 않는다 (가게가 스스로 누르는 것을 막는다)
  noise_line: 50,        // S-DoT 22시 이후 50dB 주의선
  grade: { good: 80, keep: 60 },
  min_data: { sittings: 5, votes: 3, ratings: 3 },
  shop_share: 0.3,       // 골목 평가에서 가게 좋았어요의 몫. 가게 하나가 골목 점수를 좌우하지 않게 (시범 운영에서 조정)
  step: { tables: 2, minutes: 30 },
  bounds: { tables: [4, 24], close: ['22:00', '23:30'] },
  badge_pause_weeks: 3,
  // 실시간 도시데이터: 이번 주 19~23시 성수카페거리 기록 중 '약간 붐빔' 이상이 30% 넘으면, 넘친 손님을 받을 시범 골목에 테이블 +2
  // (미달 골목과 붐비는 곳 자신인 성수동카페거리는 제외)
  spill: { place: '성수카페거리', hours: [19, 22], ok: 0.3, min_records: 6, tables: 2, skip: ['A3110131'] }
};
const CROWDED = new Set(['Slightly crowded', 'Slightly Crowded', 'Crowded', '약간 붐빔', '붐빔']);
// 이번 주(월요일부터) 19~23시 성수카페거리 붐빔 비율
async function spillOf(env, since = weekStart()) {
  const R = RULES.spill;
  const rows = (await env.DB.prepare("SELECT at, congest FROM live WHERE place=? AND at LIKE '%T%' AND at>=?").bind(R.place, since).all()).results;
  const night = rows.filter((r) => { const h = new Date(Date.parse(r.at) + 9 * 3600e3).getUTCHours(); return h >= R.hours[0] && h <= R.hours[1]; });
  const crowded = night.filter((r) => CROWDED.has(r.congest)).length;
  return { place: R.place, records: night.length, crowded, rate: night.length >= R.min_records ? crowded / night.length : null };
}

// 본선 대회장 골목: KT&G 상상플래닛 성수(뚝섬로13길 38, 성수2가1동). 테이블 번호로 층을 나눈다
// 골목 영어 이름: 로마자 풀어쓰기 대신 실제로 쓰는 이름 (역 이름은 서울 지하철 공식 영문 역명)
export const ALLEY_EN = {
  DEMO: 'Sangsang Planet night tables',
  A3110131: 'Seongsu-dong Cafe Street', A3130070: 'Ttukseom Station Market',
  D3110902: 'Sadang Orak Moonlight Dining', D3120053: 'Konkuk Univ. Food Street', D3130274: 'Sadang 1-dong Food Alley',
  D3120186: 'Serosu-gil', D3130153: 'Changdong Station Shopping Street', D3120069: 'Sangbong Food Alley',
  P3111032: 'Bangi Station Exit 1', P3110415: 'Suraksan Station Exit 4', P3110187: 'Jegi-dong Station Exit 6', P3110632: 'Banghwa Station Exit 3',
  P3110578: 'Daeheung Station Exit 2', P3110731: 'Geumcheon-gu Office Station Exit 1', P3110299: 'Jeongneung Station Exit 1', P3110489: 'Bulgwang Station Exit 3',
  P3111062: 'Dunchon-dong Station Exit 3', P3110520: 'Sinchon Station (Gyeongui-Jungang Line)'
};
const GU_EN = { 성동구: 'Seongdong-gu', 관악구: 'Gwanak-gu', 광진구: 'Gwangjin-gu', 동작구: 'Dongjak-gu', 강남구: 'Gangnam-gu', 도봉구: 'Dobong-gu', 중랑구: 'Jungnang-gu', 성북구: 'Seongbuk-gu', 송파구: 'Songpa-gu', 강동구: 'Gangdong-gu', 강북구: 'Gangbuk-gu', 영등포구: 'Yeongdeungpo-gu', 서초구: 'Seocho-gu', 노원구: 'Nowon-gu', 동대문구: 'Dongdaemun-gu', 강서구: 'Gangseo-gu', 마포구: 'Mapo-gu', 금천구: 'Geumcheon-gu', 은평구: 'Eunpyeong-gu', 서대문구: 'Seodaemun-gu' };
const DONG_EN = { 성수1가2동: 'Seongsu 1-ga 2-dong', 성수2가1동: 'Seongsu 2-ga 1-dong', 성수2가3동: 'Seongsu 2-ga 3-dong', 남현동: 'Namhyeon-dong', 화양동: 'Hwayang-dong', 사당1동: 'Sadang 1-dong', 신사동: 'Sinsa-dong', 창4동: 'Chang 4-dong', 상봉2동: 'Sangbong 2-dong', 오금동: 'Ogeum-dong', 상계1동: 'Sanggye 1-dong', 용신동: 'Yongsin-dong', 방화1동: 'Banghwa 1-dong', 염리동: 'Yeomni-dong', 시흥1동: 'Siheung 1-dong', 정릉1동: 'Jeongneung 1-dong', 녹번동: 'Nokbeon-dong', 성내3동: 'Seongnae 3-dong', 신촌동: 'Sinchon-dong' };
export const alleyEn = (a) => ALLEY_EN[a.id] || romanize(a.name);
export const dongEn = (d) => String(d || '').split(' ').map((w) => GU_EN[w] || DONG_EN[w] || w).reverse().join(', ');

export const VENUE = {
  alley: 'DEMO',
  since: '2026-12-18T06:00:00.000Z',   // 12/18 15:00 본선 시작. 운영 토큰으로 다시 정할 수 있다 (/api/ops/venue-start)
  en: 'Sangsang Planet night tables',
  label: '본선 대회장 시연 기록',
  zones: [
    { from: 1, to: 20, ko: '3층 라운지', en: '3F Lounge', ja: '3階ラウンジ', 'zh-CN': '3楼休息区', 'zh-TW': '3樓休息區' },
    { from: 21, to: 40, ko: '1층 커넥트홀', en: '1F Connect Hall', ja: '1階コネクトホール', 'zh-CN': '1楼Connect Hall', 'zh-TW': '1樓Connect Hall' }
  ],
  entrance: '3층 개발장 입구'
};
export const zoneOf = (n) => VENUE.zones.find((z) => n >= z.from && n <= z.to) || null;
async function venueSince(env) {
  const r = await env.DB.prepare("SELECT v FROM kv WHERE k='venue_since'").first();
  return r?.v || VENUE.since;
}
// 집계 시작: 대회장 골목은 본선 시작 뒤부터만 센다 (그 전 팀 시험 기록은 빼고). 시작 전이면 이번 주 월요일부터
export function sinceFor(a, vs, d = new Date()) {
  const ws = weekStart(d);
  if (a.id !== VENUE.alley || d.getTime() < Date.parse(vs)) return ws;
  return Date.parse(vs) > Date.parse(ws) ? new Date(Date.parse(vs)).toISOString() : ws;
}

const hm = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + m; };
const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export const gini = (xs) => {
  const v = xs.slice().sort((a, b) => a - b), n = v.length, s = v.reduce((a, b) => a + b, 0);
  if (n < 2 || !s) return null;
  let cum = 0; v.forEach((x, i) => { cum += (i + 1) * x; });
  return (2 * cum) / (n * s) - (n + 1) / n;
};
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const avg = (xs) => { const v = xs.filter((x) => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

// 첫 주 테이블 수: 밤 외식 매출 비중이 낮은 골목에 먼저 (기획안 '데이터 기반 테이블 배정')
// 12/19 은수: 테이블이 너무 적다 → 예전(4~8개, 기록 없으면 6)의 2배. 서울시 발표에 야장별 테이블 수가 없어 근거 없는 가정이다
export const baseTables = (nightShare) => (nightShare == null ? 12 : 8 + Math.round(8 * (1 - Math.min(1, nightShare / 0.35))));

async function baseline(env) {
  const r = await env.DB.prepare("SELECT v FROM kv WHERE k='baseline'").first();
  return r ? JSON.parse(r.v) : { sdot: {}, foreign: {}, sources: [] };
}
async function alleyRows(env) {
  return (await env.DB.prepare("SELECT * FROM alleys WHERE role IN ('pilot','reference','demo') ORDER BY CASE role WHEN 'demo' THEN 0 WHEN 'pilot' THEN 1 ELSE 2 END, id").all()).results;
}
// 손님 지도: 성수(대회장, 시범) + 서울 달빛야장(서울시 선정) + 밤테이블 제안 골목
async function mapAlleyRows(env) {
  return (await env.DB.prepare("SELECT * FROM alleys WHERE role IN ('demo','pilot','dalbit','proposed') ORDER BY CASE role WHEN 'demo' THEN 0 WHEN 'pilot' THEN 1 WHEN 'dalbit' THEN 2 ELSE 3 END, id").all()).results;
}
async function members(env, alleyId) {
  return (await env.DB.prepare(`SELECT s.id, s.name, s.cat, s.lat, s.lng, s.floor, b.state badge FROM alley_shops a JOIN shops s ON s.id=a.shop_id JOIN badges b ON b.shop_id=s.id WHERE a.alley_id=? AND b.state IN ('on','paused')`).bind(alleyId).all()).results;
}
async function promisesOf(env, ids) {
  if (!ids.length) return {};
  const rows = (await env.DB.prepare(`SELECT shop_id, k, v FROM promises WHERE shop_id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results;
  const o = {}; for (const r of rows) (o[r.shop_id] ||= {})[r.k] = r.v; return o;
}

// ---------- 골목 평가와 캐릭터 ----------
// 표(0006, 0007)를 만들기 전에 코드가 먼저 배포돼도 점수와 지도는 평가 없이 그대로 돈다
const ifTable = async (run, none) => { try { return await run(); } catch (e) { if (/no such table/i.test(String(e?.message || e))) return none; throw e; } };
const ratingRows = (env, where, ...args) => ifTable(async () => (await env.DB.prepare(`SELECT * FROM alley_ratings WHERE ${where}`).bind(...args).all()).results, []);
// part: 손님 점수에 들어갈 0~1 값 (기준 수 전이면 null). view: 화면에 보일 캐릭터와 근거
export function ratingOf(rows) {
  const n = rows.length, need = Math.max(0, RULES.min_data.ratings - n);
  const share = (xs) => (xs.length ? xs.filter(Boolean).length / xs.length : null);
  const again = share(rows.map((r) => r.again)), shop = share(rows.flatMap((r) => Object.values(JSON.parse(r.shops))));
  const picked = rows.flatMap((r) => JSON.parse(r.vibes));
  const tags = Object.keys(VIBES).map((k) => ({ k, n: picked.filter((x) => x === k).length })).filter((t) => t.n).sort((a, b) => b.n - a.n);
  return {
    part: need ? null : shop == null ? again : (1 - RULES.shop_share) * again + RULES.shop_share * shop,
    // 두 번째 꼬리표는 두 명 이상 골랐을 때만 붙인다
    view: { n, need, again, foreign: share(rows.map((r) => r.lang !== 'ko')), tags, character: need ? [] : tags.slice(0, 2).filter((t, i) => !i || t.n > 1), ...typeOf(rows) }
  };
}
// 골목 유형(시안 5번): 세 축을 고른 평가만 센다. 축마다 앞쪽(시끌·단체·로컬) 비율, 50% 이상이면 앞쪽 글자.
// 축을 고른 평가가 기준 수(3)보다 적으면 유형은 없다
export const AXES = { s: ['loud', 'quiet'], c: ['group', 'solo'], g: ['local', 'tourist'] };
export function typeOf(rows) {
  const xs = rows.map((r) => { try { return r.axes ? JSON.parse(r.axes) : null; } catch { return null; } }).filter((x) => x && Object.keys(AXES).every((k) => AXES[k].includes(x[k])));
  const an = xs.length;
  if (!an) return { an, axes: null, type: null };
  const axes = Object.fromEntries(Object.keys(AXES).map((k) => [k, Math.round((xs.filter((x) => x[k] === AXES[k][0]).length / an) * 100) / 100]));
  const type = an < RULES.min_data.ratings ? null : Object.keys(AXES).map((k) => (axes[k] >= 0.5 ? AXES[k][0] : AXES[k][1])).join('-');
  return { an, axes, type };
}
// 북적이는 곳 / 조용한 곳: 손님 꼬리표와 주민 평가. 자료가 없거나 둘이 어긋나면 어느 쪽도 아니다
export function moodOf(view, quiet, noisy) {
  const tag = (k) => view.tags.find((t) => t.k === k)?.n || 0, votes = quiet + noisy;
  const guest = view.need ? 0 : Math.sign(tag('lively') - tag('cozy'));
  const q = votes >= RULES.min_data.votes ? quiet / votes : 0.5;
  const s = guest + (q >= RULES.quiet_ok ? -1 : q <= 1 - RULES.quiet_ok ? 1 : 0);
  return s > 0 ? 'lively' : s < 0 ? 'calm' : null;
}
const OURS = ['demo', 'pilot', 'reference'];   // 우리 테이블이 있는 골목만 캐릭터를 만든다 (달빛야장, 제안 골목은 손님 평가가 없다)
const LANGS = ['ko', 'en', 'ja', 'zh-CN', 'zh-TW'];
// 가게 확인을 한 번 이상 받은 손님만, 앉은 자리 하나에 한 번
async function rate(env, body) {
  const s = await env.DB.prepare('SELECT id, alley_id, lang FROM sittings WHERE id=?').bind(String(body.sitting || '')).first();
  if (!s) return J({ error: '테이블 QR을 먼저 찍어 주세요' }, 404);
  const seen = (await env.DB.prepare('SELECT DISTINCT shop_id FROM visits WHERE sitting_id=?').bind(s.id).all()).results.map((v) => v.shop_id);
  if (!seen.length) return J({ error: '가게 확인을 받은 손님만 골목을 평가할 수 있어요' }, 403);
  const vibes = body.vibes ?? [], shops = body.shops ?? {}, axes = body.axes ?? null;
  const ok = typeof body.again === 'boolean'
    && (axes === null || (typeof axes === 'object' && !Array.isArray(axes) && Object.keys(axes).length === 3 && Object.keys(AXES).every((k) => AXES[k].includes(axes[k]))))
    && Array.isArray(vibes) && vibes.length <= 3 && new Set(vibes).size === vibes.length && vibes.every((v) => typeof v === 'string' && Object.hasOwn(VIBES, v))
    && typeof shops === 'object' && !Array.isArray(shops) && Object.entries(shops).every(([k, v]) => seen.includes(k) && typeof v === 'boolean');
  if (!ok) return J({ error: 'bad rating' }, 400);
  const already = !!(await env.DB.prepare('SELECT 1 FROM alley_ratings WHERE sitting_id=?').bind(s.id).first());
  const row = [s.id, s.alley_id, body.again ? 1 : 0, JSON.stringify(vibes), JSON.stringify(shops), LANGS.includes(body.lang) ? body.lang : s.lang, now()];
  const ax = axes && JSON.stringify({ s: axes.s, c: axes.c, g: axes.g });
  // axes 열(0010)이 아직 없는 DB에서는 축 없이 저장한다 (평가와 점수는 그대로)
  try { await env.DB.prepare('INSERT OR IGNORE INTO alley_ratings (sitting_id, alley_id, again, vibes, shops, lang, at, axes) VALUES (?,?,?,?,?,?,?,?)').bind(...row, ax).run(); }
  catch (e) { if (!/no column|no such column|has no column/i.test(String(e?.message || e))) throw e; await env.DB.prepare('INSERT OR IGNORE INTO alley_ratings (sitting_id, alley_id, again, vibes, shops, lang, at) VALUES (?,?,?,?,?,?,?)').bind(...row).run(); }
  // 내 평가와 같은 유형을 고른 손님 비율 (시안 4번)
  let same = null;
  if (ax) { const all = (await ratingRows(env, 'alley_id=?', s.alley_id)).map((r) => r.axes).filter(Boolean); same = { n: all.length, p: all.length ? Math.round((all.filter((x) => x === ax).length / all.length) * 100) : 0 }; }
  return J({ ok: true, already, same });
}

// ---------- 성적표 ----------
// 이웃 점수: S-DoT 몫(없으면 만점) × 35 에서 소음 신고 1건마다 noise_report_pts 씩 뺀다. 0 밑으로는 안 내려간다
export function neighborScore(sdotPart, reports) {
  return Math.max(0, RULES.weights.neighbor * (sdotPart ?? 1) - Math.max(0, reports | 0) * RULES.noise_report_pts);
}
export async function scoreAlley(env, a, base, since = weekStart(), spill = null) {
  const mem = await members(env, a.id);
  const ids = mem.map((m) => m.id);
  const sit = (await env.DB.prepare('SELECT id, lang, table_no, at FROM sittings WHERE alley_id=? AND at>=?').bind(a.id, since).all()).results;
  const vis = (await env.DB.prepare('SELECT sitting_id, shop_id, at FROM visits WHERE alley_id=? AND at>=?').bind(a.id, since).all()).results;
  const votes = (await env.DB.prepare('SELECT v, COUNT(*) n FROM votes WHERE alley_id=? AND at>=? GROUP BY v').bind(a.id, since).all()).results;
  const reps = (await env.DB.prepare('SELECT shop_id, k, COUNT(*) n FROM reports WHERE alley_id=? AND at>=? GROUP BY shop_id, k').bind(a.id, since).all()).results;
  const prom = await promisesOf(env, ids);
  const rates = await ratingRows(env, 'alley_id=? AND at>=?', a.id, since);
  const rating = ratingOf(rates);

  // 손님
  const bySit = {}; for (const v of vis) (bySit[v.sitting_id] ||= []).push(v);
  const used = Object.values(bySit);
  const multi = used.length ? used.filter((vs) => new Set(vs.map((x) => x.shop_id)).size >= 2).length / used.length : null;
  const sitAt = Object.fromEntries(sit.map((s) => [s.id, s.at]));
  const stays = used.map((vs) => (Math.max(...vs.map((x) => Date.parse(x.at))) - Date.parse(sitAt[vs[0].sitting_id] || vs[0].at)) / 60000).filter((x) => x >= 0).sort((x, y) => x - y);
  const counts = ids.map((id) => vis.filter((v) => v.shop_id === id).length);
  const g = gini(counts);
  const foreign = sit.length ? sit.filter((s) => s.lang && s.lang !== 'ko').length / sit.length : null;
  const guestEnough = sit.length >= RULES.min_data.sittings;
  const guestParts = [clamp01(sit.length / RULES.target_sittings), g == null ? null : (g <= RULES.gini_ok ? 1 : clamp01(1 - (g - RULES.gini_ok) / 0.6)), multi == null ? null : clamp01(multi / RULES.multi_ok), rating.part];
  const guest = guestEnough ? RULES.weights.guest * avg(guestParts) : null;

  // 이웃 (12/19 은수 결정): 기본은 동 단위 S-DoT 22~01시 소음으로 자동. 주민은 '시끄러워요' 신고만, 1건마다 감점
  // '조용해요' 칭찬은 없앴다 (가게가 점수를 올리는 통로가 되므로). 예전 기록이 있어도 점수에는 넣지 않는다
  const q = votes.find((v) => v.v === 'quiet')?.n || 0, nz = votes.find((v) => v.v === 'noisy')?.n || 0;
  const quietRate = q + nz ? q / (q + nz) : null;
  const sd = base.sdot?.[a.dong] || null;
  const sdotPart = sd ? clamp01(1 - sd.over50 / 0.2) : null;
  const neighbor = neighborScore(sdotPart, nz);

  // 약속
  let ok = 0, total = 0;
  const shopMarks = rates.map((r) => JSON.parse(r.shops));
  const shopRows = mem.map((m) => {
    const p = prom[m.id] || {};
    const broken = reps.filter((r) => r.shop_id === m.id);
    const kept = PKEYS.filter((k) => p[k] === 'yes' && !broken.some((r) => r.k === k)).length;
    ok += kept; total += PKEYS.length;
    return { id: m.id, name: m.name, badge: m.badge, kept, of: PKEYS.length, reports: broken.reduce((s, r) => s + r.n, 0), visits: vis.filter((v) => v.shop_id === m.id).length, good: shopMarks.filter((x) => x[m.id] === true).length, bad: shopMarks.filter((x) => x[m.id] === false).length };
  });
  const compliance = total ? ok / total : null;
  const promise = compliance == null ? null : RULES.weights.promise * compliance;

  const score = guest == null || promise == null ? null : Math.round(guest + neighbor + promise);
  const grade = score == null ? 'hold' : score >= RULES.grade.good ? 'good' : score >= RULES.grade.keep ? 'keep' : 'low';
  const tables = a.tables ?? baseTables(a.night_share), close = a.close_at || '23:00';
  const step = grade === 'good' ? 1 : grade === 'low' ? -1 : 0;
  // 카페거리가 넘치면 시범 골목에 자리를 더 낸다 (기획안 '실시간 혼잡도로 테이블 배정')
  const spillUp = a.role === 'pilot' && !RULES.spill.skip.includes(a.id) && grade !== 'low' && spill?.rate != null && spill.rate >= RULES.spill.ok ? RULES.spill.tables : 0;
  const nextTables = Math.max(RULES.bounds.tables[0], Math.min(RULES.bounds.tables[1], tables + step * RULES.step.tables + spillUp));
  const nextClose = fmt(Math.max(hm(RULES.bounds.close[0]), Math.min(hm(RULES.bounds.close[1]), hm(close) + step * RULES.step.minutes)));
  const why = grade === 'hold'
    ? [sit.length < RULES.min_data.sittings ? `이용 ${sit.length}회로 판정 기준(${RULES.min_data.sittings}회) 전` : null, !mem.length ? '약속 가게 없음' : null].filter(Boolean)
    : [];
  // 시간대별 기록 (한국 시간, 최근 12시간): 밤사이 골목이 실제로 어떻게 쓰였는지
  const vts = (await env.DB.prepare('SELECT v, at FROM votes WHERE alley_id=? AND at>=?').bind(a.id, new Date(Date.now() - 12 * 3600e3).toISOString()).all()).results;
  const hourKey = (iso) => Math.floor((Date.parse(iso) + 9 * 3600e3) / 3600e3);
  const nowH = hourKey(new Date().toISOString());
  const timeline = Array.from({ length: 12 }, (_, i) => { const h = nowH - 11 + i; return { h: ((h % 24) + 24) % 24, sit: 0, visit: 0, quiet: 0, noisy: 0, k: h }; });
  const bucket = (iso) => timeline.find((t) => t.k === hourKey(iso));
  for (const s of sit) { const b = bucket(s.at); if (b) b.sit++; }
  for (const v of vis) { const b = bucket(v.at); if (b) b.visit++; }
  for (const v of vts) { const b = bucket(v.at); if (b && (v.v === 'quiet' || v.v === 'noisy')) b[v.v]++; }   // noisy_near 는 세지 않는다
  // 추세: 지금까지의 기록을 같은 식에 넣은 값. 판정 기준을 채우기 전에도 보여 주되, 실제 배정은 판정이 난 뒤에만 바뀐다
  const r1 = (x) => Math.round(x * 10) / 10;
  const gT = RULES.weights.guest * (avg(guestParts) ?? 0);
  const tScore = promise == null ? null : r1(gT + neighbor + promise);
  const tGrade = tScore == null ? 'hold' : tScore >= RULES.grade.good ? 'good' : tScore >= RULES.grade.keep ? 'keep' : 'low';
  const tStep = tGrade === 'good' ? 1 : tGrade === 'low' ? -1 : 0;
  const trend = {
    guest: r1(gT), neighbor: r1(neighbor), promise: promise == null ? null : r1(promise), score: tScore, grade: tGrade,
    provisional: grade === 'hold', need: Math.max(0, RULES.min_data.sittings - sit.length), no_members: !mem.length,
    tables: tScore == null ? tables : Math.max(RULES.bounds.tables[0], Math.min(RULES.bounds.tables[1], tables + tStep * RULES.step.tables + (tGrade !== 'low' ? spillUp : 0))),
    close_at: tScore == null ? close : fmt(Math.max(hm(RULES.bounds.close[0]), Math.min(hm(RULES.bounds.close[1]), hm(close) + tStep * RULES.step.minutes)))
  };
  return {
    trend, timeline: timeline.map(({ k, ...t }) => t),
    id: a.id, name: a.name, role: a.role, dong: a.dong, lat: a.lat, lng: a.lng,
    night_share: a.night_share, tables, open_at: a.open_at || '19:00', close_at: close,
    members: shopRows.length,
    rating: OURS.includes(a.role) ? { ...rating.view, mood: moodOf(rating.view, q, nz) } : null,
    guest: { sittings: sit.length, visits: vis.length, gini: g == null ? null : Math.round(g * 100) / 100, multi, stay_min: stays.length ? Math.round(stays[Math.floor(stays.length / 2)]) : null, foreign, score: guest == null ? null : Math.round(guest) },
    neighbor: { quiet: q, noisy: nz, quiet_rate: quietRate, sdot: sd, score: Math.round(neighbor) },
    promise: { compliance, reports: reps.reduce((s, r) => s + r.n, 0), score: promise == null ? null : Math.round(promise) },
    score, grade, why, since,
    next: { tables: nextTables, close_at: nextClose, change: step, spill: spillUp },
    shops: shopRows,
    venue: a.id === VENUE.alley ? {
      zones: VENUE.zones.map((z) => ({ ko: z.ko, sittings: sit.filter((s) => s.table_no >= z.from && s.table_no <= z.to).length })),
      langs: Object.entries(sit.reduce((o, s) => { o[s.lang || 'en'] = (o[s.lang || 'en'] || 0) + 1; return o; }, {})).sort((x, y) => y[1] - x[1])
    } : null
  };
}

// 들어온 길별 팀 수와 넘긴 가게. 세고 보여 주기만 하고 점수와 배정에는 넣지 않는다
async function waysOf(env, a, since, sittings) {
  const rows = await ifTable(async () => (await env.DB.prepare('SELECT v.via, v.shop_id, s.name FROM sit_via v JOIN sittings t ON t.id=v.sitting_id LEFT JOIN shops s ON s.id=v.shop_id WHERE t.alley_id=? AND t.at>=?').bind(a.id, since).all()).results, []);
  const n = (k) => rows.filter((r) => r.via === k).length, by = {};
  for (const r of rows) if (r.via === 'from') (by[r.shop_id] ||= { id: r.shop_id, name: r.name, n: 0 }).n++;
  return { direct: sittings - rows.length, from: n('from'), ask: n('ask'), tour: n('tour'), shops: Object.values(by).sort((x, y) => y.n - x.n) };
}

// ---------- 골목 데이터판 (2026-12-18) ----------
// 손님이 남긴 기록(테이블 QR, 가게 확인, 골목 평가, 주민 평가, 들어온 길)을 서울시 성적표와 같은 계산으로 모아 보여 준다
// 권한: 누구나 골목 합계만, 가입 가게(PIN)는 우리 가게 숫자까지, 다른 가게는 이름 없이 분포만. 담당자는 성적표에서 전부 본다
// 손님 테이블 메뉴의 추천 순서와, 사장님이 누른 잔여석이 그 순서를 얼마나 바꿨는지 (tableMenu와 같은 정렬)
// base: 잔여석이 없을 때의 순서(메뉴 있는 곳, 가까운 곳), rank: 지금 순서. 가게 이름은 손님 화면에 그대로 보이는 값이라 내려 준다 (이용 수는 붙이지 않는다)
async function rankOf(env, a) {
  const mem = (await members(env, a.id)).filter((m) => m.badge === 'on');
  const ids = mem.map((m) => m.id);
  const seats = await seatsOf(env, ids);
  const nMenu = ids.length ? Object.fromEntries((await env.DB.prepare(`SELECT shop_id, COUNT(*) n FROM menu_items WHERE shop_id IN (${ids.map(() => '?').join(',')}) GROUP BY shop_id`).bind(...ids).all()).results.map((r) => [r.shop_id, r.n])) : {};
  const rows = mem.map((m) => ({ id: m.id, name: m.name, seat: seatNow(seats[m.id]), menu: nMenu[m.id] || 0, walk_m: dist(m, a) }));
  const baseCmp = (x, y) => (y.menu > 0) - (x.menu > 0) || x.walk_m - y.walk_m;
  const base = [...rows].sort(baseCmp).map((r) => r.id);
  const now = [...rows].sort((x, y) => seatRank(x.seat) - seatRank(y.seat) || baseCmp(x, y));
  const seatCount = Object.fromEntries(['free', 'some', 'few', 'full', 'stale', 'none'].map((k) => [k, 0]));
  for (const r of rows) seatCount[r.seat || 'none']++;
  return { rank: now.map((r, i) => ({ id: r.id, name: r.name, seat: r.seat, menu: r.menu, walk_m: r.walk_m, rank: i + 1, base: base.indexOf(r.id) + 1 })), seat_count: seatCount };
}
// ---------- 공급자 관제판 (서울시 담당자와 가입 사장님이 같은 화면) ----------
// 오늘 밤 = 가장 가까운 지난 18:00 (KST). 지금 앉은 테이블 = 최근 90분 안에 QR이 찍힌 테이블 번호 수
export const TOWER = { night_from: 18, recent_min: 90, bin_min: 10 };
export function nightStart(d = new Date()) {
  const k = new Date(d.getTime() + 9 * 3600e3), day = new Date(Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate(), TOWER.night_from) - 9 * 3600e3);
  return day.getTime() > d.getTime() ? new Date(day.getTime() - 86400e3) : day;
}
// 자리 상태: 빈 테이블이 없으면 만석, 한두 개면 임박
async function towerView(env, d = new Date()) {
  const base = await baseline(env), vs = await venueSince(env), spill = await spillOf(env);
  const from = nightStart(d), recent = new Date(d.getTime() - TOWER.recent_min * 60e3);
  const rows = (await env.DB.prepare("SELECT * FROM alleys WHERE role IN ('demo','pilot') ORDER BY CASE role WHEN 'pilot' THEN 0 ELSE 1 END, id").all()).results;
  const nBins = Math.max(1, Math.ceil((d.getTime() - from.getTime()) / (TOWER.bin_min * 60e3)));
  const bins = Array.from({ length: nBins }, (_, i) => ({ t: new Date(from.getTime() + i * TOWER.bin_min * 60e3).toISOString(), n: {} }));
  const alleys = [];
  for (const a of rows) {
    const s = await scoreAlley(env, a, base, sinceFor(a, vs), spill);
    const sit = (await env.DB.prepare('SELECT id, table_no, at, (SELECT COUNT(*) FROM visits v WHERE v.sitting_id=sittings.id) seen FROM sittings WHERE alley_id=? AND at>=?').bind(a.id, from.toISOString()).all()).results;
    for (const x of sit) { const b = bins[Math.min(nBins - 1, Math.floor((Date.parse(x.at) - from.getTime()) / (TOWER.bin_min * 60e3)))]; if (b) b.n[a.id] = (b.n[a.id] || 0) + 1; }
    const busy = new Set(sit.filter((x) => Date.parse(x.at) >= recent.getTime() && x.table_no != null).map((x) => x.table_no)).size;
    const occupied = Math.min(busy, s.tables), free = Math.max(0, s.tables - busy);   // nowRows 값으로 아래에서 덮는다
    const hold = s.grade === 'hold', nx = hold ? s.trend : s.next;
    alleys.push({
      id: a.id, name: a.name, role: a.role, lat: a.lat, lng: a.lng, demo: a.role === 'demo',
      tables: s.tables, occupied, free, seat: null, recent: sit.filter((x) => Date.parse(x.at) >= recent.getTime()).length,
      tonight: sit.length, confirmed: sit.filter((x) => x.seen > 0).length,
      quiet: s.neighbor.quiet, noisy: s.neighbor.noisy,
      score: s.score ?? (s.trend.score == null ? null : Math.round(s.trend.score * 10) / 10), hold, parts: { guest: s.trend.guest, neighbor: s.trend.neighbor, promise: s.trend.promise },
      next_tables: nx.tables, close_at: s.close_at, next_close: nx.close_at,
      character: s.rating ? s.rating.character.map((t) => t.k) : [], rated: s.rating ? s.rating.n : 0
    });
  }
  // 손님 첫 화면과 같은 값(nowRows): 앉은 테이블, 잔여석, 자리 단계, 활기(QR 0.6 + 서울시 혼잡도 0.25 + S-DoT 0.15)
  const nw = await nowRows(env), byId = Object.fromEntries(nw.alleys.map((x) => [x.id, x]));
  for (const x of alleys) { const n = byId[x.id]; if (n) Object.assign(x, { occupied: n.seated, free: n.free, seat: n.seat, act: n.act, parts: { ...x.parts }, src: n.parts, owner: n.owner, char: n.char }); }
  // 활기 흐름: 18시부터 30분마다, 그 시각에 손님 화면이 냈을 활기 (같은 actOf)
  const lives = await ifTable(async () => (await env.DB.prepare("SELECT congest, at FROM live WHERE place=? AND at LIKE '%T%' AND at>=? ORDER BY at").bind('성수카페거리', new Date(from.getTime() - NOW.city_min * 60e3).toISOString()).all()).results, []);
  const marks = []; for (let t = from.getTime() + 30 * 60e3; t < d.getTime(); t += 30 * 60e3) marks.push(t); marks.push(d.getTime());
  for (const x of alleys) {
    const a = rows.find((r) => r.id === x.id), sd = base.sdot?.[a.dong];
    const sits = (await env.DB.prepare('SELECT COALESCE(table_no, id) k, at FROM sittings WHERE alley_id=? AND at>=?').bind(x.id, new Date(from.getTime() - NOW.seat_min * 60e3).toISOString()).all()).results;
    x.act_line = marks.map((t) => {
      const sat = new Set(sits.filter((r) => { const u = Date.parse(r.at); return u <= t && u >= t - NOW.seat_min * 60e3; }).map((r) => r.k)).size;
      const c = [...lives].reverse().find((r) => { const u = Date.parse(r.at); return u <= t && u >= t - NOW.city_min * 60e3; });
      return { t: new Date(t).toISOString(), act: actOf({ qr: x.tables ? Math.min(1, sat / x.tables) : 0, city: c && String(a.dong || '').includes('성수') ? NOW.congest[c.congest] ?? null : null, sdot: sd && sd.over50 != null ? Math.min(1, sd.over50 / 0.2) : null }) };
    });
  }
  // 손님 앱 골목 순서는 nowOrder 그대로. base 는 자리 상태를 빼고 활기만으로 본 순서
  const order = nw.alleys.map((x) => x.id).filter((id) => alleys.some((a) => a.id === id));
  const baseOrder = [...alleys].sort((x, y) => y.act - x.act || y.free - x.free).map((x) => x.id);
  const rank = order.map((id, i) => { const x = alleys.find((a) => a.id === id); return { id, rank: i + 1, base: baseOrder.indexOf(id) + 1, seat: x.seat, free: x.free }; });
  return { weights: NOW.w, city: nw.city, char_min: RULES.min_data.ratings, at: d.toISOString(), from: from.toISOString(), bin_min: TOWER.bin_min, recent_min: TOWER.recent_min, rules: { good: RULES.grade.good, keep: RULES.grade.keep, step: RULES.step.tables }, alleys, rank, bins };
}

async function alleyData(env, alleyId, shopId = null) {
  const a = await env.DB.prepare("SELECT * FROM alleys WHERE id=? AND role IN ('demo','pilot','reference')").bind(String(alleyId || '')).first();
  if (!a) return null;
  const since = sinceFor(a, await venueSince(env)), s = await scoreAlley(env, a, await baseline(env), since, await spillOf(env));
  const ways = await waysOf(env, a, since, s.guest.sittings);
  const langs = (await env.DB.prepare('SELECT COALESCE(lang, \'en\') lang, COUNT(*) n FROM sittings WHERE alley_id=? AND at>=? GROUP BY 1 ORDER BY 2 DESC').bind(a.id, since).all()).results;
  const weeks = (await env.DB.prepare('SELECT week, score, tables, close_at FROM weeks WHERE alley_id=? ORDER BY week DESC LIMIT 8').bind(a.id).all()).results.reverse();
  const visits = s.shops.map((x) => x.visits).sort((x, y) => y - x);
  const out = {
    at: now(), since, demo: a.role === 'demo',
    alley: { id: a.id, name: a.name, role: a.role, tables: s.tables, close_at: s.close_at, members: s.members },
    guest: { sittings: s.guest.sittings, visits: s.guest.visits, multi: s.guest.multi, stay_min: s.guest.stay_min, foreign: s.guest.foreign, langs },
    // 야장 캐릭터: 가게 확인을 받은 손님의 평가 꼬리표 분포와, 3건이 모이면 붙는 대표 꼬리표
    rating: s.rating ? { n: s.rating.n, need: s.rating.need, again: s.rating.again, tags: s.rating.tags, character: s.rating.character.map((t) => t.k) } : null,
    neighbor: { quiet: s.neighbor.quiet, noisy: s.neighbor.noisy, quiet_rate: s.neighbor.quiet_rate, sdot: s.neighbor.sdot ? { over50: s.neighbor.sdot.over50 } : null },
    ways: { direct: ways.direct, from: ways.from, ask: ways.ask, tour: ways.tour },
    timeline: s.timeline,
    score: { now: s.score, grade: s.grade, trend: s.trend.score, parts: { guest: s.trend.guest, neighbor: s.trend.neighbor, promise: s.trend.promise }, next: s.trend.provisional ? { tables: s.trend.tables, close_at: s.trend.close_at, provisional: true, need: s.trend.need } : { ...s.next, provisional: false } },
    weeks,
    shops: { n: visits.length, visits },   // 가게별 이용 수 분포 (이름 없음)
    ...(await rankOf(env, a))
  };
  if (shopId) {
    const me = s.shops.find((x) => x.id === shopId);
    const myVis = (await env.DB.prepare('SELECT v.at, t.lang FROM visits v JOIN sittings t ON t.id=v.sitting_id WHERE v.shop_id=? AND v.alley_id=? AND v.at>=?').bind(shopId, a.id, since).all()).results;
    const sent = await ifTable(async () => (await env.DB.prepare('SELECT COUNT(*) n FROM sit_via v JOIN sittings t ON t.id=v.sitting_id WHERE v.via=\'from\' AND v.shop_id=? AND t.at>=?').bind(shopId, since).first()).n, 0);
    const hourKey = (iso) => (Math.floor((Date.parse(iso) + 9 * 3600e3) / 3600e3) % 24 + 24) % 24;
    out.mine = me ? {
      visits: me.visits, rank: me.visits ? visits.indexOf(me.visits) + 1 : null, share: s.guest.visits ? me.visits / s.guest.visits : null,
      foreign: myVis.length ? myVis.filter((v) => v.lang && v.lang !== 'ko').length / myVis.length : null,
      good: me.good, bad: me.bad, kept: me.kept, of: me.of, reports: me.reports, sent,
      hours: s.timeline.map((t) => ({ h: t.h, visit: myVis.filter((v) => hourKey(v.at) === t.h).length }))
    } : { visits: 0, sent, not_member: true };
  }
  return out;
}

async function scorecard(env) {
  const base = await baseline(env);
  const alleys = await alleyRows(env);
  const vs = await venueSince(env);
  const out = [];
  const spill = await spillOf(env);
  for (const a of alleys) {
    const since = sinceFor(a, vs), s = await scoreAlley(env, a, base, since, spill);
    out.push({ ...s, ways: await waysOf(env, a, since, s.guest.sittings) });
  }
  const cmp = await env.DB.prepare("SELECT * FROM alleys WHERE role='compare'").all();
  const hist = (await env.DB.prepare('SELECT * FROM weeks ORDER BY week DESC LIMIT 60').all()).results;
  const vrow = hist.find((h) => h.alley_id === VENUE.alley && h.week === weekKey());
  const venue = { alley: VENUE.alley, since: vs, started: Date.now() >= Date.parse(vs), label: VENUE.label, zones: VENUE.zones, entrance: VENUE.entrance, closed: vrow ? { ...JSON.parse(vrow.detail || '{}'), tables: vrow.tables, close_at: vrow.close_at, score: vrow.score } : null };
  return J({ week: weekKey(), at: now(), rules: RULES, alleys: out, compare: cmp.results, history: hist, sources: base.sources, foreign: base.foreign, venue, spill });
}

// 주간 마감: 성적표를 저장하고 다음 주 테이블 수와 마감 시각을 적용, 3주 연속 미달 가게는 배지 정지
// 같은 골목을 6시간 안에 두 번 마감하면 테이블이 두 번 늘거나 줄어든다. 그래서 막고, force일 때만 다시 한다
async function closeWeek(env, body = {}) {
  const base = await baseline(env);
  const vs = await venueSince(env);
  const spill = await spillOf(env);
  const wk = weekKey();
  const res = [];
  for (const a of await alleyRows(env)) {
    const prev = await env.DB.prepare('SELECT detail FROM weeks WHERE alley_id=? AND week=?').bind(a.id, wk).first();
    const pd = prev ? JSON.parse(prev.detail || '{}') : null;
    if (pd?.closed_at && Date.now() - Date.parse(pd.closed_at) < 6 * 3600e3 && !body.force) { res.push({ id: a.id, skipped: true, closed_at: pd.closed_at }); continue; }
    const s = await scoreAlley(env, a, base, sinceFor(a, vs), spill);
    const detail = { grade: s.grade, why: s.why, closed_at: now(), since: s.since, prev_tables: s.tables, prev_close: s.close_at, spill: s.next.spill, sittings: s.guest.sittings, visits: s.guest.visits, quiet: s.neighbor.quiet, noisy: s.neighbor.noisy };
    await env.DB.prepare('INSERT OR REPLACE INTO weeks (alley_id, week, score, guest, neighbor, promise, tables, close_at, detail) VALUES (?,?,?,?,?,?,?,?,?)')
      .bind(a.id, wk, s.score, s.guest.score, s.neighbor.score, s.promise.score, s.next.tables, s.next.close_at, JSON.stringify(detail)).run();
    await env.DB.prepare('UPDATE alleys SET tables=?, close_at=? WHERE id=?').bind(s.next.tables, s.next.close_at, a.id).run();
    for (const sh of s.shops) {
      const miss = sh.kept < sh.of || sh.reports > 0;
      const b = await env.DB.prepare('SELECT miss_weeks FROM badges WHERE shop_id=?').bind(sh.id).first();
      const mw = miss ? (b?.miss_weeks || 0) + 1 : 0;
      await env.DB.prepare('UPDATE badges SET miss_weeks=?, state=? WHERE shop_id=?').bind(mw, mw >= RULES.badge_pause_weeks ? 'paused' : 'on', sh.id).run();
    }
    res.push({ id: a.id, grade: s.grade, score: s.score, tables: s.next.tables, close_at: s.next.close_at, prev_tables: s.tables, prev_close: s.close_at });
  }
  if (res.every((r) => r.skipped)) {
    const t = new Date(Date.parse(res[0]?.closed_at || now()) + 9 * 3600e3).toISOString().slice(11, 16);
    return J({ error: `이번 주는 ${t}에 이미 마감했어요. 두 번 마감하면 테이블이 두 번 바뀌어서 막아 뒀어요.`, alleys: res }, 409);
  }
  return J({ week: wk, alleys: res });
}

// 대회장 기록 시작: 이 시각부터 다시 센다. 팀 시험 기록과 시험 마감 결과를 비운다
async function venueStart(env, body = {}) {
  const at = body.since && !isNaN(Date.parse(body.since)) ? new Date(body.since).toISOString() : now();
  await env.DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('venue_since', ?)").bind(at).run();
  await env.DB.prepare("UPDATE alleys SET tables=NULL, close_at='23:00' WHERE id=?").bind(VENUE.alley).run();
  await env.DB.prepare('DELETE FROM weeks WHERE alley_id=?').bind(VENUE.alley).run();
  await env.DB.prepare("UPDATE badges SET miss_weeks=0, state='on' WHERE state IN ('on','paused') AND shop_id IN (SELECT shop_id FROM alley_shops WHERE alley_id=?)").bind(VENUE.alley).run();
  return J({ ok: true, since: at });
}

// 큰 화면용 최근 기록: 누가 했는지는 남기지 않고 무엇이 언제 있었는지만
async function feed(env, url) {
  const a = await env.DB.prepare('SELECT * FROM alleys WHERE id=?').bind(url.searchParams.get('alley') || VENUE.alley).first();
  if (!a) return J({ error: '골목을 찾지 못했어요' }, 404);
  const since = sinceFor(a, await venueSince(env));
  const n = Math.max(1, Math.min(30, +url.searchParams.get('n') || 12));
  const sits = (await env.DB.prepare('SELECT table_no, lang, at FROM sittings WHERE alley_id=? AND at>=? ORDER BY at DESC LIMIT ?').bind(a.id, since, n).all()).results;
  const vis = (await env.DB.prepare('SELECT s.name, t.table_no, v.at FROM visits v JOIN shops s ON s.id=v.shop_id JOIN sittings t ON t.id=v.sitting_id WHERE v.alley_id=? AND v.at>=? ORDER BY v.at DESC LIMIT ?').bind(a.id, since, n).all()).results;
  const vts = (await env.DB.prepare("SELECT v, at FROM votes WHERE alley_id=? AND at>=? AND v IN ('quiet','noisy') ORDER BY at DESC LIMIT ?").bind(a.id, since, n).all()).results;
  const out = [
    ...sits.map((x) => ({ k: 'sit', at: x.at, table: x.table_no, zone: a.id === VENUE.alley ? zoneOf(x.table_no)?.ko || null : null, lang: x.lang })),
    ...vis.map((x) => ({ k: 'visit', at: x.at, shop: x.name, table: x.table_no })),
    ...vts.map((x) => ({ k: x.v, at: x.at }))
  ].sort((x, y) => (x.at < y.at ? 1 : -1)).slice(0, n);
  return J({ alley: a.id, since, rows: out });
}

// ---------- 손님 ----------
const CAT_EN = { kbbq: 'Korean BBQ', pocha: 'Korean pub', chimaek: 'Chicken and beer', bar: 'Bar', beer: 'Beer pub', live: 'Live music', kmeal: 'Korean food', seafood: 'Seafood', japanese: 'Japanese', chinese: 'Chinese', western: 'Western', world: 'World food', snack: 'Street snacks', cafe: 'Cafe', conv: 'Convenience store' };
const dist = (a, b) => Math.round(Math.hypot((a.lat - b.lat) * 111000, (a.lng - b.lng) * 88200));

// 지도 응답은 한 서버 안에서 15초 동안 나눠 쓴다 (손님 폰 100대가 1분마다 물어도 DB는 언어별로 15초에 한 번).
// 바꾸는 요청(POST)이 오면 바로 비운다. 시각을 지정한 시연(at=)은 나눠 쓰지 않는다.
const mapMemo = new Map();
const MAP_TTL = 15000;
async function mapView(env, url) {
  const lang = url.searchParams.get('lang') || 'en';
  if (url.searchParams.has('at')) return mapViewFresh(env, url);
  const hit = mapMemo.get(lang);
  if (hit && Date.now() - hit.t < MAP_TTL) return new Response(hit.body, { headers: hit.headers });
  const r = await mapViewFresh(env, url);
  if (r.ok) { const body = await r.text(); const headers = Object.fromEntries(r.headers); headers['cache-control'] = 'private, max-age=10'; mapMemo.set(lang, { t: Date.now(), body, headers }); return new Response(body, { headers }); }
  return r;
}
async function mapViewFresh(env, url) {
  const base = await baseline(env);
  // 지금 이용 중: 최근 3시간 안에 테이블 QR을 찍은 자리 수 (자리 하나는 3시간 동안 같은 자리로 본다)
  const busy = Object.fromEntries((await env.DB.prepare('SELECT alley_id, COUNT(*) n FROM sittings WHERE at>=? GROUP BY alley_id').bind(new Date(Date.now() - 3 * 3600e3).toISOString()).all()).results.map((r) => [r.alley_id, r.n]));
  const vs = await venueSince(env);
  const alleys = [], promise = {};   // promise: 약속 가게 번호 → 골목 (지도의 불빛을 눌렀을 때 쓴다)
  for (const a of await mapAlleyRows(env)) {
    const mem = a.role === 'dalbit' || a.role === 'proposed' ? [] : await members(env, a.id);
    for (const m of mem) if (m.badge === 'on') promise[m.id] = a.id;
    let mood = null;
    if (OURS.includes(a.role)) {
      const since = sinceFor(a, vs);
      const v = (await env.DB.prepare('SELECT v FROM votes WHERE alley_id=? AND at>=?').bind(a.id, since).all()).results;
      const quiet = v.filter((x) => x.v === 'quiet').length;
      mood = moodOf(ratingOf(await ratingRows(env, 'alley_id=? AND at>=?', a.id, since)).view, quiet, v.filter((x) => x.v === 'noisy').length);
    }
    alleys.push({ id: a.id, name: a.name, name_en: alleyEn(a), role: a.role, dong: a.dong, dong_en: dongEn(a.dong), night: a.night_share == null ? null : Math.round(a.night_share * 1000) / 10, lat: a.lat, lng: a.lng, tables: a.tables ?? baseTables(a.night_share), open_at: a.open_at || '19:00', close_at: a.close_at || '23:00', shops: mem.filter((m) => m.badge === 'on').length, busy: busy[a.id] || 0, mood });
  }
  const at = url.searchParams.get('at');
  const d = at ? new Date(at) : new Date();
  return J({ alleys, promise, home: homeGuide(d, { lang: url.searchParams.get('lang') || 'en' }), live: await cityNow(env).catch(() => null), foreign: base.foreign });
}

async function tableMenu(env, url) {
  const a = await env.DB.prepare('SELECT * FROM alleys WHERE id=?').bind(url.searchParams.get('alley') || '').first();
  if (!a) return J({ error: '골목을 찾지 못했어요' }, 404);
  const mem = (await members(env, a.id)).filter((m) => m.badge === 'on');
  const ids = mem.map((m) => m.id);
  const prom = await promisesOf(env, ids);
  const items = ids.length ? (await env.DB.prepare(`SELECT * FROM menu_items WHERE shop_id IN (${ids.map(() => '?').join(',')}) ORDER BY price IS NULL, price`).bind(...ids).all()).results : [];
  const sid = url.searchParams.get('sitting');
  const visited = sid ? (await env.DB.prepare('SELECT shop_id, at FROM visits WHERE sitting_id=?').bind(sid).all()).results : [];
  const seats = await seatsOf(env, ids);
  const shops = mem.map((m) => ({
    seat: seatNow(seats[m.id]), seat_kind: seatView(seats[m.id]).kind,
    id: m.id, name: m.name, name_en: romanize(m.name), cat: m.cat || '', kind: CAT_EN[m.cat] || null, floor: m.floor, walk_m: dist(m, a), lat: m.lat, lng: m.lng,
    promises: PKEYS.filter((k) => prom[m.id]?.[k] === 'yes'),
    menu: items.filter((i) => i.shop_id === m.id).map((i) => ({ id: i.id, ko: i.name_ko, en: i.name_en || romanize(i.name_ko), price: i.price, solo: !!i.solo })),
    visited: visited.some((v) => v.shop_id === m.id)
  })).sort((x, y) => seatRank(x.seat) - seatRank(y.seat) || (y.menu.length > 0) - (x.menu.length > 0) || x.walk_m - y.walk_m);   // 잔여석 많은 순, 같으면 메뉴 있는 곳, 가까운 곳
  const others = (await env.DB.prepare(`SELECT COUNT(*) n FROM alley_shops a LEFT JOIN badges b ON b.shop_id=a.shop_id WHERE a.alley_id=? AND (b.state IS NULL OR b.state NOT IN ('on','paused'))`).bind(a.id).first()).n;
  return J({ alley: { id: a.id, name: a.name, name_en: alleyEn(a), role: a.role, lat: a.lat, lng: a.lng, tables: a.tables ?? baseTables(a.night_share), open_at: a.open_at || '19:00', close_at: a.close_at || '23:00' }, loop: await loopOf(env, a.id), rated: sid ? (await ratingRows(env, 'sitting_id=?', sid)).length > 0 : false, shops, not_yet: others, promises: PROMISES.filter((p) => p.side === 'guest').map((p) => p.k), venue: a.id === VENUE.alley ? { zones: VENUE.zones } : null });
}

// 공연 끝나고 지금 갈 곳 (손님 첫 화면). 빛나는 단위는 가게가 아니라 골목의 야장(테이블 모임)이다 (12/18 은수 결정)
// 활기(0~1) = 세 자료를 합친 값. 있는 것만으로 비중을 다시 나눈다
//   qr   0.6  최근 90분 테이블 QR로 앉은 테이블 수 / 배정 테이블 수 (우리 기록, 1순위)
//   city 0.25 서울시 실시간 도시데이터 '성수카페거리' 혼잡도 (성수 골목에만, 60분 안 기록. 서울시 값 자체가 30분쯤 늦게 나온다)
//   sdot 0.15 동 단위 S-DoT 22~01시 50dB 넘는 밤의 비율 (지난 기록, 밤에 사람이 모이는 동인지)
// 잔여석 = 배정 테이블 − 최근 90분 QR로 앉은 테이블(번호가 다른 것만). 사장님 좌석 버튼(오래되지 않은 값)이 있으면 그 다수결로 보정한다
export const NOW = { seat_min: 90, city_min: 60, w: { qr: 0.6, city: 0.25, sdot: 0.15 }, congest: { Comfortable: 0, Relaxed: 0, 여유: 0, Moderate: 0.33, Normal: 0.33, 보통: 0.33, 'Slightly crowded': 0.67, 'Slightly Crowded': 0.67, '약간 붐빔': 0.67, Crowded: 1, 붐빔: 1 } };
export function actOf(parts) {
  const ks = Object.keys(NOW.w).filter((k) => parts[k] != null);
  if (!ks.length) return 0;
  const W = ks.reduce((t, k) => t + NOW.w[k], 0);
  return Math.round((ks.reduce((t, k) => t + NOW.w[k] * Math.max(0, Math.min(1, parts[k])), 0) / W) * 100) / 100;
}
// 활기 100점 안에서 각 자료가 낸 몫 (시안 2번의 세 갈래 막대). 없는 자료는 null
export function contribOf(parts) {
  const ks = Object.keys(NOW.w).filter((k) => parts[k] != null), W = ks.reduce((t, k) => t + NOW.w[k], 0);
  return Object.fromEntries(Object.keys(NOW.w).map((k) => [k, ks.includes(k) ? Math.round((NOW.w[k] * Math.max(0, Math.min(1, parts[k])) / W) * 100) : null]));
}
export function seatLevel(free, tables, owner = []) {
  const fresh = owner.filter((x) => SEAT.states.includes(x));
  if (fresh.length) {   // 사장님 보정: 가장 많이 누른 상태, 같으면 더 붐비는 쪽
    const n = Object.fromEntries(SEAT.states.map((k) => [k, fresh.filter((x) => x === k).length]));
    return [...SEAT.states].reverse().reduce((best, k) => (n[k] > n[best] ? k : best), 'full');
  }
  if (!tables) return null;
  const r = free / tables;
  return free <= 0 ? 'full' : r >= 0.5 ? 'free' : r > 0.2 ? 'some' : 'few';
}
// 영업 시간이 끝났거나 아직 안 연 야장은 활기와 상관없이 맨 뒤, 그다음 만석
export function nowOrder(rows) {
  return [...rows].sort((x, y) => (x.open === false) - (y.open === false) || (x.seat === 'full') - (y.seat === 'full') || y.act - x.act || y.free - x.free || x.walk_m - y.walk_m);
}
// 야장이 지금 열려 있는가 (손님 화면 statusOf와 같은 계산: 서울 시각, 자정을 넘기는 마감)
export function openAt(open_at, close_at, t = Date.now()) {
  const m = (x) => { const [h, mi] = String(x).split(':').map(Number); return h * 60 + mi; };
  const k = new Date(t + 9 * 3600e3), n0 = k.getUTCHours() * 60 + k.getUTCMinutes();
  const o = m(open_at); let c = m(close_at); if (c <= o) c += 1440;
  const n = n0 < o && n0 + 1440 < c ? n0 + 1440 : n0;
  return n >= o && n < c;
}
// 손님 지도는 달빛야장·제안 골목까지 모두 빛으로 보인다. 관제판(nowRows 기본값)은 우리 야장 셋만.
// 12/19 은수: 활기 숫자, 막대, 세 자료 몫, 자리 칸은 모두 같은 실시간 자료(nowRows)에서 나온다. 예전 시연용 무작위 밝기(kv 'demo_glow')는 더 쓰지 않는다.
// 시연 숫자는 시연 시드(SEED- 앉음)가 실제 계산으로 채우고, 그 야장에는 demo 표시가 붙는다
async function nowList(env) {
  const r = await nowRows(env, ['demo', 'pilot', 'dalbit', 'proposed']);
  const promo = await promosNow(env);
  // 12/19 은수: 시연 동안 손님 화면에서는 모든 야장을 운영 중으로 본다 (영업 시간 밖이어도). 관제판(nowRows)은 실제 시간 그대로
  r.alleys = nowOrder(r.alleys.map((x) => ({ ...x, open: NOW_ALL_OPEN ? true : x.open, promo: promo[x.id] || null })));
  return J(r);
}
export const NOW_ALL_OPEN = true;
// 홍보 신청 (사장님 화면이 promos 표에 쓴다): 야장마다 지금 걸려 있는 가장 최근 것 1개. 표가 아직 없으면 빈 값
export async function promosNow(env, t = now()) {
  try {
    const rows = (await env.DB.prepare("SELECT p.alley_id, p.shop_id, s.name FROM promos p LEFT JOIN shops s ON s.id=p.shop_id WHERE p.state='on' AND p.start_at<=? AND p.end_at>? ORDER BY p.at DESC").bind(t, t).all()).results;
    const out = {};
    for (const r of rows) if (!out[r.alley_id]) out[r.alley_id] = { shop_id: r.shop_id, name: r.name || '' };
    return out;
  } catch { return {}; }
}
// 걷는 길 (12/19 은수: 네이버 지도로 넘기지 않고 이 화면 지도에): FOSSGIS의 공개 OSRM 도보 경로를 서버가 대신 묻는다.
// 손님 기기 주소(IP)는 경로 서버로 가지 않고, 좌표는 소수 넷째 자리(약 10m)로 줄여 보낸다. 실패하면 null (화면은 직선으로 그린다)
export const ROUTE = { base: 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/', max_m: 20000 };
export async function walkRoute(url, fetcher = fetch) {
  const n = (k) => Number(url.searchParams.get(k));
  const [a, b, c, d] = ['flng', 'flat', 'tlng', 'tlat'].map(n);
  const okLng = (x) => Number.isFinite(x) && x > 124 && x < 132, okLat = (x) => Number.isFinite(x) && x > 33 && x < 39;
  if (!okLng(a) || !okLat(b) || !okLng(c) || !okLat(d)) return J({ error: 'bad point' }, 400);
  if (dist({ lat: b, lng: a }, { lat: d, lng: c }) > ROUTE.max_m) return J({ error: 'too far' }, 400);
  const r4 = (x) => x.toFixed(4);
  try {
    const res = await fetcher(`${ROUTE.base}${r4(a)},${r4(b)};${r4(c)},${r4(d)}?overview=full&geometries=geojson`, { headers: { 'user-agent': 'bamtable-hackathon-demo' } });
    if (!res.ok) return J({ route: null });
    const o = await res.json(), rt = o?.routes?.[0];
    if (!rt?.geometry?.coordinates?.length) return J({ route: null });
    return J({ route: { coords: rt.geometry.coordinates, m: Math.round(rt.distance), s: Math.round(rt.duration) }, by: 'OSRM, FOSSGIS, OpenStreetMap' });
  } catch { return J({ route: null }); }
}
export function demoGlow(row) {
  let g = {}; try { g = JSON.parse(row?.v || '{}') || {}; } catch { g = {}; }
  return Object.fromEntries(Object.entries(g).filter(([, v]) => typeof v === 'number' && v >= 0 && v <= 1));
}
// 손님 첫 화면과 관제판이 같은 순서·활기·잔여석을 쓴다
export async function nowRows(env, roles = ['demo', 'pilot']) {
  const alleys = (await env.DB.prepare(`SELECT * FROM alleys WHERE role IN (${roles.map(() => '?').join(',')})`).bind(...roles).all()).results;
  const venue = alleys.find((a) => a.id === VENUE.alley) || alleys[0];
  const t = Date.now(), iso = (m) => new Date(t - m * 60000).toISOString();
  const base = await baseline(env);
  const city = await env.DB.prepare("SELECT congest, at FROM live WHERE place=? AND at LIKE '%T%' AND at>=? ORDER BY at DESC LIMIT 1").bind('성수카페거리', iso(NOW.city_min)).first().catch(() => null);
  const out = [], vs = await venueSince(env);
  for (const a of alleys) {
    const tables = a.tables ?? baseTables(a.night_share);
    // 야장 캐릭터: 손님 평가 꼬리표가 쌓이면 저절로 생긴다 (ratingOf와 같은 기준, 기준 수 전에는 빈 값)
    const cv = ratingOf(await ratingRows(env, 'alley_id=? AND at>=?', a.id, sinceFor(a, vs))).view;
    const sat = (await env.DB.prepare('SELECT COUNT(DISTINCT COALESCE(table_no, id)) n FROM sittings WHERE alley_id=? AND at>=?').bind(a.id, iso(NOW.seat_min)).first()).n;
    const seeded = (await env.DB.prepare("SELECT COUNT(*) n FROM sittings WHERE alley_id=? AND at>=? AND id LIKE 'SEED-%'").bind(a.id, iso(NOW.seat_min)).first()).n;   // 시연 시드가 낸 앉음이면 '시연 기록'
    const mem = (await members(env, a.id)).filter((m) => m.badge === 'on');
    const seats = await seatsOf(env, mem.map((m) => m.id));
    const owner = mem.map((m) => seatNow(seats[m.id])).filter((x) => x && x !== 'stale');
    const free = Math.max(0, tables - sat);
    const sd = base.sdot?.[a.dong];
    const parts = { qr: tables ? Math.min(1, sat / tables) : 0, city: city && String(a.dong || '').includes('성수') ? NOW.congest[city.congest] ?? null : null, sdot: sd && sd.over50 != null ? Math.min(1, sd.over50 / 0.2) : null };
    out.push({ id: a.id, tables, seated: Math.min(sat, tables), free, seat: seatLevel(free, tables, owner), owner: owner.length, act: actOf(parts), parts, contrib: contribOf(parts), shops: mem.length, names: mem.map((m) => m.name), open: openAt(a.open_at || '19:00', a.close_at || '23:00', t), close_at: a.close_at || '23:00', char: { tags: cv.character.map((t) => t.k), n: cv.n, need: cv.need, type: cv.type, axes: cv.axes, an: cv.an }, walk_m: venue ? dist(a, venue) : 0, demo: seeded > 0 });
  }
  return { alleys: nowOrder(out), city: city ? { place: '성수카페거리', congest: city.congest, at: city.at } : null, minutes: NOW.seat_min };
}

// 넘김 링크(/?from=가게 번호)로 온 손님에게 먼저 보여 줄, 그 가게에서 가장 가까운 테이블 골목
async function nearAlley(env, shopId) {
  const s = await fromShop(env, shopId);
  if (!s) return J({ error: 'bad shop' }, 404);
  const xs = (await env.DB.prepare("SELECT id, lat, lng FROM alleys WHERE role IN ('demo','pilot')").all()).results.sort((x, y) => dist(x, s) - dist(y, s));
  return J({ alley: xs[0]?.id || null });
}
const fromShop = (env, id) => (typeof id === 'string' && /^S\d{5}$/.test(id) ? env.DB.prepare('SELECT id, lat, lng FROM shops WHERE id=?').bind(id).first() : null);
// 들어온 길: 체험 > 넘김 > AI 안내 > 직접(null). 틀린 가게 번호는 조용히 버린다
async function viaOf(env, body, guest) {
  if (body.tour === true) return { via: 'tour', shop: null };
  const s = guest ? await fromShop(env, body.from) : null;   // 기기 번호가 없으면 같은 손님인지 알 수 없어 실적으로 세지 않는다
  if (s) {
    // 같은 손님이 같은 날 같은 가게의 넘김으로 또 앉으면 실적은 처음 1건뿐이고, 다시 온 것은 직접으로 센다
    const day = new Date(Date.parse(kstDay() + 'T00:00:00+09:00')).toISOString();
    const dup = await ifTable(() => env.DB.prepare("SELECT 1 FROM sit_via v JOIN sittings t ON t.id=v.sitting_id WHERE v.via='from' AND v.shop_id=? AND t.guest=? AND t.at>=?").bind(s.id, guest, day).first(), null);
    return dup ? null : { via: 'from', shop: s.id };
  }
  return body.ask === true ? { via: 'ask', shop: null } : null;
}

// 테이블 QR을 찍으면 앉은 기록이 생기고, 가게에 보여 줄 4자리 번호가 나온다
async function sit(env, body) {
  const a = await env.DB.prepare('SELECT id FROM alleys WHERE id=?').bind(body.alley || '').first();
  if (!a) return J({ error: '골목을 찾지 못했어요' }, 404);
  const guest = /^[0-9a-f]{16}$/.test(String(body.g || '')) ? body.g : null;
  // 같은 기기가 같은 골목에 3시간 안에 다시 찍으면 같은 자리로 본다
  if (guest) {
    const prev = await env.DB.prepare('SELECT * FROM sittings WHERE alley_id=? AND guest=? AND at>=? ORDER BY at DESC LIMIT 1').bind(a.id, guest, new Date(Date.now() - 3 * 3600e3).toISOString()).first();
    if (prev) return J({ sitting: prev.id, code: prev.code, table: prev.table_no, at: prev.at, again: true });
  }
  let code;
  for (let i = 0; i < 8; i++) {
    code = String(Math.floor(1000 + Math.random() * 9000));
    const dup = await env.DB.prepare('SELECT 1 FROM sittings WHERE code=? AND at>=?').bind(code, new Date(Date.now() - 3 * 3600e3).toISOString()).first();
    if (!dup) break;
  }
  const id = rid('T');
  const lang = String(body.lang || 'en').slice(0, 8), table = Math.max(1, Math.min(99, +body.table || 1));
  const v = await viaOf(env, body, guest);
  await env.DB.prepare('INSERT INTO sittings (id, alley_id, table_no, guest, code, lang, at) VALUES (?,?,?,?,?,?,?)').bind(id, a.id, table, guest, code, lang, now()).run();
  if (v) await ifTable(() => env.DB.prepare('INSERT INTO sit_via (sitting_id, via, shop_id) VALUES (?,?,?)').bind(id, v.via, v.shop).run(), null);
  return J({ sitting: id, code, table, at: now() });
}

async function report(env, body) {
  if (!PKEYS.slice(0, 4).includes(body.k)) return J({ error: 'bad promise' }, 400);
  const s = await env.DB.prepare('SELECT alley_id, guest FROM sittings WHERE id=?').bind(body.sitting || '').first();
  if (!s) return J({ error: '테이블 QR을 먼저 찍어 주세요' }, 400);
  const dup = await env.DB.prepare('SELECT 1 FROM reports WHERE guest=? AND shop_id=? AND k=? AND at>=?').bind(body.sitting, body.shop, body.k, new Date(Date.now() - 12 * 3600e3).toISOString()).first();
  if (!dup) await env.DB.prepare('INSERT INTO reports (id, alley_id, shop_id, k, guest, at) VALUES (?,?,?,?,?,?)').bind(rid('P'), s.alley_id, body.shop, body.k, body.sitting, now()).run();
  return J({ ok: true });
}

// ---------- 가게 ----------
// 가게 확인 버튼: 손님 화면의 4자리 번호를 넣으면 테이블 QR을 거쳐 온 손님으로 기록
async function confirm(env, shopId, body) {
  const al = await env.DB.prepare('SELECT alley_id FROM alley_shops WHERE shop_id=?').bind(shopId).all();
  const ids = al.results.map((r) => r.alley_id);
  if (!ids.length) return J({ error: '약속 골목에 등록된 가게가 아니에요' }, 400);
  const s = await env.DB.prepare(`SELECT * FROM sittings WHERE code=? AND alley_id IN (${ids.map(() => '?').join(',')}) AND at>=? ORDER BY at DESC LIMIT 1`).bind(String(body.code || ''), ...ids, new Date(Date.now() - 3 * 3600e3).toISOString()).first();
  if (!s) return J({ error: '이 번호의 테이블 손님이 없어요 (3시간 안에 찍은 번호만 됩니다)' }, 404);
  const dup = await env.DB.prepare('SELECT 1 FROM visits WHERE sitting_id=? AND shop_id=?').bind(s.id, shopId).first();
  if (!dup) await env.DB.prepare('INSERT INTO visits (id, sitting_id, shop_id, alley_id, at) VALUES (?,?,?,?,?)').bind(rid('V'), s.id, shopId, s.alley_id, now()).run();
  const n = (await env.DB.prepare('SELECT COUNT(DISTINCT shop_id) n FROM visits WHERE sitting_id=?').bind(s.id).first()).n;
  return J({ ok: true, again: !!dup, table: s.table_no, lang: s.lang, shops_this_sitting: n });
}

// 테이블 주문 (12/19 은수): QR로 앉은 손님이 약속 가게 메뉴를 골라 보낸다. 결제는 자리에서, 이름·연락처는 받지 않는다
export const ORDER = { max_lines: 20, max_qty: 20, per_sitting: 10, hours: 12 };
async function order(env, body) {
  const s = await env.DB.prepare('SELECT * FROM sittings WHERE id=? AND at>=?').bind(String(body.sitting || ''), new Date(Date.now() - ORDER.hours * 3600e3).toISOString()).first();
  if (!s) return J({ error: '테이블 QR을 다시 찍어 주세요' }, 404);
  const m = await env.DB.prepare('SELECT 1 FROM alley_shops x JOIN badges b ON b.shop_id=x.shop_id WHERE x.alley_id=? AND x.shop_id=? AND b.state=\'on\'').bind(s.alley_id, String(body.shop || '')).first();
  if (!m) return J({ error: '이 골목의 약속 가게가 아니에요' }, 400);
  const lines = Array.isArray(body.items) ? body.items : [];
  if (!lines.length || lines.length > ORDER.max_lines) return J({ error: '메뉴를 1개 이상 골라 주세요' }, 400);
  const menu = Object.fromEntries((await env.DB.prepare('SELECT id, name_ko, price FROM menu_items WHERE shop_id=?').bind(body.shop).all()).results.map((r) => [r.id, r]));
  const seen = new Set(), items = [];
  for (const l of lines) {
    const it = menu[String(l?.id || '')], n = l?.n;
    if (!it || seen.has(it.id) || !Number.isInteger(n) || n < 1 || n > ORDER.max_qty) return J({ error: '메뉴나 수량이 맞지 않아요' }, 400);
    seen.add(it.id); items.push({ id: it.id, ko: it.name_ko, n, price: it.price });
  }
  const sent = await ifTable(async () => (await env.DB.prepare('SELECT COUNT(*) n FROM orders WHERE sitting_id=?').bind(s.id).first()).n, null);
  if (sent == null) return J({ error: '주문 기능이 아직 준비되지 않았어요' }, 503);
  if (sent >= ORDER.per_sitting) return J({ error: '한 자리에서 보낼 수 있는 주문을 다 썼어요. 가게에 직접 말해 주세요' }, 429);
  const total = items.every((x) => x.price != null) ? items.reduce((a, x) => a + x.price * x.n, 0) : null;
  const id = rid('O');
  await env.DB.prepare('INSERT INTO orders (id, sitting_id, shop_id, alley_id, items, total, at) VALUES (?,?,?,?,?,?,?)').bind(id, s.id, body.shop, s.alley_id, JSON.stringify(items), total, now()).run();
  return J({ ok: true, order: id, code: s.code, table: s.table_no, items, total });
}
// 가게 화면: 전날 18시부터 받은 주문 (새것부터 30건)
const ordersOf = (env, shopId, since) => ifTable(async () => (await env.DB.prepare('SELECT o.id, o.items, o.total, o.at, s.code, s.table_no, s.lang FROM orders o JOIN sittings s ON s.id=o.sitting_id WHERE o.shop_id=? AND o.at>=? ORDER BY o.at DESC LIMIT 30').bind(shopId, since).all()).results.map((r) => ({ ...r, items: JSON.parse(r.items) })), []);

async function shopHome(env, shopId) {
  const s = await env.DB.prepare('SELECT id, name, cat, lat, lng FROM shops WHERE id=?').bind(shopId).first();
  const al = await env.DB.prepare('SELECT a.id, a.name, a.dong FROM alley_shops x JOIN alleys a ON a.id=x.alley_id WHERE x.shop_id=?').bind(shopId).first();
  const p = (await promisesOf(env, [shopId]))[shopId] || {};
  const b = await env.DB.prepare('SELECT * FROM badges WHERE shop_id=?').bind(shopId).first();
  const day = new Date(Date.now() - 18 * 3600e3);   // 전날 18시부터
  const v = (await env.DB.prepare('SELECT s.lang FROM visits v JOIN sittings s ON s.id=v.sitting_id WHERE v.shop_id=? AND v.at>=?').bind(shopId, day.toISOString()).all()).results;
  const reps = (await env.DB.prepare('SELECT k, COUNT(*) n FROM reports WHERE shop_id=? AND at>=? GROUP BY k').bind(shopId, weekStart()).all()).results;
  const items = (await env.DB.prepare('SELECT * FROM menu_items WHERE shop_id=? ORDER BY at').bind(shopId).all()).results;
  let neighbor = null;
  if (al) {
    const votes = (await env.DB.prepare("SELECT v, COUNT(*) n FROM votes WHERE alley_id=? AND day=? GROUP BY v").bind(al.id, kstDay()).all()).results;
    const base = await baseline(env);
    neighbor = { quiet: votes.find((x) => x.v === 'quiet')?.n || 0, noisy: votes.find((x) => x.v === 'noisy')?.n || 0, sdot: base.sdot?.[al.dong] || null, dong: al.dong };
  }
  return J({ promo: await promoOf(env, shopId), plans: PLANS, promoPrice: PROMO, shop: s, alley: al, promises: PROMISES.map((x) => ({ ...x, v: p[x.k] || null })), badge: b || null, today: { visits: v.length, foreign: v.filter((x) => x.lang && x.lang !== 'ko').length }, reports: reps, menu: items, neighbor, loop: al ? await loopOf(env, al.id) : null, seats: seatView((await seatsOf(env, [shopId]))[shopId]), orders: await ordersOf(env, shopId, day.toISOString()) });
}

// 홍보 신청 (12/19). 표 promos 는 손님 쓰레드의 migration 이 만든다 (손님 /api/now 가 state='on' 이고 기간 안인 것을 읽는다)
// 표가 아직 없으면 화면은 "준비 중"으로 두고 깨지지 않는다. 결제는 없다
async function promoOf(env, shopId) {
  try {
    const r = await env.DB.prepare("SELECT start_at, end_at FROM promos WHERE shop_id=? AND state='on' AND end_at>? ORDER BY at DESC LIMIT 1").bind(shopId, now()).first();
    return { ready: true, on: !!r, until: r?.end_at || null };
  } catch { return { ready: false, on: false, until: null }; }
}
async function promoEdit(env, shopId, body) {
  const al = await env.DB.prepare('SELECT alley_id FROM alley_shops WHERE shop_id=?').bind(shopId).first();
  if (!al) return J({ error: '참여 골목에 등록된 가게만 홍보할 수 있어요' }, 400);
  if (typeof body.on !== 'boolean') return J({ error: '홍보를 켤지 끌지 골라 주세요' }, 400);
  try {
    const t = now();
    await env.DB.prepare("UPDATE promos SET state='off' WHERE shop_id=? AND state='on'").bind(shopId).run();
    if (body.on) await env.DB.prepare("INSERT INTO promos (id, shop_id, alley_id, state, start_at, end_at, at) VALUES (?,?,?,'on',?,?,?)")
      .bind(rid('P'), shopId, al.alley_id, t, new Date(Date.now() + PROMO.days * 864e5).toISOString(), t).run();
  } catch { return J({ error: '홍보 기능을 준비하고 있어요' }, 503); }
  return J({ ok: true, promo: await promoOf(env, shopId) });
}

async function pledge(env, shopId, body) {
  const al = await env.DB.prepare('SELECT 1 FROM alley_shops WHERE shop_id=?').bind(shopId).first();
  if (!al) return J({ error: '약속 골목에 등록된 가게가 아니에요' }, 400);
  const stmts = [];
  for (const k of PKEYS) if (body[k] === 'yes' || body[k] === 'no') stmts.push(env.DB.prepare('INSERT OR REPLACE INTO promises (shop_id, k, v, at) VALUES (?,?,?,?)').bind(shopId, k, body[k], now()));
  if (stmts.length) await env.DB.batch(stmts);
  const p = (await promisesOf(env, [shopId]))[shopId] || {};
  const all = PKEYS.every((k) => p[k] === 'yes');
  const b = await env.DB.prepare('SELECT state FROM badges WHERE shop_id=?').bind(shopId).first();
  if (all && !b) await env.DB.prepare("INSERT INTO badges (shop_id, state, since, miss_weeks) VALUES (?, 'on', ?, 0)").bind(shopId, now()).run();
  if (!all && b && b.state === 'on') await env.DB.prepare("UPDATE badges SET state='left' WHERE shop_id=?").bind(shopId).run();
  if (all && b && b.state === 'left') await env.DB.prepare("UPDATE badges SET state='on' WHERE shop_id=?").bind(shopId).run();
  return J({ ok: true, member: all });
}

async function menuEdit(env, shopId, body) {
  if (body.remove) { await env.DB.prepare('DELETE FROM menu_items WHERE id=? AND shop_id=?').bind(body.remove, shopId).run(); return J({ ok: true }); }
  const ko = String(body.ko || '').trim().slice(0, 40), en = String(body.en || '').trim().slice(0, 60);
  const price = body.price === '' || body.price == null ? null : Math.round(+String(body.price).replace(/[^\d]/g, ''));
  if (!ko) return J({ error: '메뉴 이름을 넣어 주세요' }, 400);
  const id = rid('M');
  await env.DB.prepare('INSERT INTO menu_items (id, shop_id, name_ko, name_en, price, solo, at) VALUES (?,?,?,?,?,?,?)').bind(id, shopId, ko, en || null, Number.isFinite(price) ? price : null, body.solo ? 1 : 0, now()).run();
  return J({ ok: true, id });
}

// ---------- 좌석 상태와 설비 (2026-12-18) ----------
// 사장님이 원터치로 바꾸는 좌석 상태 4단계. 오래된 값은 "변동 확인 필요"(stale)로 바꿔 보여 준다 (유령 만석 방지)
// 만석은 60분, 나머지는 3시간이 지나면 stale. 설비는 개방형(open), 반차폐(semi: 파라솔·방풍막), 전천후(all: 지붕·커튼·난방)
export const SEAT = { states: ['free', 'some', 'few', 'full'], kinds: ['open', 'semi', 'all'], stale_min: { full: 60, other: 180 } };
export function seatNow(row, d = new Date()) {
  if (!row || !SEAT.states.includes(row.state)) return null;
  const age = (d.getTime() - Date.parse(row.state_at)) / 60000;
  if (Number.isNaN(age)) return 'stale';
  return age > (row.state === 'full' ? SEAT.stale_min.full : SEAT.stale_min.other) ? 'stale' : row.state;
}
// 표가 아직 없는 배포본에서도 가게 화면과 테이블 메뉴가 깨지지 않게 실패하면 빈 값
async function seatsOf(env, ids) {
  if (!ids.length) return {};
  try { return Object.fromEntries((await env.DB.prepare(`SELECT * FROM shop_seats WHERE shop_id IN (${ids.map(() => '?').join(',')})`).bind(...ids).all()).results.map((r) => [r.shop_id, r])); } catch { return {}; }
}
// 손님에게 가게를 보여 줄 순서: 자리 여유 → 보통 → 임박 → 모름·변동 확인 필요 → 만석
export const seatRank = (st) => ({ free: 0, some: 1, few: 2, full: 4 })[st] ?? 3;
const seatView = (r) => ({ state: seatNow(r), set: r?.state || null, at: r?.state_at || null, kind: SEAT.kinds.includes(r?.kind) ? r.kind : null });
async function seatsEdit(env, shopId, body) {
  const st = SEAT.states.includes(body.state) ? body.state : null, kind = SEAT.kinds.includes(body.kind) ? body.kind : null;
  if (!st && !kind) return J({ error: '좌석 상태나 설비를 골라 주세요' }, 400);
  const t = now();
  await env.DB.prepare('INSERT INTO shop_seats (shop_id, state, state_at, kind, kind_at) VALUES (?,?,?,?,?) ON CONFLICT(shop_id) DO UPDATE SET state=COALESCE(excluded.state, state), state_at=CASE WHEN excluded.state IS NULL THEN state_at ELSE excluded.state_at END, kind=COALESCE(excluded.kind, kind), kind_at=CASE WHEN excluded.kind IS NULL THEN kind_at ELSE excluded.kind_at END')
    .bind(shopId, st, st ? t : null, kind, kind ? t : null).run();
  return J({ ok: true, seats: seatView((await seatsOf(env, [shopId]))[shopId]) });
}

// ---------- 가게 참여 신청 (공급자 플랫폼, 2026-12-18) ----------
// 참여는 요금제 가입 (12/19 은수). 결제는 만들지 않고 요금 표시와 신청만 받는다. 단가는 아래 PLANS, PROMO 한 곳에서 바꾼다
// 승인 전 신청은 손님 화면, 지도, 추천 어디에도 나오지 않는다 (join_requests 표에만 있다)
// 누구나 남의 가게 이름으로 신청할 수 있어서, 승인과 현장 확인은 이름에 "(예시)"가 붙은 가게만 끝까지 간다. 실제 가게는 "본인 확인 뒤 처리"(held)로 멈춘다
// 연락처, 사업자번호 같은 개인정보 칸은 없다. 신청할 수 있는 골목은 테이블을 내는 대회장 골목과 시범 골목뿐이다
export const HELPS = {
  wait: { ko: '대기 서비스', sub: '줄 선 손님에게 차례를 알리고, 기다리기 싫은 손님은 옆 골목 테이블로 안내해요' },
  setup: { ko: '야장 차리기 도움', sub: '테이블, 조명, 신고 서류를 함께 준비해요' },
  group: { ko: '단체 야장 도움', sub: '회식, 동호회 손님의 자리를 골목 테이블에 묶어 잡아요' }
};
// 요금 (12/19 05시 은수 확정, 출처: 밤테이블 수익 구조 요약). 결제는 없다. 숫자는 여기 한 곳에서만 바꾼다
// 기본: 월 0원, 앱을 거친 예약·주문·대기 매출의 3.5% (광고를 거친 주문에는 수수료를 겹쳐 매기지 않는다)
// 가입해야 손님이 야장 불빛을 눌렀을 때 그 범위 안 가게로 나온다 (이것이 유료 기능)
export const PLANS = {
  basic: { ko: '기본', price: 0, fee: 0.035, label: '월 0원 + 앱 매출 3.5%', has: ['야장 불빛을 누르면 우리 가게가 나와요', '앱으로 들어온 예약, 주문, 대기 매출에만 3.5%', '손님 번호 확인과 다음 주 테이블 배정'] },
  plus: { ko: '플러스', price: 50000, fee: 0.035, label: '월 5만 원 + 앱 매출 3.5%', has: ['기본 전부', '매출과 고객 보고서 (이용 팀, 외국어 손님, 넘긴 손님)'] }
};
// 홍보: 클릭당 150원 고정가, 경매 없음, 가게마다 월 상한, 같은 기기 반복 클릭은 세지 않는다
export const PROMO = { ko: '홍보', price: 150, label: '클릭당 150원', days: 7, sub: '손님 앱 목록과 지도에 우리 가게를 "홍보"로 띄워요', rule: '값은 고정이에요. 가게마다 한 달 상한을 두고, 같은 기기에서 다시 누른 건 세지 않을 예정이에요.' };
const JOIN_ID = /^J[0-9a-f]{12}$/;
const JOIN_MAX_PENDING = 300;
// 예시 가게: 번호가 S99로 시작하는 가상 가게(이름에는 표시하지 않는다) 또는 이름에 '(예시)'
const isExample = (id, name) => /^S99\d{3}$/.test(String(id || '')) || String(name || '').includes('(예시)');
const cut = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n);
// 승인된 신청을 낸 기기는 PIN 없이 그 가게 화면을 연다 (12/19 은수). 신청 번호는 목록에 보이므로, 신청한 기기에만 주는 열쇠를 함께 본다
async function joinKey(env, id) {
  if (!env.OPS_TOKEN) return null;
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`join:${id}:${env.OPS_TOKEN}`));
  return [...new Uint8Array(h)].slice(0, 16).map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function joinAuth(env, shopId, head) {
  const [id, key] = String(head || '').split('.');
  if (!JOIN_ID.test(id) || !key || key !== await joinKey(env, id)) return false;
  return !!(await env.DB.prepare("SELECT 1 FROM join_requests WHERE id=? AND shop_id=? AND status IN ('approved','checked')").bind(id, shopId).first());
}
async function joinInfo(env) {
  const rows = (await env.DB.prepare("SELECT id, role FROM alleys WHERE role IN ('demo','pilot') ORDER BY CASE role WHEN 'pilot' THEN 0 ELSE 1 END, id").all()).results;
  const alleys = [];
  for (const r of rows) { const l = await loopOf(env, r.id); if (l) alleys.push({ id: r.id, role: r.role, name: l.name, tables: l.tables, close_at: l.close_at, sittings: l.sittings, quiet: l.quiet, noisy: l.noisy, members: l.members }); }
  return J({ alleys, promises: PROMISES, helps: HELPS, plans: PLANS, tables: JOIN_TABLES, close: JOIN_CLOSE, agree: JOIN_AGREE });
}
async function joinShops(env, q) {
  q = cut(q, 20);
  if (!q) return J({ rows: [] });
  const like = '%' + q.replace(/[\\%_]/g, (c) => '\\' + c) + '%';
  const rows = (await env.DB.prepare("SELECT id, name, zone, floor FROM shops WHERE name LIKE ? ESCAPE '\\' AND exists_state != 'closed' ORDER BY CASE WHEN id LIKE 'S99%' OR name LIKE '%(예시)%' THEN 0 ELSE 1 END, length(name), name LIMIT 8").bind(like).all()).results;
  return J({ rows });
}
export const JOIN_TABLES = [1, 10], JOIN_CLOSE = ['21:00', '21:30', '22:00', '22:30', '23:00', '23:30', '00:00', '00:30', '01:00'], JOIN_AGREE = ['confirm', 'seats', 'score'];
async function joinApply(env, body) {
  const shopId = String(body.shop || '');
  if (!/^S\d{5}$/.test(shopId)) return J({ error: '가게를 골라 주세요' }, 400);
  const shop = await env.DB.prepare('SELECT id, name FROM shops WHERE id=?').bind(shopId).first();
  if (!shop) return J({ error: '가게를 찾지 못했어요' }, 404);
  const alley = await env.DB.prepare("SELECT id FROM alleys WHERE id=? AND role IN ('demo','pilot')").bind(String(body.alley || '')).first();
  if (!alley) return J({ error: '원하는 골목을 골라 주세요' }, 400);
  const pr = body.promises && typeof body.promises === 'object' ? body.promises : {};
  const promises = Object.fromEntries(PKEYS.map((k) => [k, pr[k] === 'yes' ? 'yes' : 'no']));
  // 짧은 신청 (12/19 시안): 내놓을 테이블, 야장 마감, 참여하면 하는 일 세 가지 동의. 메뉴와 약속은 승인 뒤 가게 화면에서
  const short = body.tables != null;
  if (short) {
    const tables = Number(body.tables), close = String(body.close || ''), agree = new Set(Array.isArray(body.agree) ? body.agree : []);
    if (!Number.isInteger(tables) || tables < JOIN_TABLES[0] || tables > JOIN_TABLES[1]) return J({ error: `내놓을 테이블은 ${JOIN_TABLES[0]}~${JOIN_TABLES[1]}개예요` }, 400);
    if (!JOIN_CLOSE.includes(close)) return J({ error: '야장 마감 시각을 골라 주세요' }, 400);
    if (!JOIN_AGREE.every((k) => agree.has(k))) return J({ error: '참여하면 하는 일 세 가지에 모두 동의해 주세요' }, 400);
    const plan = body.plan == null ? 'basic' : String(body.plan);
    if (!PLANS[plan]) return J({ error: '요금제를 골라 주세요' }, 400);
    body = { ...body, hours: `테이블 ${tables}개, 마감 ${close}, 요금제 ${PLANS[plan].ko}`, menu: [] };
  }
  const menu = (Array.isArray(body.menu) ? body.menu : []).slice(0, 3).map((m) => {
    const ko = cut(m && m.ko, 30);
    const raw = m && m.price != null && m.price !== '' ? Math.round(+String(m.price).replace(/[^\d]/g, '')) : null;
    return { ko, price: Number.isFinite(raw) && raw > 0 && raw <= 1000000 ? raw : null };
  }).filter((m) => m.ko);
  if (!menu.length && !short) return J({ error: '대표 메뉴를 하나 이상 넣어 주세요' }, 400);
  const hours = cut(body.hours, 40);
  if (!hours) return J({ error: '운영 시간을 넣어 주세요' }, 400);
  const line = cut(body.line, 60) || null;
  const wants = [...new Set(Array.isArray(body.wants) ? body.wants : [])].filter((w) => typeof w === 'string' && HELPS[w]);
  const vals = [alley.id, JSON.stringify(promises), JSON.stringify(menu), hours, line, JSON.stringify(wants), now()];
  // 같은 가게에 대기 중인 신청이 있으면 새로 쌓지 않고 덮어쓴다
  const old = await env.DB.prepare("SELECT id FROM join_requests WHERE shop_id=? AND status='pending'").bind(shopId).first();
  if (old) {
    await env.DB.prepare('UPDATE join_requests SET alley_id=?, promises=?, menu=?, hours=?, line=?, wants=?, at=? WHERE id=?').bind(...vals, old.id).run();
    return J({ id: old.id, key: await joinKey(env, old.id), status: 'pending', example: isExample(shop.id, shop.name), again: true });
  }
  const n = await env.DB.prepare("SELECT COUNT(*) n FROM join_requests WHERE status='pending'").first();
  if (n.n >= JOIN_MAX_PENDING) return J({ error: '검토를 기다리는 신청이 많이 밀려 있어요. 잠시 뒤에 다시 내 주세요' }, 429);
  const id = rid('J');
  await env.DB.prepare('INSERT INTO join_requests (id, shop_id, alley_id, promises, menu, hours, line, wants, at, status) VALUES (?,?,?,?,?,?,?,?,?,?)').bind(id, shopId, ...vals, 'pending').run();
  return J({ id, key: await joinKey(env, id), status: 'pending', example: isExample(shop.id, shop.name) });
}
async function joinStatus(env, id) {
  if (!JOIN_ID.test(String(id || ''))) return J({ error: '신청을 찾지 못했어요' }, 404);
  const r = await env.DB.prepare('SELECT j.id, j.shop_id, j.status, j.at, j.decided_at, s.name, a.name alley FROM join_requests j JOIN shops s ON s.id=j.shop_id LEFT JOIN alleys a ON a.id=j.alley_id WHERE j.id=?').bind(id).first();
  return r ? J({ ...r, example: isExample(r.shop_id, r.name) }) : J({ error: '신청을 찾지 못했어요' }, 404);
}
// 성적표용 목록. 실제 가게 신청은 본인 확인 전이라 이름과 약속 수, 유료 도움 관심만 보이고 적어 낸 글은 내려 주지 않는다
async function joinList(env) {
  const rows = (await env.DB.prepare("SELECT j.*, s.name, a.name alley FROM join_requests j JOIN shops s ON s.id=j.shop_id LEFT JOIN alleys a ON a.id=j.alley_id ORDER BY CASE j.status WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 ELSE 2 END, j.at DESC LIMIT 30").all()).results;
  const all = (await env.DB.prepare('SELECT status, wants FROM join_requests').all()).results;
  const count = { pending: 0, approved: 0, held: 0, checked: 0, rejected: 0 }, wants = Object.fromEntries(Object.keys(HELPS).map((k) => [k, 0]));
  for (const r of all) { count[r.status] = (count[r.status] || 0) + 1; for (const w of JSON.parse(r.wants || '[]')) if (w in wants) wants[w]++; }
  return J({ count, wants, helps: HELPS, rows: rows.map((r) => {
    const ex = isExample(r.shop_id, r.name), p = JSON.parse(r.promises || '{}');
    const base = { id: r.id, shop: r.shop_id, name: r.name, alley: r.alley, status: r.status, at: r.at, decided_at: r.decided_at, example: ex, kept: PKEYS.filter((k) => p[k] === 'yes').length, wants: JSON.parse(r.wants || '[]') };
    return ex ? { ...base, menu: JSON.parse(r.menu || '[]'), hours: r.hours, line: r.line } : base;
  }) });
}
// 담당자 결정: 승인(approve), 반려(reject), 현장 확인(checked). 현장 확인 뒤에만 약속이 적용되고 배지가 켜진다
async function joinDecide(env, body) {
  const r = JOIN_ID.test(String(body.id || '')) ? await env.DB.prepare('SELECT j.*, s.name FROM join_requests j JOIN shops s ON s.id=j.shop_id WHERE j.id=?').bind(body.id).first() : null;
  if (!r) return J({ error: '신청을 찾지 못했어요' }, 404);
  const ex = isExample(r.shop_id, r.name);
  let to = null;
  if (body.act === 'approve' && r.status === 'pending') to = ex ? 'approved' : 'held';
  if (body.act === 'reject' && ['pending', 'approved', 'held'].includes(r.status)) to = 'rejected';
  if (body.act === 'checked' && r.status === 'approved' && ex) to = 'checked';
  if (!to) return J({ error: '지금 상태에서는 할 수 없어요' }, 409);
  await env.DB.prepare('UPDATE join_requests SET status=?, decided_at=? WHERE id=?').bind(to, now(), r.id).run();
  let member = null;
  // 관리 화면이 바로 쓸 수 있게, 어느 야장에도 없던 예시 가게는 신청한 야장에 넣는다 (배지는 현장 확인 뒤)
  if (to === 'approved' && r.alley_id) await env.DB.prepare('INSERT INTO alley_shops (alley_id, shop_id) SELECT ?1, ?2 WHERE NOT EXISTS (SELECT 1 FROM alley_shops WHERE shop_id=?2)').bind(r.alley_id, r.shop_id).run();
  if (to === 'checked') {
    const inAlley = await env.DB.prepare('SELECT 1 FROM alley_shops WHERE shop_id=?').bind(r.shop_id).first();
    if (inAlley) member = (await (await pledge(env, r.shop_id, JSON.parse(r.promises || '{}'))).json()).member;
  }
  return J({ ok: true, status: to, member });
}

// 한 골목의 '기록 → 점수 → 다음 주 배정' (가게, 주민, 손님 화면이 함께 쓴다)
async function loopOf(env, alleyId) {
  const a = await env.DB.prepare('SELECT * FROM alleys WHERE id=?').bind(alleyId).first();
  if (!a) return null;
  const s = await scoreAlley(env, a, await baseline(env), sinceFor(a, await venueSince(env)), await spillOf(env));
  return { name: s.name, tables: s.tables, close_at: s.close_at, sittings: s.guest.sittings, visits: s.guest.visits, quiet: s.neighbor.quiet, noisy: s.neighbor.noisy, members: s.members, trend: s.trend, rating: s.rating,
    rules: { good: RULES.grade.good, keep: RULES.grade.keep, tables: RULES.step.tables, minutes: RULES.step.minutes, quiet_ok: RULES.quiet_ok, w: RULES.weights } };
}

// ---------- 주민 ----------
async function vote(env, body) {
  // 12/19: 주민은 '시끄러워요' 신고만. '조용해요'는 받지 않는다
  if (!['noisy', 'undo'].includes(body.v)) return J({ error: '주민은 소음 신고만 할 수 있어요' }, 400);
  const a = await env.DB.prepare('SELECT id, name, dong FROM alleys WHERE id=?').bind(body.alley || '').first();
  if (!a) return J({ error: '골목을 찾지 못했어요' }, 404);
  const voter = /^[0-9a-f]{16}$/.test(String(body.g || '')) ? body.g : null;
  if (!voter) return J({ error: 'bad device' }, 400);
  const day = kstDay();
  const prev = await env.DB.prepare('SELECT v FROM votes WHERE alley_id=? AND voter=? AND day=?').bind(a.id, voter, day).first();
  // 잘못 눌렀을 때: 오늘 내 신고만 지운다
  if (body.v === 'undo') { if (prev) await env.DB.prepare('DELETE FROM votes WHERE alley_id=? AND voter=? AND day=?').bind(a.id, voter, day).run(); return residentView(env, a, voter, false); }
  // 위치를 보냈고 약속 가게에서 report_near_m 안이면 'noisy_near' 로 남기고 점수에는 넣지 않는다
  let v = 'noisy';
  const lat = +body.lat, lng = +body.lng;
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    const mem = await members(env, a.id);
    if (mem.some((m) => m.lat != null && dist({ lat, lng }, m) <= RULES.report_near_m)) v = 'noisy_near';
  }
  if (!prev) await env.DB.prepare('INSERT INTO votes (alley_id, voter, day, v, at) VALUES (?,?,?,?,?)').bind(a.id, voter, day, v, now()).run();
  return residentView(env, a, voter, !!prev);
}
async function residentView(env, a, voter, already) {
  const since = sinceFor(a, await venueSince(env));
  const rows = (await env.DB.prepare('SELECT v, COUNT(*) n FROM votes WHERE alley_id=? AND at>=? GROUP BY v').bind(a.id, since).all()).results;
  const mine = voter ? await env.DB.prepare('SELECT v FROM votes WHERE alley_id=? AND voter=? AND day=?').bind(a.id, voter, kstDay()).first() : null;
  const base = await baseline(env);
  return J({ near_m: RULES.report_near_m, pts: RULES.noise_report_pts, alley: { id: a.id, name: a.name, dong: a.dong, entrance: a.id === VENUE.alley ? VENUE.entrance : null, since: a.id === VENUE.alley && since !== weekStart() ? since : null }, today: mine?.v || null, already: !!already, week: { quiet: rows.find((x) => x.v === 'quiet')?.n || 0, noisy: rows.find((x) => x.v === 'noisy')?.n || 0 }, loop: await loopOf(env, a.id), sdot: base.sdot?.[a.dong] || null, sdot_period: base.sources?.find((s) => s.name.includes('S-DoT'))?.period });
}

// ---------- 실시간 도시데이터 5분 기록 (어젯밤 재생용) ----------
// 도시데이터 시각은 한국 시간 '2026-12-17 21:20' 꼴로 온다. 다른 기록과 같은 UTC ISO로 바꿔 저장한다 (문자열 비교가 맞도록)
export const kstIso = (t) => { const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(String(t || '')); return m ? new Date(Date.parse(`${m[1]}T${m[2]}:00+09:00`)).toISOString() : null; };
// 돌 때마다 결과를 kv 'live_last'에 남긴다 (5분 수집이 실제로 도는지 밖에서 확인할 수 있게)
export async function collectLive(env, by = 'cron') {
  const out = [], err = [];
  for (const place of ['성수카페거리', '인사동']) {
    try {
      const c = await cityNow(env, place);
      if (c) {
        await env.DB.prepare('INSERT OR IGNORE INTO live (place, at, congest, ppl_min, ppl_max, non_resident) VALUES (?,?,?,?,?,?)').bind(place, kstIso(c.at) || now(), c.congestion || null, c.people_min ?? null, c.people_max ?? null, c.non_resident_rate ?? null).run();
        out.push(place);
      } else err.push(`${place}: 응답 없음`);
    } catch (e) { err.push(`${place}: ${String(e.message || e).slice(0, 120)}`); }
  }
  await env.DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('live_last', ?)").bind(JSON.stringify({ at: now(), by, ok: out, err })).run().catch(() => {});
  return out;
}
async function liveSeries(env, url) {
  const place = url.searchParams.get('place') || '성수카페거리';
  const since = new Date(Date.now() - 16 * 3600e3).toISOString();
  // 예전 기록은 한국 시간 글자('2026-12-17 21:20')로 저장돼 있어 둘 다 읽고 UTC ISO로 맞춘다
  const sinceKst = new Date(Date.parse(since) + 9 * 3600e3).toISOString().slice(0, 16).replace('T', ' ');
  const rows = (await env.DB.prepare("SELECT * FROM live WHERE place=? AND ((at LIKE '%T%' AND at>=?) OR (at NOT LIKE '%T%' AND at>=?))").bind(place, since, sinceKst).all()).results
    .map((r) => ({ ...r, at: r.at.includes('T') ? r.at : kstIso(r.at) })).sort((x, y) => (x.at < y.at ? -1 : 1));
  const last = await env.DB.prepare("SELECT v FROM kv WHERE k='live_last'").first();
  const total = (await env.DB.prepare('SELECT COUNT(*) n FROM live WHERE place=?').bind(place).first()).n;
  return J({ place, rows, total, last: last ? JSON.parse(last.v) : null });
}

// ---------- 길잡이 ----------

// 영업시간으로 지금 열려 있는지 (KST). week = 일~토 7칸, 칸은 [여는 분, 닫는 분] 또는 null. 닫는 분이 여는 분보다 작으면 다음 날 새벽
export function openNow(week, d = new Date()) {
  if (!Array.isArray(week)) return null;
  const k = new Date(d.getTime() + 9 * 3600e3), day = k.getUTCDay(), m = k.getUTCHours() * 60 + k.getUTCMinutes();
  const y = week[(day + 6) % 7], t = week[day];
  if (y && y[1] <= y[0] && m < y[1]) return y[1];
  if (t && m >= t[0] && m < (t[1] <= t[0] ? t[1] + 1440 : t[1])) return t[1];
  return null;
}
// 지금은 닫혀 있고 오늘(KST) 안에 여는 가게면 [여는 분, 닫는 분]. 아침 투표 시간(08:00~09:50)에 '오늘 밤 여는 곳'을 고를 때 쓴다
export function opensToday(week, d = new Date()) {
  if (!Array.isArray(week)) return null;
  const k = new Date(d.getTime() + 9 * 3600e3), t = week[k.getUTCDay()], m = k.getUTCHours() * 60 + k.getUTCMinutes();
  return t && m < t[0] ? t : null;
}
const lateShop = (w) => Array.isArray(w) && w.some((x) => x && (x[1] <= x[0] || x[1] >= 1260));
const DRINK_CATS = ['pocha', 'bar', 'beer', 'chimaek', 'kbbq', 'live'];
// 손님이 고른 조건에 가게가 몇 점 맞는지. 분위기는 팀이 가게마다 확인해 고른 값, 업종은 인허가 분류
export function matchShop(it, shop) {
  const vibes = (it.vibes || []).filter((v) => (shop.vibes || []).includes(v));
  const cat = (it.cats || []).includes(shop.cat);
  const drink = !!(it.drinks || []).length && DRINK_CATS.includes(shop.cat);
  return { score: vibes.length * 2 + (cat ? 2 : 0) + (drink ? 1 : 0), vibes, cat };
}
// 분위기 추천: 팀이 영업시간을 확인했고 지금 열려 있는 가게 안에서만 고른다. 손님 문장은 저장하지 않는다
const hhmmOf = (m) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const LANG_NAME = { ko: 'Korean', en: 'English', ja: 'Japanese', 'zh-CN': 'Simplified Chinese', 'zh-TW': 'Traditional Chinese' };
// AI 안내: Claude가 목록 안에서만 고르고 손님 언어로 이유를 쓴다. 하루 호출 상한(ASK_DAILY_CAP, 기본 1500)을 넘으면 규칙으로 내려간다
async function aiBudget(env) {
  const k = 'ask_' + new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
  const n = +((await env.DB.prepare('SELECT v FROM kv WHERE k=?').bind(k).first())?.v || 0);
  if (n >= (+env.ASK_DAILY_CAP || 1500)) return false;
  await env.DB.prepare('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)').bind(k, String(n + 1)).run();
  return true;
}
// 목록에 없는 가게, 너무 긴 글은 버린다 (AI가 가게를 지어내지 못하게). 고른 곳이 없으면 null
export function cleanPicks(raw, open) {
  const byId = new Map(open.map((s) => [s.id, s]));
  const seen = new Set();
  const picks = (Array.isArray(raw?.picks) ? raw.picks : []).filter((x) => x && byId.has(x.id) && !seen.has(x.id) && seen.add(x.id)).slice(0, 3)
    .map((x) => ({ s: byId.get(x.id), reason: String(x.why || '').slice(0, 160) }));
  const say = String(raw?.say || '').slice(0, 280);
  if (picks.length) return { say, picks };
  // AI가 일부러 아무 곳도 고르지 않았으면(빈 picks) 그 정직한 답을 그대로 쓴다. 목록 밖 가게만 골랐으면 버린다
  return Array.isArray(raw?.picks) && !raw.picks.length && say ? { say, picks: [] } : null;
}
async function aiPick(env, text, lang, history, open, later = false) {
  const list = open.map((s) => ({ id: s.id, name: s.name, kind: CAT_EN[s.cat] || 'restaurant', vibes: s.vibes.map((v) => VIBES[v].en), note: s.line || undefined, opens: s.opens == null ? undefined : hhmmOf(s.opens), closes: hhmmOf(s.until) }));
  const system = `You are the night guide of Bam Table, a Seoul night alley dining service in Seongsu. A guest tells you their mood or what they want tonight.
Recommend up to 3 places, ONLY from the JSON list below. ${later ? 'None of our checked places is open right now. These are the places our team checked that open later today; tell the guest they open tonight and when ("opens").' : 'These are the places our team checked and that are open right now.'} Never mention a place that is not in the list, and never state a fact that is not in the list (no menus, prices or reviews you were not given).
Match on vibes first, then kind. "vibes" were checked in person by our team; if a place has no vibes, you only know its kind.
If nothing in the list fits what the guest asked, say so honestly in "say" and return an empty "picks" array. Do not fill picks with places that do not fit.
Write in ${LANG_NAME[lang] || 'English'}, warm and brief, no emoji. Keep place names exactly as given.
Reply with JSON only: {"say":"one or two sentences to the guest","picks":[{"id":"S00000","why":"one short reason grounded in the list"}]}
${later ? 'Opens later today' : 'Open now'}: ${JSON.stringify(list)}`;
  const messages = [];
  for (const h of (Array.isArray(history) ? history : []).slice(-3)) {
    if (!h || !h.q || !h.a) continue;
    messages.push({ role: 'user', content: String(h.q).slice(0, 300) }, { role: 'assistant', content: String(h.a).slice(0, 300) });
  }
  messages.push({ role: 'user', content: text });
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    // Haiku 5.5는 생각하기가 기본으로 켜져 있고 그 분량도 max_tokens에 든다. 켜 두면 답이 잘려 늘 규칙으로 내려갔다 (12/18)
    body: JSON.stringify({ model: env.ASK_MODEL || 'claude-haiku-5-5', max_tokens: 1000, thinking: { type: 'disabled' }, system, messages })
  });
  if (!res.ok) throw new Error('ai ' + res.status + ' ' + (await res.text()).slice(0, 200));
  const out = await res.json(), raw = (out.content || []).map((c) => c.text || '').join('');
  try { return cleanPicks(JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)), open); } catch { throw new Error(`ai json stop=${out.stop_reason} out=${out.usage?.output_tokens} text=${raw.length}`); }
}
async function ask(env, body) {
  const text = String(body.text || '').slice(0, 300).trim();
  if (!text) return J({ error: 'empty' }, 400);
  const rows = (await env.DB.prepare('SELECT h.shop_id id, h.week, s.name, s.cat, v.vibes, v.line FROM hours h JOIN shops s ON s.id = h.shop_id LEFT JOIN shop_vibes v ON v.shop_id = h.shop_id').all()).results;
  const open = [], later = [], d = new Date();
  for (const r of rows) {
    const w = JSON.parse(r.week); if (!lateShop(w)) continue;
    const base = { id: r.id, name: r.name, cat: r.cat, vibes: (r.vibes ? JSON.parse(r.vibes) : []).filter((v) => VIBES[v]), line: r.line || null };
    const until = openNow(w, d);
    if (until != null) { open.push({ ...base, until }); continue; }
    const t = opensToday(w, d); if (t) later.push({ ...base, opens: t[0], until: t[1] });
  }
  // 지금 영업 중인 곳이 하나도 없으면(아침 투표 시간 등) 오늘 밤 여는 곳에서 고른다. when 으로 화면에 알린다
  const when = open.length ? 'now' : 'tonight', pool = open.length ? open : later;
  const shape = (s, extra) => ({ id: s.id, name: s.name, cat: s.cat, until: s.until, opens: s.opens ?? null, line: s.line, ...extra });
  if (env.ANTHROPIC_API_KEY && pool.length && await aiBudget(env)) {
    try {
      const r = await aiPick(env, text, String(body.lang || 'en'), body.history, pool, when === 'tonight');
      if (r) return J({ mode: 'ai', say: r.say, basis: r.picks.length ? 'match' : 'none', when, open: open.length, heard: { vibes: [], cats: [] }, shops: r.picks.map(({ s, reason }) => shape(s, { reason, why: { vibes: [], cat: false } })) });
    } catch (e) { console.error('ask', e.message); }   // 키 오류, 장애, 깨진 답이면 아래 규칙으로. 손님 문장은 남기지 않는다
  }
  const it = await intent({ ...env, ANTHROPIC_API_KEY: null }, text);
  const scored = pool.map((s) => ({ s, m: matchShop(it, s) })).filter((x) => x.m.score > 0).sort((a, b) => b.m.score - a.m.score || a.s.name.localeCompare(b.s.name, 'ko'));
  // 맞는 곳이 없으면 아무 가게나 내놓지 않는다. 빈 목록과 basis 'none' 으로 정직하게 답한다
  return J({
    mode: 'rules',
    heard: { vibes: (it.vibes || []).filter((v) => VIBES[v]), cats: it.cats || [] },
    basis: scored.length ? 'match' : 'none',
    when,
    open: open.length,
    shops: scored.slice(0, 3).map(({ s, m }) => shape(s, { why: { vibes: m.vibes, cat: m.cat } }))
  });
}

// 3분 체험(/tour/)에서 PIN 없이 여는 가상 가게 한 곳. 첫 화면 보기, 골목 데이터 보기(읽기만), 손님 번호 확인만 열고, 약속과 메뉴는 PIN이 있어야 한다.
// PIN을 보냈다면 이 가게도 평소처럼 확인한다 (틀린 PIN은 401)
// 12/19 은수: 시연 단계라 가상 가게(S99로 시작)는 PIN 없이 연다. 메뉴와 약속 바꾸기는 모두가 보는 화면이라 그대로 PIN이 있어야 한다. 실제 가게는 늘 PIN
const tourOpen = (shopId, pin, what, M) => typeof shopId === 'string' && /^S99\d{3}$/.test(shopId) && !pin && ((what === 'home' && M === 'GET') || (what === 'data' && M === 'GET') || (what === 'confirm' && M === 'POST') || (what === 'promo' && M === 'POST') || (what === 'seats' && M === 'POST'));

export async function handle(env, request, url, body, { shopAuth }) {
  const p = url.pathname, M = request.method;
  if (M !== 'GET') mapMemo.clear();
  // 기획안의 API 6개
  // 브라우저용 Google Maps 키 (Places UI Kit). 웹 주소 제한을 건 키만 넣는다
  // 팀이 직접 확인한 영업시간 (손님 지도가 읽는다)
  if (p === '/api/hours' && M === 'GET') {
    const rows = (await env.DB.prepare('SELECT shop_id, week FROM hours').all()).results;
    return J({ rows: Object.fromEntries(rows.map((r) => [r.shop_id, JSON.parse(r.week)])) });
  }
  // 입력 도구용 목록: 대회장에서 가까운 순
  if (p === '/api/hours/todo') {
    const n = Math.min(1100, +url.searchParams.get('n') || 150);
    // 순서: 밤 장사 업종(술집·고기·치킨·해산물) 먼저, 이름으로 보아 낮 장사 위주인 곳(김밥·포케·샌드위치 등)은 맨 뒤. 같은 묶음 안에서는 대회장에서 가까운 순
    const rows = (await env.DB.prepare(`SELECT s.id, s.name, s.cat, s.floor, s.zone, h.week, h.by_who, CASE WHEN s.name LIKE '%포케%' OR s.name LIKE '%샐러드%' OR s.name LIKE '%샌드위치%' OR s.name LIKE '%서브웨이%' OR s.name LIKE '%브런치%' OR s.name LIKE '%베이글%' OR s.name LIKE '%베이커리%' OR s.name LIKE '%도시락%' OR s.name LIKE '%김밥%' OR s.name LIKE '%토스트%' OR s.name LIKE '%본죽%' OR s.name LIKE '%구내식당%' OR s.name LIKE '%케이터링%' OR s.name LIKE '%함바%' THEN 2 WHEN s.cat IN ('pocha','bar','beer','chimaek','kbbq','live','seafood') THEN 0 ELSE 1 END grp FROM shops s LEFT JOIN hours h ON h.shop_id=s.id WHERE s.night_candidate=1 AND (s.cat IS NULL OR s.cat NOT IN ('cafe','conv')) AND s.src_license IS NOT NULL AND s.src_sbiz IS NOT NULL ORDER BY grp, (s.lat-37.54142)*(s.lat-37.54142)+(s.lng-127.058195)*(s.lng-127.058195)*0.63 LIMIT ?`).bind(n).all()).results;
    const vb = Object.fromEntries((await env.DB.prepare('SELECT shop_id, vibes, line FROM shop_vibes').all()).results.map((v) => [v.shop_id, v]));
    return J({ vibes: Object.fromEntries(Object.entries(VIBES).map(([k, v]) => [k, v.en])), rows: rows.map((r) => ({ ...r, week: r.week ? JSON.parse(r.week) : null, vibes: vb[r.id] ? JSON.parse(vb[r.id].vibes) : null, line: vb[r.id]?.line || '' })) });
  }
  if (p === '/api/ask' && M === 'POST') return ask(env, body);
  // 팀이 가게를 확인하고 고른 분위기와 한 줄 소개
  if (p === '/api/ops/vibes' && M === 'POST') {
    if (!env.OPS_TOKEN || request.headers.get('x-ops-token') !== env.OPS_TOKEN) return J({ error: 'forbidden' }, 403);
    if (!/^S\d{5}$/.test(String(body.shop || ''))) return J({ error: 'bad shop' }, 400);
    const vs = Array.isArray(body.vibes) ? [...new Set(body.vibes)].filter((v) => VIBES[v]) : null;
    if (!vs) return J({ error: 'bad vibes' }, 400);
    await env.DB.prepare('INSERT OR REPLACE INTO shop_vibes (shop_id, vibes, line, by_who, at) VALUES (?,?,?,?,?)').bind(body.shop, JSON.stringify(vs), String(body.line || '').slice(0, 60) || null, String(body.by || '').slice(0, 20) || null, now()).run();
    return J({ ok: true });
  }
  if (p === '/api/ops/hours' && M === 'POST') {
    if (!env.OPS_TOKEN || request.headers.get('x-ops-token') !== env.OPS_TOKEN) return J({ error: 'forbidden' }, 403);
    if (!/^S\d{5}$/.test(String(body.shop || ''))) return J({ error: 'bad shop' }, 400);
    if (body.week == null) { await env.DB.prepare('DELETE FROM hours WHERE shop_id=?').bind(body.shop).run(); return J({ ok: true, removed: true }); }
    if (body.week === 'gone') { await env.DB.prepare('INSERT OR REPLACE INTO hours (shop_id, week, by_who, at) VALUES (?,?,?,?)').bind(body.shop, '"gone"', String(body.by || '').slice(0, 20) || null, now()).run(); return J({ ok: true, gone: true }); }
    const w = body.week;
    const ok = Array.isArray(w) && w.length === 7 && w.every((d) => d === null || (Array.isArray(d) && d.length === 2 && d.every((x) => Number.isInteger(x) && x >= 0 && x <= 1440)));
    if (!ok) return J({ error: 'bad week' }, 400);
    await env.DB.prepare('INSERT OR REPLACE INTO hours (shop_id, week, by_who, at) VALUES (?,?,?,?)').bind(body.shop, JSON.stringify(w), String(body.by || '').slice(0, 20) || null, now()).run();
    return J({ ok: true });
  }
  if (p === '/api/cfg') return J({ gmaps: env.GMAPS_KEY || null });
  if (p === '/api/map') return mapView(env, url);
  if (p === '/api/near') return nearAlley(env, url.searchParams.get('from'));
  if (p === '/api/now') return nowList(env);
  if (p === '/api/route') return walkRoute(url);
  if (p === '/api/menu') return tableMenu(env, url);
  if (p === '/api/visit' && M === 'POST') return sit(env, body);
  if (p === '/api/order' && M === 'POST') return order(env, body);
  if (p === '/api/rate' && M === 'POST') return rate(env, body);
  if (p === '/api/vote' && M === 'POST') return vote(env, body);
  if (p === '/api/vote' && M === 'GET') {
    const a = await env.DB.prepare('SELECT id, name, dong FROM alleys WHERE id=?').bind(url.searchParams.get('alley') || '').first();
    return a ? residentView(env, a, url.searchParams.get('g'), false) : J({ error: '골목을 찾지 못했어요' }, 404);
  }
  if (p === '/api/scorecard') return scorecard(env);
  if (p === '/api/tower' && M === 'GET') return J(await towerView(env));
  if (p === '/api/data' && M === 'GET') { const d = await alleyData(env, url.searchParams.get('alley')); return d ? J(d) : J({ error: '골목을 찾지 못했어요' }, 404); }
  if (p === '/api/report' && M === 'POST') return report(env, body);
  if (p === '/api/live') return liveSeries(env, url);
  if (p === '/api/feed') return feed(env, url);
  const m = p.match(/^\/api\/confirm$|^\/api\/bshop\/(S\d{5})\/(home|pledge|menu|seats|data|promo)$/);
  if (m) {
    const shopId = m[1] || body.shop;
    const pin = request.headers.get('x-shop-pin');
    const au = await joinAuth(env, shopId, request.headers.get('x-shop-key')) || tourOpen(shopId, pin, m[2] || 'confirm', M) || await shopAuth(env, shopId, pin);
    if (au === 'locked') return J({ error: 'PIN을 여러 번 틀려서 잠시 막았어요. 15분 뒤에 다시 넣어 주세요' }, 429);
    if (au !== true) return J({ error: '가게 번호나 PIN이 맞지 않아요' }, 401);
    if (p === '/api/confirm' && M === 'POST') return confirm(env, shopId, body);
    if (m[2] === 'home') return shopHome(env, shopId);
    if (m[2] === 'pledge' && M === 'POST') return pledge(env, shopId, body);
    if (m[2] === 'menu' && M === 'POST') return menuEdit(env, shopId, body);
    if (m[2] === 'seats' && M === 'POST') return seatsEdit(env, shopId, body);
    if (m[2] === 'promo' && M === 'POST') return promoEdit(env, shopId, body);
    if (m[2] === 'data' && M === 'GET') {
      const al = await env.DB.prepare('SELECT alley_id FROM alley_shops WHERE shop_id=?').bind(shopId).first();
      const d = al ? await alleyData(env, al.alley_id, shopId) : null;
      return d ? J(d) : J({ error: '약속 골목에 등록된 가게가 아니에요' }, 404);
    }
  }
  // 가게 참여 신청 (공급자 플랫폼)
  if (p === '/api/join/info' && M === 'GET') return joinInfo(env);
  if (p === '/api/join/shops' && M === 'GET') return joinShops(env, url.searchParams.get('q'));
  if (p === '/api/join' && M === 'POST') return joinApply(env, body);
  if (p.startsWith('/api/join/') && M === 'GET') return joinStatus(env, p.slice(10));
  if (p === '/api/joins' && M === 'GET') return joinList(env);
  if (p === '/api/ops/join' && M === 'POST') {
    if (!env.OPS_TOKEN || request.headers.get('x-ops-token') !== env.OPS_TOKEN) return J({ error: 'forbidden' }, 403);
    return joinDecide(env, body);
  }
  if (p === '/api/ops/collect-live' && M === 'POST') {
    if (!env.OPS_TOKEN || request.headers.get('x-ops-token') !== env.OPS_TOKEN) return J({ error: 'forbidden' }, 403);
    return J({ ok: await collectLive(env, 'ops') });
  }
  if ((p === '/api/ops/close-week' || p === '/api/ops/venue-start') && M === 'POST') {
    if (!env.OPS_TOKEN || request.headers.get('x-ops-token') !== env.OPS_TOKEN) return J({ error: 'forbidden' }, 403);
    return p === '/api/ops/close-week' ? closeWeek(env, body) : venueStart(env, body);
  }
  return null;
}
