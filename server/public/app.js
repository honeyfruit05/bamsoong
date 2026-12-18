// 밤테이블 손님 화면: 오늘 밤 열린 골목 테이블 지도 → 테이블 QR → 약속 가게 메뉴 한 화면 → 귀가 안내
// 테이블 QR 주소: /?t=<골목>.<테이블 번호>  (예: /?t=DEMO.3)
import { createBamMap, alleyFeatures, Marker, usePalette } from '/map/bammap.js';
import { VIBE, RATE, newRate, rateTap, rateHtml, charHtml, typeHtml, minedHtml, axesKey, TCOL, typeName, typeLetters } from '/rate.js';
const API = window.NIGHTLIGHT_API || '';
const LANGS = [['en', 'English'], ['ko', '한국어'], ['ja', '日本語'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文']];
// 사람이 쓴 5개 언어 문구 (기계 번역을 쓰지 않는다)
const I18N = {
  en: {
    loading: 'Loading', title: "Tonight's alley tables", sub: 'Sit at an alley table and order from the promise shops around it. Tables go only to alleys that keep their promises.',
    tables: '{n} tables', hours: '{a} to {b}', shops: '{n} promise shops', shops1: '1 promise shop', tables1: '1 table', menuN1: '1 item', notyet1: '1 other shop in this alley has not joined yet.', walk: '{n} min walk', scan: 'At a table, scan the QR to see every menu in this alley on one screen.',
    table: 'Table {n}', show: 'Show this number when you order', promised: 'Every shop here promised', p_card: 'Foreign cards', p_menu_en: 'English menu', p_solo: 'Single portions', p_price: 'Prices shown',
    solo: 'for one', nomenu: 'Menu not listed yet. Ask at the counter.', visited: 'Ordered here', report: 'Promise not kept?', reported: 'Thanks. The district team will check it.', which: 'Which promise?',
    notyet: '{n} other shops in this alley have not joined yet.', seatorder: 'Shops with more free seats come first.', empty: 'No shop in this alley has joined yet.', back: 'Back', here: 'You are here', last: 'Last train {t}', leave: 'Leave by {t}',
    demo: 'Seoul night economy hackathon venue', home: 'Getting back',
    tableAt: '{z}, table {n}', round2: 'Alley round two: {n} shops from one seat', menuN: '{n} items', from: 'from {p}', open: 'Menu', close: 'Hide', bus: 'Night bus {r}', every: 'Every {n} min until {t}', stops: 'Stops near you', after: 'After the last train'
  },
  ko: {
    loading: '불러오는 중', title: '오늘 밤 열린 골목 야장', sub: '골목 야장 자리에 앉아 주변 약속 가게에서 주문하세요. 자리는 약속을 지킨 골목에만 나와요.',
    tables: '테이블 {n}개', hours: '{a}~{b}', shops: '약속 가게 {n}곳', walk: '걸어서 {n}분', scan: '테이블의 QR을 찍으면 이 골목 메뉴가 한 화면에 나와요.',
    table: '{n}번 테이블', show: '주문할 때 이 번호를 보여 주세요', promised: '이 골목 가게들의 약속', p_card: '해외카드 결제', p_menu_en: '영어 메뉴', p_solo: '1인 주문', p_price: '가격 공개',
    solo: '1인분', nomenu: '메뉴를 아직 올리지 않았어요. 가게에서 물어보세요.', visited: '주문함', report: '약속을 안 지켰나요?', reported: '고마워요. 구청 담당자가 확인해요.', which: '어떤 약속인가요?',
    notyet: '이 골목의 다른 가게 {n}곳은 아직 약속 전이에요.', seatorder: '자리 여유가 많은 가게부터 보여요.', empty: '이 골목은 아직 약속 가게가 없어요.', back: '뒤로', here: '지금 여기', last: '막차 {t}', leave: '{t}까지 출발',
    demo: '서울 야간경제 해커톤 본선 대회장', home: '귀가 안내',
    tableAt: '{z} {n}번 테이블', round2: '골목 2차: 한 자리에서 가게 {n}곳', menuN: '메뉴 {n}개', from: '{p}부터', open: '메뉴', close: '접기', bus: '심야버스 {r}', every: '{n}분 간격, {t}까지', stops: '가까운 정류장', after: '막차가 끊겼어요'
  },
  ja: {
    loading: '読み込み中', title: '今夜の路地テーブル', sub: '路地のテーブル席に座り、周りの約束店で注文できます。席は約束を守った路地にだけ出ます。',
    tables: 'テーブル{n}卓', hours: '{a}〜{b}', shops: '約束店{n}軒', walk: '徒歩{n}分', scan: 'テーブルのQRを読み取ると、この路地のメニューが一画面で見られます。',
    table: '{n}番テーブル', show: '注文のときにこの番号を見せてください', promised: 'この路地の店の約束', p_card: '海外カード可', p_menu_en: '英語メニュー', p_solo: '1人前OK', p_price: '価格表示',
    solo: '1人前', nomenu: 'メニュー未登録です。お店でお尋ねください。', visited: '注文済み', report: '約束が守られていませんか？', reported: 'ありがとうございます。区の担当者が確認します。', which: 'どの約束ですか？',
    notyet: 'この路地の他の{n}軒はまだ参加していません。', seatorder: '空席が多い店から表示しています。', empty: 'この路地にはまだ約束店がありません。', back: '戻る', here: '現在地', last: '終電 {t}', leave: '{t}までに出発',
    demo: 'ソウル夜間経済ハッカソン本選会場', home: '帰り道',
    tableAt: '{z} {n}番テーブル', round2: '路地の2軒目: 1つの席から{n}軒', menuN: 'メニュー{n}品', from: '{p}から', open: 'メニュー', close: '閉じる', bus: '深夜バス {r}', every: '{t}まで{n}分おき', stops: '近くの停留所', after: '終電が終わりました'
  },
  'zh-CN': {
    loading: '正在加载', title: '今晚的巷子夜桌', sub: '坐在巷子的夜桌，向周围的承诺店点餐。只有守约的巷子才有座位。',
    tables: '{n}张桌', hours: '{a}至{b}', shops: '{n}家承诺店', walk: '步行{n}分钟', scan: '扫描餐桌上的二维码，一屏看完这条巷子的菜单。',
    table: '{n}号桌', show: '点餐时出示这个号码', promised: '这里每家店都承诺', p_card: '可刷境外卡', p_menu_en: '英文菜单', p_solo: '可点单人份', p_price: '明码标价',
    solo: '单人份', nomenu: '还没上传菜单，请到店里询问。', visited: '已点', report: '没有遵守承诺？', reported: '谢谢，区政府工作人员会核实。', which: '哪一项承诺？',
    notyet: '这条巷子还有{n}家店尚未加入。', seatorder: '空位较多的店排在前面。', empty: '这条巷子还没有承诺店。', back: '返回', here: '你在这里', last: '末班车 {t}', leave: '{t}前出发',
    demo: '首尔夜间经济黑客松决赛会场', home: '回程',
    tableAt: '{z} {n}号桌', round2: '巷子第二摊：一个座位点了{n}家', menuN: '{n}道菜', from: '{p}起', open: '看菜单', close: '收起', bus: '夜间公交 {r}', every: '每{n}分钟一班，至{t}', stops: '附近车站', after: '末班车已过'
  },
  'zh-TW': {
    loading: '載入中', title: '今晚的巷弄夜桌', sub: '坐在巷弄的夜桌，向周圍的承諾店點餐。只有守約的巷弄才有座位。',
    tables: '{n}張桌', hours: '{a}至{b}', shops: '{n}家承諾店', walk: '步行{n}分鐘', scan: '掃描餐桌上的QR碼，一頁看完這條巷弄的菜單。',
    table: '{n}號桌', show: '點餐時出示這個號碼', promised: '這裡每家店都承諾', p_card: '可刷境外卡', p_menu_en: '英文菜單', p_solo: '可點單人份', p_price: '明碼標價',
    solo: '單人份', nomenu: '還沒上傳菜單，請到店裡詢問。', visited: '已點', report: '沒有遵守承諾？', reported: '謝謝，區公所人員會核實。', which: '哪一項承諾？',
    notyet: '這條巷弄還有{n}家店尚未加入。', seatorder: '空位較多的店排在前面。', empty: '這條巷弄還沒有承諾店。', back: '返回', here: '你在這裡', last: '末班車 {t}', leave: '{t}前出發',
    demo: '首爾夜間經濟黑客松決賽會場', home: '回程',
    tableAt: '{z} {n}號桌', round2: '巷弄第二攤：一個座位點了{n}家', menuN: '{n}道菜', from: '{p}起', open: '看菜單', close: '收起', bus: '夜間公車 {r}', every: '每{n}分鐘一班，至{t}', stops: '附近站牌', after: '末班車已過'
  }
};
const GUEST_P = ['card', 'menu_en', 'solo', 'price'];

const q = new URLSearchParams(location.search);
const AT = q.get('at');                 // 시연용 시각 (?at=2026-12-19T00:20:00%2B09:00)
const T0 = performance.now();
const nowDate = () => (AT ? new Date(Date.parse(AT) + (performance.now() - T0)) : new Date());
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get: (k) => { try { return localStorage.getItem('bt_' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('bt_' + k, v); } catch { /* 저장 불가 */ } } };
function pickLang(c) {
  c = String(c || 'en').toLowerCase();
  if (/^zh-(tw|hk|mo|hant)/.test(c)) return 'zh-TW';
  if (c.startsWith('zh')) return 'zh-CN';
  const b = c.split('-')[0];
  return ['en', 'ko', 'ja'].includes(b) ? b : 'en';
}
const GID = (() => { let g = ls.get('gid'); if (!/^[0-9a-f]{16}$/.test(g || '')) { g = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join(''); ls.set('gid', g); } return g; })();
// 들어온 길(넘긴 가게)은 이 기기에 6시간 기억했다가 테이블에 앉을 때 함께 보낸다
const recall = (k) => { const [v, t] = (ls.get(k) || '').split('@'); return v && Date.now() - t < 6 * 3600e3 ? v : null; };
const tParam = (q.get('t') || '').match(/^([A-Z0-9]+)\.(\d{1,2})$/);
const st = { cart: {}, orders: {}, now: null, nowSel: null, rate: newRate(), rateBusy: false, grp: new Set(), ride: ls.get('ride') || '', prev: 'home', lang: pickLang(q.get('lang') || ls.get('lang') || navigator.language), view: tParam ? 'table' : 'home', map: null, alley: tParam ? tParam[1] : null, tableNo: tParam ? +tParam[2] : null, menu: null, sitting: null, code: null, sel: -1, reportFor: null, msg: '', open: new Set() };
// 하나일 때 말이 달라지는 언어(영어)는 열쇠 뒤에 1을 붙인 문구를 쓴다
const one = (D, k, v) => (v?.n === 1 ? D[k + '1'] : null) ?? D[k];
const T = (k, v = {}) => String(one(I18N[st.lang] || I18N.en, k, v) ?? I18N.en[k] ?? k).replace(/\{(\w)\}/g, (_, x) => v[x] ?? '');
const SEP = () => (st.lang === 'ja' ? '、' : st.lang.startsWith('zh') ? '，' : st.lang === 'ko' ? ', ' : ', ');

async function j(path, body) {
  const r = await fetch(API + path, body && { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || r.status);
  return d;
}

// ---------------- 지도 ----------------
// 바탕은 MapLibre + OpenFreeMap (두 손가락 확대, 끌기). 불빛과 골목은 GPU 층, 이름표는 지도에 붙은 표식.
// 화면이 움직일 때 JS는 아무것도 다시 그리지 않는다. 데이터가 바뀔 때만 바뀐 것만 고친다.
let L = null;   // lights.json (불빛 점)
let AL = null;  // alleys.json (골목 경계)
// WebGL2가 없는 옛 기기(iOS 15 미만 등)에서는 지도만 빼고 나머지 화면은 그대로 쓴다
// 화면 테마: 영훈 시안(남색 바탕, 파란 버튼)이 기본 (12/19 은수 결정). ?theme=night 로 예전 밤빛 지도, ?theme= 로 다시 기본
const THEME = q.has('theme') ? (ls.set('theme', q.get('theme') || ''), q.get('theme')) : ls.get('theme');
if (THEME === 'night') { document.documentElement.dataset.theme = 'night'; usePalette('night'); }
let BM = null;
try { BM = createBamMap($('#map'), { lang: st.lang, dim: st.view === 'home' ? 0.85 : 0.4 }); } catch { $('#map').classList.add('nomap'); }
const MAP = BM && BM.map;
// 지도를 돌리면(두 손가락, PC는 오른쪽 단추로 끌기) 나오고, 누르면 다시 북쪽이 위로 온다
if (MAP) {
  const n = document.createElement('button'); n.id = 'north'; n.className = 'fab'; n.type = 'button'; n.hidden = true;
  n.setAttribute('aria-label', { ko: '북쪽을 위로', en: 'North up', ja: '北を上に', 'zh-CN': '北朝上', 'zh-TW': '北朝上' }[st.lang] || 'North up');
  n.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><path d="M11 2l4 9H7z" fill="#FF6B5E"/><path d="M11 20l4-9H7z" fill="currentColor"/></svg>';
  n.addEventListener('click', () => MAP.easeTo({ bearing: 0, duration: 300 }));
  $('#app').appendChild(n);
  MAP.on('rotate', () => { const b = MAP.getBearing(); n.hidden = Math.abs(b) < 1; n.firstChild.style.transform = `rotate(${-b}deg)`; });
}
// 지도가 보이는 칸 (위쪽 줄과 아래 시트를 뺀 곳)
function pad(extra = 0) {
  const desk = innerWidth >= 720;
  const sh = desk ? 0 : $('#sheet').getBoundingClientRect().height;
  return { top: (desk ? 24 : 150) + extra, bottom: sh + 8 + extra, left: (desk ? 480 : 0) + extra, right: extra };
}
function fit(points) { if (!BM) return; BM.fit(points.length > 1 ? points : [points[0], [points[0][0] + 0.002, points[0][1] + 0.001]], { ...pad(56), left: pad(56).left + 40, right: 96 }); }

// 표식: 처음 한 번 만들어 두고, 내용이 바뀔 때만 글자를 고친다
// 빛은 상권 구역 가운데가 아니라 야장 길(띠)의 가운데에 둔다. 길 자료가 없으면 골목 좌표
const lightAt = (a) => AL?.streets?.[a.id]?.spots?.[0] || [a.lng, a.lat];
const marks = new Map();   // key → { mk, el, html }
function mark(key, lngLat, html, cls, onClick) {
  let m = marks.get(key);
  if (!m) {
    const el = document.createElement('div'); el.className = 'mk';
    if (onClick) el.addEventListener('click', onClick);
    m = { el, mk: new Marker({ element: el, anchor: 'center' }).setLngLat(lngLat).addTo(MAP), html: '' };
    marks.set(key, m);
  } else m.mk.setLngLat(lngLat);
  const h = `<div class="pin ${cls}">${html}</div>`;
  if (h !== m.html) { m.el.innerHTML = h; m.html = h; }
  m.seen = true;
  return m;
}
function sweep() { for (const [k, m] of marks) { if (!m.seen) { m.mk.remove(); marks.delete(k); } else m.seen = false; } }
const ROLE_ICON = {
  dalbit: '<svg class="ri" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><path d="M8.6 9.4A4.4 4.4 0 0 1 4.9 1.6a4.6 4.6 0 1 0 5.6 6.1 4.4 4.4 0 0 1-1.9 1.7z" fill="currentColor"/></svg>',
  proposed: '<svg class="ri" width="11" height="11" viewBox="0 0 12 12" aria-hidden="true"><circle cx="6" cy="6" r="4.3" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1.4 1.6"/></svg>'
};
function legend() {
  return;   // 칩 줄의 아이콘이 범례를 대신한다
  let el = $('#rlegend');
  if (!el) { el = document.createElement('div'); el.id = 'rlegend'; el.className = 'rlegend chrome'; el.setAttribute('aria-hidden', 'true'); sheet.after(el); }
  el.innerHTML = `<span><i class="lg lg-pilot"></i>${esc(E('lg_pilot'))}</span><span><i class="lg lg-dalbit"></i>${esc(E('lg_dalbit'))}</span><span><i class="lg lg-prop"></i>${esc(E('lg_prop'))}</span>`;
}
const metersTo = (a, b) => Math.hypot((a[1] - b[1]) * 111000, (a[0] - b[0]) * 88200);

// '북적이는 곳', '조용한 곳' 칩을 누르면 그 골목만 남긴다
const MOODS = ['lively', 'calm'];
const inMood = (a) => !MOODS.includes(st.focus) || a.mood === st.focus;
function syncMap() {
  if (!BM) return;
  BM.setDim(st.view === 'home' ? 0.45 : 0.3);   // 식당 불빛은 배경: 활기와 자리는 골목 띠와 '지금 갈 만한 곳'이 보여 준다
  BM.setLang(st.lang);
  if (st.map && AL) BM.setAlleys(alleyFeatures(AL, st.map.alleys.map((a) => ({ ...a, seated: st.now?.alleys.find((x) => x.id === a.id)?.seated ?? 0 })), (a) => {
    const on = st.view === 'home' ? inMood(a) : a.id === st.alley;
    // 열린 골목만 주황 등불색 띠로 켠다. 닫힌 골목과 제안 골목은 같은 모양의 점선 테두리만
    const ty = st.now?.alleys.find((x) => x.id === a.id)?.char?.type, open = isLit(a), c = open ? (ty ? TCOL[ty] : '#FF9A3C') : '#A39E99';   // 야장마다 골목 유형 색으로 빛난다
    if (!open) return { fc: c, lc: c, sc: c, fo: 0, lo: on ? 0.9 : 0.35, lw: 1.5, dash: 'long' };
    if (a.role === 'demo') return { fc: c, lc: c, fo: on ? 0.16 : 0.06, lo: on ? 0.9 : 0.3, lw: 1.6 };
    // 띠의 번짐 = 활기(/api/now: 테이블 QR, 도시데이터 혼잡도, 밤 소음 기록). 기록 없는 골목은 띠만 켜고 번짐은 거의 없다
    const act = actOf(a.id) || 0;
    return { fc: c, lc: c, fo: on ? 0.45 : 0.18, lo: 0, so: on ? 1 : 0.4, glow: on ? 0.06 + 0.44 * act : 0.05, sc: '#FFF4E2' };
  }));
  if (!L) return;
  // 대회장 골목 이름이 '지금 여기' 바로 옆이면 '지금 여기' 글자는 빼고, 골목 이름은 점 위로 올린다
  const nearIds = new Set(st.view === 'home' && st.map ? st.map.alleys.filter((a) => metersTo([a.lng, a.lat], L.venue) < 120).map((a) => a.id) : []);
  if (st.view !== 'home') mark('you', L.venue, '<span class="me"></span>', 'you');
  const table = st.view === 'table';
  if ((st.view === 'home' || table) && st.map) {
    for (const a of st.map.alleys.filter((x) => table ? x.id === st.alley : inMood(x))) {
      // 야장 세 곳(대회장, 성수 시범)은 별빛: 번짐 = 활기, 글자 = 남은 테이블. 만석은 어둡게 하지 않고 '만석'이라고 쓴다
      const nw = st.now?.alleys.find((x) => x.id === a.id), star = !!nw;   // 지도의 모든 야장(대회장, 성수 시범, 달빛야장, 제안 골목)이 빛으로
      const left = star ? seatTxt(nw) : null;
      // 야장은 빛으로만: 색 = 야장 성향 유형의 색, 번짐 = 활기. 캐릭터는 빛을 누르면 펼쳐지는 창 안에 있다
      const cty = star ? nw.char?.type || null : null;
      const V = VIBE[st.lang] || VIBE.en, ch = cty ? typeName(cty, st.lang) : star && nw.char?.tags?.length ? V[nw.char.tags[0]] : null;
      const sub = [a.role === 'demo' ? T('here') : null, ch, a.role === 'demo' || a.role === 'pilot' ? left : null, nw?.demo && a.role !== 'demo' && a.role !== 'pilot' ? RATE[st.lang].demo : null].filter(Boolean).join(', ');   // 시연 밝기를 쓴 먼 야장은 '시연 기록'
      const m = mark('a:' + a.id, lightAt(a), `<span class="apin num${star ? ' light' : ''}" aria-label="${esc(T('tables', { n: a.tables }))}"${star ? ` style="--a:${Math.max(0.15, nw.act)};--t:${cty ? TCOL[cty] : '#FFD9A0'}"` : ''}>${star ? '' : a.tables}</span><span class="aname">${ROLE_ICON[a.role] || ''}${esc(nameOf(a))}${sub ? `<small>${esc(sub)}</small>` : ''}</span>`, `alley r-${a.role}${isLit(a) ? ' lit' : ''}${star ? ' star' : ''}${nw?.seat === 'full' ? ' full' : ''}${table ? ' mini' : ''}`, () => st.view === 'table' ? null : ((a.role === 'demo' || a.role === 'pilot') && st.view === 'home' && st.now?.alleys.some((x) => x.id === a.id) ? openNow(a.id) : openAlley(a.id)));   // 표시가 처음 만들어질 때의 값이 아니라 누를 때의 값으로 정한다
      m.el.dataset.alley = a.id; m.role = a.role; m.d = a.id === 'DEMO' ? -1 : metersTo([a.lng, a.lat], L.venue);
    }
  }
  if (st.view === 'table' && st.menu) {
    st.menu.shops.forEach((s, i) => {
      const m = mark('s:' + s.id, [s.lng, s.lat], `<span class="dot"></span><span class="tag">${esc(s.name)}</span>`, `shop${isLit(st.menu.alley) ? ' lit' : ''}${i === st.sel ? ' on' : ''}${s.visited ? ' done' : ''}`, () => pickShop(i));
      m.i = i;
    });
  }
  sweep();
  // 새로 만든 표식은 다음 그림 때 자리를 잡으므로, 겹침 계산은 그 뒤에 한다
  requestAnimationFrame(() => requestAnimationFrame(declutter));
}
// 골목 이름표가 겹치거나 위쪽 줄에 가리면, 대회장에서 먼 골목부터 작은 불빛 점으로 접는다.
// 확대해서 자리가 나면 다시 펼친다. 움직임이 끝났을 때만 계산한다 (골목은 열 곳 남짓)
function declutterAlleys() {
  if (!BM || st.view !== 'home') return;
  const top = ($('#homePill').hidden ? $('.topbar') : $('#homePill')).getBoundingClientRect().bottom + 4;
  const bottom = $('#sheet').getBoundingClientRect().top;
  // 지금 보고 있는 묶음(서울 달빛야장, 제안 골목)의 이름표가 먼저 자리를 잡는다
  const ROLE = { all: ['demo', 'dalbit', 'proposed', 'pilot'], near: ['demo', 'pilot'], dalbit: ['dalbit'], prop: ['proposed'] }[st.focus || 'near'] || ['demo', 'pilot'];
  const ms = [...marks.entries()].filter(([k]) => k.startsWith('a:')).map(([, m]) => m).sort((a, b) => ((b.el.dataset.alley === st.nowSel) - (a.el.dataset.alley === st.nowSel)) || (ROLE.includes(b.role) - ROLE.includes(a.role)) || a.d - b.d);
  const W = innerWidth, pins = [];
  // 지도 위에 떠 있는 단추(대회장으로, 칩 줄)도 이름표가 피해 갈 자리다
  const kept = ['#recenter', '#chips', '#modes'].map((q2) => $(q2)).filter((el) => el && el.offsetParent).map((el) => el.getBoundingClientRect());
  const over = (r, k, g = 4) => r.left < k.right + g && r.right > k.left - g && r.top < k.bottom + g && r.bottom > k.top - g;
  for (const m of ms) {
    const pin = m.el.firstChild; if (!pin) continue;
    pin.classList.remove('mini', 'hid');
    const r = pin.getBoundingClientRect();
    // 이름까지 펼칠 자리가 없으면(다른 이름표와 겹침, 위아래 판에 가림, 화면 밖으로 잘림) 핀만 남긴다
    if (kept.some((k) => over(r, k)) || r.top < top || r.bottom > bottom || r.left < 4 || r.right > W - 4) {
      pin.classList.add('mini');
      const p = pin.getBoundingClientRect();
      // 핀끼리도 겹치면 앞의 것만 (멀리서 본 성수처럼)
      if (pins.some((k) => over(p, k, 1))) pin.classList.add('hid'); else pins.push(p);
    } else { kept.push(r); pins.push(r); }
  }
}
// 가게 이름표가 겹치면 위아래로 비켜 놓는다. 확대가 끝났을 때만 계산한다 (가게는 열 곳 남짓)
function declutter() {
  declutterAlleys();
  if (!BM || st.view !== 'table') return;
  const W = MAP.getContainer().clientWidth;
  const you = MAP.project(L.venue);
  const taken = [[you.x, you.y]];
  const shops = [...marks.entries()].filter(([k]) => k.startsWith('s:')).sort((a, b) => (b[1].i === st.sel) - (a[1].i === st.sel));
  for (const [, m] of shops) {
    const p = MAP.project(m.mk.getLngLat());
    const pin = m.el.firstChild; if (!pin) continue;
    const left = p.x > W * 0.62;
    let dy = 0;
    const hit = (yy) => taken.some(([tx, ty]) => Math.abs(tx - p.x) < 130 && Math.abs(ty - yy) < 28);
    for (const d of [0, -30, 30, -60, 60]) { dy = d; if (!hit(p.y + d)) break; }
    taken.push([p.x, p.y + dy]);
    pin.classList.toggle('left', left);
    pin.style.transform = `translate(${left ? 'calc(-100% + 11px)' : '-11px'}, calc(-50% + ${dy}px))`;
  }
}
MAP?.on('moveend', declutter);
MAP?.on('dragstart', () => { if (st.view === 'home' && st.sheetOpen) setSheet(0); });
// 골목 칸을 눌러도 그 골목이 열린다 (집 화면)
MAP?.on('click', (e) => {
  if (e.originalEvent?.target?.closest?.('.maplibregl-marker')) return;   // 이름표, 카드를 누른 것은 지도 누르기가 아니다
  const hits = BM.pickLights(e.point);
  if (hits.length) return showLight(hits);
  const had = !!card; closeLight();
  if (had || st.view !== 'home') return;
  const f = MAP.queryRenderedFeatures(e.point, { layers: ['alley-fill'] })[0];
  if (f) openAlley(f.properties.id);
});
// 불빛 카드: 불빛을 누르면 그 가게. 가게 정보는 처음 누를 때 한 번만 받는다
const LIGHT = {
  ko: { promise: '약속 가게', not: '약속 전', menu: '메뉴 보기', open: '영업 중', shut: '영업 종료', until: ', {t}까지', opens: ', {t}에 열어요', checked: '팀 확인', nohours: '영업 정보 없음', gnone: 'Google 지도에서 이 가게를 찾지 못했어요', gwait: 'Google 지도에서 영업 여부 확인 중', naver: '네이버 지도', close: '닫기',
    fl: (f) => (f === '지' ? '지하' : /^B\d+$/.test(f) ? `지하 ${f.slice(1)}층` : `${f}층`),
    cats: { pocha: '포차', kbbq: '고기구이', chimaek: '치킨호프', seafood: '해산물', bar: '바', beer: '맥주', live: '라이브 주점', kmeal: '한식', snack: '분식', chinese: '중식', japanese: '일식', western: '양식', world: '세계 음식', cafe: '카페', conv: '편의점', '': '음식점' } },
  en: { promise: 'Promise shop', not: 'Not a promise shop yet', menu: 'See menu', open: 'Open now', shut: 'Closed', until: ', until {t}', opens: ', opens {t}', checked: 'checked by our team', nohours: 'Opening hours unknown', gnone: 'Not found on Google Maps', gwait: 'Checking Google Maps for opening status', naver: 'Naver Map', close: 'Close',
    fl: (f) => (f === '지' ? 'Basement' : /^B\d+$/.test(f) ? f : `${f}F`),
    cats: { pocha: 'Pocha (Korean pub)', kbbq: 'Korean BBQ', chimaek: 'Chicken and beer', seafood: 'Seafood', bar: 'Bar', beer: 'Beer pub', live: 'Live music bar', kmeal: 'Korean', snack: 'Korean street food', chinese: 'Chinese', japanese: 'Japanese', western: 'Western', world: 'World food', cafe: 'Cafe', conv: 'Convenience store', '': 'Restaurant' } },
  ja: { promise: '約束店', not: '未参加', menu: 'メニューを見る', open: '営業中', shut: '営業終了', until: '、{t}まで', opens: '、{t}に開店', checked: 'チーム確認', nohours: '営業情報なし', gnone: 'Googleマップでこの店が見つかりませんでした', gwait: 'Googleマップで営業状況を確認中', naver: 'Naverマップ', close: '閉じる',
    fl: (f) => (f === '지' ? '地下' : /^B\d+$/.test(f) ? `地下${f.slice(1)}階` : `${f}階`),
    cats: { pocha: 'ポチャ（屋台酒場）', kbbq: '焼肉', chimaek: 'チキンとビール', seafood: '海鮮', bar: 'バー', beer: 'ビアパブ', live: 'ライブバー', kmeal: '韓国料理', snack: '粉食（軽食）', chinese: '中華', japanese: '和食', western: '洋食', world: '各国料理', cafe: 'カフェ', conv: 'コンビニ', '': '飲食店' } },
  'zh-CN': { promise: '承诺店铺', not: '尚未加入', menu: '查看菜单', open: '营业中', shut: '已打烊', until: '，至{t}', opens: '，{t}开门', checked: '团队确认', nohours: '暂无营业信息', gnone: '在Google地图上未找到这家店', gwait: '正在通过Google地图确认营业状态', naver: 'Naver地图', close: '关闭',
    fl: (f) => (f === '지' ? '地下' : /^B\d+$/.test(f) ? `地下${f.slice(1)}楼` : `${f}楼`),
    cats: { pocha: '韩式大排档', kbbq: '韩式烤肉', chimaek: '炸鸡啤酒', seafood: '海鲜', bar: '酒吧', beer: '啤酒屋', live: '现场音乐酒吧', kmeal: '韩餐', snack: '韩式小吃', chinese: '中餐', japanese: '日料', western: '西餐', world: '异国料理', cafe: '咖啡馆', conv: '便利店', '': '餐厅' } },
  'zh-TW': { promise: '承諾店家', not: '尚未加入', menu: '查看菜單', open: '營業中', shut: '已打烊', until: '，至{t}', opens: '，{t}開門', checked: '團隊確認', nohours: '暫無營業資訊', gnone: '在Google地圖上找不到這家店', gwait: '正在透過Google地圖確認營業狀態', naver: 'Naver地圖', close: '關閉',
    fl: (f) => (f === '지' ? '地下' : /^B\d+$/.test(f) ? `地下${f.slice(1)}樓` : `${f}樓`),
    cats: { pocha: '韓式路邊攤酒館', kbbq: '韓式烤肉', chimaek: '炸雞啤酒', seafood: '海鮮', bar: '酒吧', beer: '啤酒屋', live: '現場音樂酒吧', kmeal: '韓式料理', snack: '韓式小吃', chinese: '中式料理', japanese: '日式料理', western: '西式料理', world: '異國料理', cafe: '咖啡廳', conv: '便利商店', '': '餐廳' } }
};
let INFO = null, card = null;
// 팀이 직접 확인한 영업시간: 일~토 7칸, 칸마다 [여는 분, 닫는 분] 또는 null(휴무)
let HOURS = {};
const hhmm = (m) => `${String(Math.floor((m % 1440) / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function openState(week) {
  const k = new Date(nowDate().getTime() + 9 * 3600e3), d = k.getUTCDay(), m = k.getUTCHours() * 60 + k.getUTCMinutes();
  const y = week[(d + 6) % 7], t = week[d];
  if (y && y[1] <= y[0] && m < y[1]) return { open: true, until: y[1] };
  if (t) { const c = t[1] <= t[0] ? t[1] + 1440 : t[1]; if (m >= t[0] && m < c) return { open: true, until: t[1] }; if (m < t[0]) return { open: false, next: t[0] }; }
  return { open: false };
}
// 영업시간을 확인한 가게 가운데 지금 영업 중인 곳 수 (확인한 곳이 없으면 null)
// 밤테이블은 21시 이후가 무대다. 확인해 보니 어느 요일에도 21시 전에 닫는 가게, 지도에서 뺀 가게는 불빛을 그리지 않는다
const LATE = 21 * 60;
const offMap = (w) => w === 'gone' || (Array.isArray(w) && !w.some((d) => d && (d[1] <= d[0] || d[1] >= LATE)));
function openCount() { const ws = Object.values(HOURS).filter((w) => Array.isArray(w) && !offMap(w)); return ws.length ? ws.filter((w) => openState(w).open).length : null; }
async function loadHours() {
  try { HOURS = (await j('/api/hours')).rows || {}; } catch { return; }
  if (st.view === 'home') render();
  if (!Object.keys(HOURS).length || !L || !BM) return;
  const rows = (await loadInfo()).rows, states = {};
  rows.forEach((r, i) => { const w = HOURS[r[0]]; if (offMap(w)) states[i] = -1; else if (w) states[i] = openState(w).open ? 1 : 0; });
  BM.setOpen(L, states);
}
function hoursHtml(id, X) {
  const w = HOURS[id]; if (!Array.isArray(w) || offMap(w)) return null;
  const s = openState(w);
  return `<span class="lnight ${s.open ? 'on' : 'off'}"><i></i><b>${esc(s.open ? X.open : X.shut)}</b>${s.open ? esc(X.until.replace('{t}', hhmm(s.until))) : s.next != null ? esc(X.opens.replace('{t}', hhmm(s.next))) : ''}<small>${esc(X.checked)}</small></span>`;
}
async function loadInfo() { if (!INFO) INFO = fetch('/data/lights_info.json').then((r) => r.json()); return INFO; }
function closeLight() { if (card) { card.mk.remove(); card = null; } BM?.setPicked(null); }
function cardHtml(list, k) {
  const X = LIGHT[st.lang] || LIGHT.en;
  const { hit, row: [sid, name, cat, floor, zone], alley } = list[k];
  const hrs = hoursHtml(sid, X);
  const meta = [X.cats[cat] || X.cats[''], floor ? X.fl(floor) : '', zone].filter(Boolean).join(SEP());
  const more = list.length > 1 ? `<span class="lmore">${list.map((x, j) => `<button type="button" data-lk="${j}"${j === k ? ' aria-current="true"' : ''}>${x.alley ? ICON.ok : ''}${esc(x.row[1])}</button>`).join('')}</span>` : '';
  return `<div class="lcard${alley ? ' on' : ''}" role="dialog" aria-label="${esc(name)}">
    <button class="lx" type="button" data-lx aria-label="${esc(X.close)}"><svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="M3 3l6 6M9 3 3 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button>
    <b class="lname">${esc(name)}</b><span class="lmeta">${esc(meta)}</span>
    ${hrs || ''}
    ${hrs ? '' : GKEY ? `<div class="lgoogle" data-g="${k}"><span class="lgwait">${esc(X.gwait)}</span></div>` : `<span class="lnight"><i></i>${esc(X.nohours)}</span>`}
    ${alley ? `<span class="lfoot"><em>${ICON.ok}${esc(X.promise)}</em><button type="button" data-lalley="${esc(alley)}">${esc(X.menu)}</button></span>` : `<span class="lfoot"><span class="lnot">${esc(X.not)}</span></span>`}
    ${more}
  </div>`;
}
// Google Places UI Kit: 영업 중/영업 종료는 Google이 그린 카드 그대로 보여 준다 (우리 서버에 저장하지 않고, 누를 때마다 Google에 묻는다)
let GKEY = null, GM = null;
function gmaps() {
  if (!GM) GM = new Promise((res, rej) => {
    window.__btgm = () => google.maps.importLibrary('places').then(res, rej);
    const sc = document.createElement('script'); sc.async = true; sc.onerror = () => { GM = null; rej(new Error('google')); };
    sc.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GKEY)}&loading=async&language=${encodeURIComponent(st.lang)}&region=KR&callback=__btgm`;
    document.head.appendChild(sc);
  });
  return GM;
}
async function mountGoogle(box, name, lngLat) {
  const X = LIGHT[st.lang] || LIGHT.en;
  const fail = (t) => { if (box.isConnected) box.innerHTML = `<span class="lnight"><i></i>${esc(t)}</span>`; };
  try {
    await gmaps();
    if (!box.isConnected) return;
    const ps = document.createElement('gmp-place-search');
    ps.innerHTML = `<template slot="details-item"><gmp-place-media lightbox-preferred></gmp-place-media><gmp-place-name></gmp-place-name><gmp-place-open-now-status></gmp-place-open-now-status></template>
      <gmp-place-text-search-request max-result-count="1"></gmp-place-text-search-request>
      <gmp-place-attribution light-scheme-color="white" dark-scheme-color="white"></gmp-place-attribution>`;
    const rq = ps.querySelector('gmp-place-text-search-request');
    const timer = setTimeout(() => { if (!ps.dataset.ok) fail(X.nohours); }, 9000);
    ps.addEventListener('gmp-load', () => { clearTimeout(timer); ps.dataset.ok = '1'; if (!ps.places || !ps.places.length) fail(X.gnone); else box.querySelector('.lgwait')?.remove(); });
    ps.addEventListener('gmp-error', () => { clearTimeout(timer); fail(X.nohours); });
    box.appendChild(ps);
    rq.locationBias = { lat: lngLat.lat, lng: lngLat.lng };
    rq.textQuery = name;
  } catch { fail(X.nohours); }
}
async function showLight(hits) {
  const rows = (await loadInfo()).rows;
  // 한 점에 겹친 가게: 약속 가게 먼저, 그다음 밤 영업 가능성 높은 순
  const list = hits.map((hit) => ({ hit, row: rows[hit.i], alley: st.map?.promise?.[rows[hit.i]?.[0]] })).filter((x) => x.row && !offMap(HOURS[x.row[0]]))
    .sort((a, b) => (!!b.alley - !!a.alley) || (b.hit.a - a.hit.a)).slice(0, 6);
  if (!list.length) return;
  const hit = list[0].hit;
  const html = cardHtml(list, 0);
  closeLight();
  const el = document.createElement('div'); el.className = 'mkc'; el.innerHTML = html;
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    if (e.target.closest('[data-lx]')) return closeLight();
    const b = e.target.closest('[data-lalley]'); if (b) { closeLight(); openAlley(b.dataset.lalley); return; }
    const k = e.target.closest('[data-lk]'); if (k) { el.innerHTML = cardHtml(list, +k.dataset.lk); mountG(+k.dataset.lk); }
  });
  const mountG = (i) => { const box = el.querySelector('[data-g]'); if (box) mountGoogle(box, list[i].row[1], list[i].hit.lngLat); };
  card = { mk: new Marker({ element: el, anchor: 'bottom', offset: [0, -14] }).setLngLat(hit.lngLat).addTo(MAP), view: st.view, lang: st.lang };
  BM.setPicked(hit.i);
  mountG(0);
  // 카드가 위쪽 줄이나 화면 가장자리에 걸리면 지도를 그만큼 옮긴다
  requestAnimationFrame(() => {
    const r = el.firstElementChild.getBoundingClientRect(), W = innerWidth;
    const top = $('#homePill').hidden ? $('.topbar').getBoundingClientRect().bottom + 8 : $('#homePill').getBoundingClientRect().bottom + 8;
    const bottom = innerWidth >= 720 ? innerHeight : $('#sheet').getBoundingClientRect().top - 8;
    const left = (innerWidth >= 720 ? 480 : 0) + 8;
    let dx = 0, dy = 0;
    if (r.top < top) dy = r.top - top; else if (r.bottom + 14 > bottom) dy = r.bottom + 14 - bottom;
    if (r.left < left) dx = r.left - left; else if (r.right > W - 8) dx = r.right - (W - 8);
    if (dx || dy) MAP.panBy([dx, dy], { duration: BM.reduce ? 0 : 300 });
  });
}
function pickShop(i) { st.sel = i; render(); document.querySelector(`.shop-row[data-i="${i}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }

// ---------------- 화면 ----------------
const sheet = $('#sheet');
const ICON = {
  back: '<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  ok: '<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m2.5 6.2 2.3 2.3 4.7-5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
const sealChar = (name) => (String(name).match(/[가-힣]/) || [String(name).trim()[0] || '·'])[0];
const won = (n) => (n == null ? '' : '₩' + Number(n).toLocaleString('en-US'));
const walkMin = (m) => Math.max(1, Math.round((m * 1.3) / 75));
const fromVenue = (a) => Math.round(Math.hypot((a.lat - L.venue[1]) * 111000, (a.lng - L.venue[0]) * 88200));

// 이용 안내: 설명 문장은 여기 한곳에 모은다. 화면에는 이름과 숫자만 남긴다
const GUIDE = {
  ko: { btn: '이용 안내', title: '밤테이블 이용 안내', s: [
    ['밤테이블', '성수 골목에 놓인 공용 야장 테이블이에요. 자리에 앉아 주변 약속 가게의 메뉴를 한 화면에서 보고 가게에 주문해요.'],
    ['이용 순서', ['지도에서 빛나는 야장을 골라 예약하고, 길 안내를 따라가요.', '테이블 QR을 찍으면 그 야장 가게들의 메뉴가 나와요.', '주문을 보내면 번호가 나와요. 가게가 그 번호를 확인해요.']],
    ['약속 가게', '해외카드 결제, 영어 메뉴, 1인 주문, 가격 공개를 약속한 가게만 나와요. 약속을 안 지켰다면 가게 칸의 신고 버튼으로 알려 주세요. 구청 담당자가 확인해요.'],
    ['테이블 자리', '테이블은 서울시가 고른 달빛야장 6곳과 밤테이블 제안 골목에 놓여요. 제안 골목은 저녁 장사는 되는데 21시가 넘으면 손님이 빠지는 역 앞 골목이에요. 17~21시 외식 매출은 서울 골목상권 상위 1/3인데, 21시 이후 매출 비중은 중간보다 낮은 곳이에요. 달빛야장이 없는 구마다 한 곳씩 골랐어요. 자료: 서울시 상권분석서비스 추정매출 2025.'],
    ['테이블 수', '자리는 약속을 지킨 골목에만 나와요. 매주 손님 이용 40점, 이웃 35점, 가게 약속 25점으로 골목 점수를 매겨요. 이웃 점수는 S-DoT 밤 소음으로 자동으로 매기고, 주민 소음 신고 1건마다 2점이 깎여요. 80점 이상이면 다음 주 테이블 2개와 마감 30분이 늘고, 60점 미만이면 그만큼 줄어요.'],
    ['지도의 빛', '지도에서 빛나는 곳은 야장 19곳이에요. 상상플래닛 대회장, 성수 시범 골목 2곳, 서울 달빛야장 6곳, 밤테이블 제안 골목 10곳이에요. 빛이 클수록 지금 활기가 있어요. 활기에는 최근 90분 테이블 QR, 성수카페거리 실시간 혼잡도(서울시 도시데이터), 동네 밤 소음(S-DoT)이 들어가요. "시연 기록"이 붙은 곳은 시연용 밝기예요. 대회장과 시범 골목은 이름 아래에 남은 테이블이 나와요. 배정된 테이블에서 최근 90분 동안 QR로 앉은 테이블을 빼고, 사장님이 좌석 상태를 눌렀으면 그 값을 써요. 만석이어도 빛을 줄이지 않고 만석이라고 적어요.'],
    ['귀가', '테이블에서 주문을 보내면 귀가 버튼이 생겨요. 역을 고르면 위쪽 줄에 가까운 역의 막차와 출발할 시각이 나와요. 막차가 끊기면 심야버스를 알려 줘요.'],
    ['개인 정보', '이름과 연락처는 받지 않아요. 길 안내를 누르면 길을 찾으려고 지금 위치를 약 10m 단위로 줄여 경로 서버에 보내고, 저장하지 않아요.']] },
  en: { btn: 'How it works', title: 'How Bam Table works', s: [
    ['Bam Table', 'Shared night tables set out in Seongsu alleys. Sit down, see every menu from the promise shops nearby on one screen, and order at the shop.'],
    ['Step by step', ['Pick a glowing spot on the map, book a table and follow the directions.', 'Scan the QR on your table to see the menus of that spot’s shops.', 'Send your order and you get a number. The shop checks it.']],
    ['Promise shops', 'Only shops that promise foreign cards, an English menu, single portions and shown prices are listed. If a shop breaks a promise, tell us with the report button on its row. The district team checks every report.'],
    ['Where the tables are', 'Tables go to the six Seoul Moonlight Outdoor Dining streets chosen by the city and to alleys proposed by Bam Table. Proposed alleys sit by subway exits. They are busy at dinner but empty out after 9pm. Their 5 to 9pm restaurant sales are in the top third of Seoul alleys, while their share after 9pm is below the median. We pick one in each district that has no Moonlight street yet. Data: Seoul commercial district sales estimates, 2025.'],
    ['Tables', 'Tables go only to alleys that keep their promises. Each week an alley is scored out of 100: guest visits 40, neighbours 35, shop promises 25. The neighbour score comes from S-DoT night-noise readings, and each noise report from a resident takes off 2 points. At 80 or more it gets 2 more tables and closes 30 minutes later next week; below 60 it loses the same.'],
    ['Lights on the map', 'Nineteen spots glow on the map: the Sangsang Planet venue, 2 Seongsu pilot alleys, 6 Seoul Moonlight Outdoor Dining streets and 10 Bam Table picks. A bigger glow means a livelier spot right now. Activity combines table QR scans from the last 90 minutes, Seoul live crowd data for Seongsu Cafe Street and night-noise records (S-DoT). Spots marked "Demo records" use demo brightness. At the venue and the pilot alleys, the line under the name is free tables: assigned tables minus tables scanned in the last 90 minutes, corrected by seat buttons the shops press. A full spot is not dimmed; it says Full.'],
    ['Getting home', 'Once you send an order from your table, a Getting home button appears. Pick a station and the bar at the top shows the last train from the nearest station and when to leave. After the last train, it shows the night bus.'],
    ['Privacy', 'We never ask for your name or contact details. When you tap Directions, your location, rounded to about 10 m, goes to a routing server to find the way. We do not store it.']] },
  ja: { btn: '使い方', title: 'パムテーブルの使い方', s: [
    ['パムテーブル', '聖水の路地に置かれた共用の屋外テーブルです。席に座り、周りの約束店のメニューを一画面で見て、お店で注文します。'],
    ['使い方', ['地図で光っている屋外席を選んで予約し、道案内に沿って行きます。', 'テーブルのQRを読み取ると、その屋外席のお店のメニューが出ます。', '注文を送ると番号が出ます。お店がその番号を確認します。']],
    ['約束店', '海外カード、英語メニュー、1人前の注文、価格表示を約束したお店だけが出ます。約束が守られていなければ、お店の欄の報告ボタンで知らせてください。区の担当者が確認します。'],
    ['テーブルの場所', 'ソウル市が選んだ月明かり屋外席6か所と、パムテーブルが提案する路地にテーブルを置きます。提案の路地は、夕食どきはにぎわうのに21時を過ぎると客足が引く駅前の路地です。17〜21時の外食売上がソウルの路地商圏の上位1/3で、21時以降の売上の割合が中央値より低い路地を、月明かり屋外席のない区から1か所ずつ選んでいます。データ：ソウル市商圏分析サービス推計売上2025年。'],
    ['テーブル数', '席は約束を守った路地にだけ出ます。毎週、お客さんの利用40点、近隣35点、お店の約束25点で路地を採点します。近隣の点数はS-DoTの夜の騒音で自動的に決まり、住民の騒音報告1件ごとに2点引かれます。80点以上なら翌週テーブルが2卓増え、閉店が30分遅くなります。60点未満なら同じだけ減ります。'],
    ['地図の光', '地図で光るのは屋外席19か所です。サンサンプラネットの会場、聖水の試行路地2か所、ソウル月明かり屋外席6か所、パムテーブル提案の路地10か所です。光が大きいほど今にぎわっています。直近90分のテーブルQR、ソウル市リアルタイム都市データの混雑度（聖水カフェ通り）、夜の騒音記録（S-DoT）を合わせて決めます。「実演用の記録」と出る所は実演用の明るさです。会場と試行路地では、名前の下に空きテーブルが出ます。割り当てテーブルから直近90分にQRで座ったテーブルを引き、お店が押した座席状況があればそれで補正します。満席でも暗くせず「満席」と表示します。'],
    ['帰り道', 'テーブルから注文を送ると帰り道ボタンが出ます。駅を選ぶと上の帯に最寄り駅の終電と出発時刻が出ます。終電後は深夜バスを案内します。'],
    ['個人情報', '名前と連絡先はいただきません。道案内を押すと、道を探すために現在地を約10m単位に丸めて経路サーバーに送り、保存はしません。']] },
  'zh-CN': { btn: '使用说明', title: '夜桌使用说明', s: [
    ['夜桌', '摆在圣水小巷里的公共夜间餐桌。坐下后，可在一个画面里看到附近承诺店铺的全部菜单，再到店里点餐。'],
    ['使用步骤', ['在地图上选一个发光的夜桌，预订后按导航过去。', '扫描桌上的二维码，就能看到那里店铺的菜单。', '发送订单后会出现号码，店家会确认这个号码。']],
    ['承诺店铺', '只列出承诺可用境外银行卡、提供英文菜单、可点一人份、明码标价的店铺。如果店铺没有遵守承诺，请用该店一栏的举报按钮告诉我们，区政府负责人会核实。'],
    ['餐桌位置', '餐桌摆在首尔市选定的6处月光露天餐座，以及夜桌提议的小巷。提议的小巷靠近地铁出口，晚餐时段热闹，过了21点客人就散去：17至21点的餐饮营业额位于首尔小巷商圈前1/3，21点以后的营业额占比低于中位数，并在还没有月光露天餐座的区里各选一处。资料：首尔市商圈分析服务2025年推估营业额。'],
    ['餐桌数量', '只有遵守承诺的小巷才会摆出餐桌。每周按顾客使用40分、周边居民35分、店铺履约25分给小巷打分。居民分数由S-DoT夜间噪音自动计算，居民每举报一次噪音扣2分。80分以上，下周餐桌加2张、收摊推迟30分钟；低于60分则同样减少。'],
    ['地图上的光', '地图上发光的是19处夜桌：相相星球会场、圣水2条试点小巷、6处首尔月光露天餐座和10条夜桌提议的小巷。光越大，现在越热闹。热闹程度综合近90分钟的餐桌二维码、首尔实时城市数据的拥挤度（圣水咖啡街）和夜间噪音记录（S-DoT）。标有“演示记录”的地方用的是演示亮度。会场和试点小巷的名字下方是空桌数：分配的餐桌减去近90分钟扫码入座的餐桌，如有店家按下的座位状态则以此校正。满座时不会变暗，而是显示“满座”。'],
    ['回家', '在餐桌发送订单后会出现回家按钮。选好车站后，顶部一栏显示最近车站的末班车和应出发的时间。末班车结束后会提示深夜巴士。'],
    ['个人信息', '我们不收集姓名或联系方式。点击导航时，会把当前位置精确到约10米后发送给路线服务器查找路线，不会保存。']] },
  'zh-TW': { btn: '使用說明', title: '夜桌使用說明', s: [
    ['夜桌', '擺在聖水巷弄裡的公共夜間餐桌。坐下後，可在一個畫面裡看到附近承諾店家的全部菜單，再到店裡點餐。'],
    ['使用步驟', ['在地圖上選一個發光的夜桌，預訂後依導航過去。', '掃描桌上的QR碼，就能看到那裡店家的菜單。', '送出訂單後會出現號碼，店家會確認這個號碼。']],
    ['承諾店家', '只列出承諾可用海外信用卡、提供英文菜單、可點一人份、明碼標價的店家。如果店家沒有遵守承諾，請用該店一欄的檢舉按鈕告訴我們，區公所承辦人會確認。'],
    ['餐桌位置', '餐桌擺在首爾市選定的6處月光露天餐座，以及夜桌提議的巷弄。提議的巷弄靠近捷運出口，晚餐時段熱鬧，過了21點客人就散去：17至21點的餐飲營業額位於首爾巷弄商圈前1/3，21點以後的營業額占比低於中位數，並在還沒有月光露天餐座的區裡各選一處。資料：首爾市商圈分析服務2025年推估營業額。'],
    ['餐桌數量', '只有遵守承諾的巷弄才會擺出餐桌。每週依顧客使用40分、周邊居民35分、店家履約25分為巷弄評分。居民分數由S-DoT夜間噪音自動計算，居民每檢舉一次噪音扣2分。80分以上，下週餐桌加2張、收攤延後30分鐘；低於60分則同樣減少。'],
    ['地圖上的光', '地圖上發光的是19處夜桌：相相星球會場、聖水2條試行巷弄、6處首爾月光露天餐座和10條夜桌提議的巷弄。光越大，現在越熱鬧。熱鬧程度綜合近90分鐘的餐桌QR碼、首爾即時城市數據的擁擠度（聖水咖啡街）和夜間噪音紀錄（S-DoT）。標有「示範紀錄」的地方用的是示範亮度。會場和試行巷弄的名字下方是空桌數：分配的餐桌減去近90分鐘掃碼入座的餐桌，如有店家按下的座位狀態則以此校正。客滿時不會變暗，而是顯示「客滿」。'],
    ['回家', '在餐桌送出訂單後會出現回家按鈕。選好車站後，上方一欄顯示最近車站的末班車和該出發的時間。末班車結束後會提示深夜公車。'],
    ['個人資料', '我們不蒐集姓名或聯絡方式。點選導航時，會把目前位置精確到約10公尺後傳送給路線伺服器查找路線，不會儲存。']] }
};
const G = () => GUIDE[st.lang] || GUIDE.en;
// 기성 앱 문법 (네이버 지도 장소 카드, 캐치테이블 목록, 야놀자·여기어때 쿠폰). 사람이 쓴 5개 언어
const UI2 = {
  ko: { on: '운영 중', until: '{t} 종료', pre: '운영 전', starts: '{t} 시작', done: '오늘 운영 끝', route: '길찾기', home: '귀가', share: '공유', guide: '안내',
    cp: '밤테이블 주문 번호', valid: '오늘 {t}까지', left: '마감까지 {d}', hm: '{h}시간 {m}분', mm: '{m}분', stamps: '도장 {n}', copied: '주소를 복사했어요', rideOn: '{s} 막차 안내를 켰어요', rideOff: '귀가 안내를 껐어요',
    lively: '북적이는 곳', calm: '조용한 곳', nomood: '아직 평가가 충분히 모인 골목이 없어요',
    all: '전체', near: '성수', dalbit: '달빛야장', prop: '제안 골목', recenter: '내 위치로', tag: { demo: '본선 대회장', pilot: '시범 골목', dalbit: '서울 달빛야장', proposed: '밤테이블 제안' } },
  en: { on: 'Open now', until: 'until {t}', pre: 'Not open yet', starts: 'opens {t}', done: 'Closed for tonight', route: 'Directions', home: 'Get home', share: 'Share', guide: 'Guide',
    cp: 'Bam Table order number', valid: 'Valid today until {t}', left: '{d} left', hm: '{h}h {m}m', mm: '{m} min', stamps: '{n} stamps', copied: 'Link copied', rideOn: 'Last-train alerts on for {s}', rideOff: 'Getting-home alerts off',
    lively: 'Lively', calm: 'Quiet', nomood: 'No alley has enough ratings yet',
    all: 'All', near: 'Seongsu', dalbit: 'Moonlight', prop: 'Our picks', recenter: 'My location', tag: { demo: 'Final venue', pilot: 'Pilot alley', dalbit: 'Seoul Moonlight Outdoor Dining', proposed: 'Bam Table pick' } },
  ja: { on: '営業中', until: '{t}まで', pre: '営業前', starts: '{t}から', done: '本日の営業終了', route: '道案内', home: '帰り道', share: '共有', guide: '案内',
    cp: 'パムテーブル注文番号', valid: '本日{t}まで有効', left: '終了まで{d}', hm: '{h}時間{m}分', mm: '{m}分', stamps: 'スタンプ{n}', copied: 'リンクをコピーしました', rideOn: '{s}の終電案内をオンにしました', rideOff: '帰り道の案内をオフにしました',
    lively: 'にぎやか', calm: '静か', nomood: '評価が十分に集まった路地はまだありません',
    all: 'すべて', near: '聖水', dalbit: '月明かり', prop: '提案の路地', recenter: '現在地へ', tag: { demo: '本選会場', pilot: '試行路地', dalbit: 'ソウル月明かり屋外席', proposed: 'パムテーブル提案' } },
  'zh-CN': { on: '营业中', until: '至{t}', pre: '尚未开始', starts: '{t}开始', done: '今日已结束', route: '路线', home: '回家', share: '分享', guide: '说明',
    cp: '夜桌点餐号码', valid: '今天{t}前有效', left: '距结束{d}', hm: '{h}小时{m}分', mm: '{m}分钟', stamps: '印章{n}', copied: '已复制链接', rideOn: '已开启{s}末班车提示', rideOff: '已关闭回家提示',
    lively: '热闹', calm: '安静', nomood: '还没有评价足够的小巷',
    all: '全部', near: '圣水', dalbit: '月光露天座', prop: '提议小巷', recenter: '我的位置', tag: { demo: '决赛会场', pilot: '试点小巷', dalbit: '首尔月光露天餐座', proposed: '夜桌提议' } },
  'zh-TW': { on: '營業中', until: '至{t}', pre: '尚未開始', starts: '{t}開始', done: '今日已結束', route: '路線', home: '回家', share: '分享', guide: '說明',
    cp: '夜桌點餐號碼', valid: '今天{t}前有效', left: '距結束{d}', hm: '{h}小時{m}分', mm: '{m}分鐘', stamps: '印章{n}', copied: '已複製連結', rideOn: '已開啟{s}末班車提示', rideOff: '已關閉回家提示',
    lively: '熱鬧', calm: '安靜', nomood: '還沒有評價足夠的巷弄',
    all: '全部', near: '聖水', dalbit: '月光露天座', prop: '提議巷弄', recenter: '我的位置', tag: { demo: '決賽會場', pilot: '試行巷弄', dalbit: '首爾月光露天餐座', proposed: '夜桌提議' } }
};
const U = (k, v) => { let t = (UI2[st.lang] || UI2.en)[k]; for (const [a, b] of Object.entries(v || {})) t = t.replace('{' + a + '}', b); return t; };
const tagOf = (role) => (UI2[st.lang] || UI2.en).tag[role] || '';
// 운영 상태 (한국 시간). 마감이 자정을 넘기는 골목도 센다
const toMin = (hhmm) => { const [h, m] = String(hhmm || '0:0').split(':').map(Number); return h * 60 + m; };
// 12/19 은수 "싹다 운영중으로": 시연 동안 손님 화면의 모든 야장은 운영 중으로 본다 (서버 /api/now 의 open 도 같다)
const ALL_OPEN = true;
function statusOf(a, real = false) {
  if (ALL_OPEN && !real) return { k: 'on', text: `${U('on')}${SEP()}${U('until', { t: a.close_at })}`, left: 240 };
  const d = nowDate(), k = new Date(d.getTime() + 9 * 3600e3), now = k.getUTCHours() * 60 + k.getUTCMinutes();
  let o = toMin(a.open_at), c = toMin(a.close_at); if (c <= o) c += 1440;
  const n = now < o && now + 1440 < c ? now + 1440 : now;
  if (n >= o && n < c) { const left = c - n; return { k: 'on', text: `${U('on')}${SEP()}${U('until', { t: a.close_at })}`, left }; }
  if (n < o) return { k: 'pre', text: `${U('pre')}${SEP()}${U('starts', { t: a.open_at })}` };
  return { k: 'done', text: U('done') };
}
const dur = (m) => (m >= 60 ? U('hm', { h: Math.floor(m / 60), m: m % 60 }) : U('mm', { m }));
const naverUrl = (q) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`;
const IC = {
  route: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 1.8 16.2 9 9 16.2 1.8 9z" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/><path d="M6.4 10.4V8.6c0-.6.4-1 1-1h3.6m-1.6-1.6L11 7.6 9.4 9.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  home: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="4" y="2.2" width="10" height="10.5" rx="2.4" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M4 8h10M6.8 15.6l-1.1 1.2M11.2 15.6l1.1 1.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/><circle cx="6.8" cy="10.4" r=".9" fill="currentColor"/><circle cx="11.2" cy="10.4" r=".9" fill="currentColor"/></svg>',
  share: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M9 2.4v8.4M5.8 5.4 9 2.2l3.2 3.2M4.2 8.6v5.6c0 .8.6 1.4 1.4 1.4h6.8c.8 0 1.4-.6 1.4-1.4V8.6" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  guide: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="7" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M9 8.2v4.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="9" cy="5.6" r="1" fill="currentColor"/></svg>',
  target: '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><circle cx="9" cy="9" r="5.2" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="9" cy="9" r="1.8" fill="currentColor"/><path d="M9 1.5v2.2M9 14.3v2.2M1.5 9h2.2M14.3 9h2.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>'
};
// 화면 아래 짧은 알림 (2.4초)
function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); $('#app').appendChild(t); }
  t.textContent = msg; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2400);
}
async function shareAlley(a) {
  const url = `${location.origin}/?a=${encodeURIComponent(a.id)}`;
  try { if (navigator.share) { await navigator.share({ title: `밤테이블 ${nameOf(a)}`, url }); return; } } catch { return; }
  try { await navigator.clipboard.writeText(url); toast(U('copied')); } catch { toast(url); }
}
// 지도 위 칩 (네이버 지도 검색창 아래 칩 줄처럼)과 대회장으로 돌아가는 단추
function chips() {
  let el = $('#chips');
  if (!el) {
    el = document.createElement('nav'); el.id = 'chips'; el.className = 'mchips';
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-chip]'); if (!b) return;
      const k = b.dataset.chip;
      if (k === 'hold') return openMine();
      if (MOODS.includes(k) && !st.map?.alleys.some((a) => a.mood === k)) return toast(U('nomood'));
      st.focus = k; chips(); syncMap(); fitAll(k);
    });
    $('.topbar').after(el);
    const f = document.createElement('button'); f.id = 'recenter'; f.className = 'fab chrome'; f.type = 'button'; f.innerHTML = IC.target;
    f.addEventListener('click', goMe);
    $('#app').appendChild(f);
    // 데모판 테스트용: 다른 화면으로 바로 넘어가기
    const d = document.createElement('details'); d.id = 'modes'; d.innerHTML = '<summary>테스트</summary><nav><a href="/s/">사장님 화면</a><a href="/s/apply/">사장님 참여 신청</a><a href="/ops/">서울시 관제탑</a><a href="/?t=DEMO.7">7번 테이블에 앉기</a></nav>';
    $('#app').appendChild(d);
  }
  const cur = st.focus || 'near';
  el.innerHTML = ['all', 'near', 'dalbit'].map((k) => `<button type="button" data-chip="${k}" aria-pressed="${k === cur}">${k === 'dalbit' ? ROLE_ICON.dalbit : ''}${esc(U(k))}</button>`).join('')
    + `<button type="button" data-chip="hold" class="chip-hold${myHold() ? ' has' : ''}">${esc(N('tab'))}${myHold() ? '<i aria-hidden="true"></i>' : ''}</button>`;   // 제안 골목 칩 대신 내 예약 (12/19 은수)
  $('#recenter').setAttribute('aria-label', U('recenter'));
}

// 귀가 안내, QR 첫 화면, 범례, 제안 골목 카드 (사람이 쓴 5개 언어)
const EXTRA = {
  ko: { tour: '3분 체험', gomap: '지도 보기', ride: '귀가 안내', pick: '어느 역에서 타나요?', only: '지금은 성수 일대 역만 안내해요. 다른 골목의 역은 막차 시간표를 넣는 대로 늘어나요.', off: '귀가 안내 끄기',
    stn: (t) => `${t.station_ko}역`, toward: (t) => `${t.to_ko} 방향`, line: '{n}호선', walkv: '대회장에서 걸어서 {n}분', busl: '막차 뒤에는 심야버스 {r} ({h})',
    s_pay: '계산하기', s_how: '평가를 남기면 야장 스탬프 1개. 서로 다른 야장 3곳을 모으면 야장 성향 캐릭터 굿즈로 바꿔요.', s_got: '야장 스탬프 {n}/3', s_full: '스탬프 3개를 모았어요. 굿즈 교환 대상이에요 (시연이라 실제 교환은 없어요).', s_wait: '가게가 번호 {c}를 확인하면 평가하고 스탬프를 받을 수 있어요.', o_send: '주문 보내기 ({n}개)', o_sum: '합계 {p}', o_pay: '결제는 자리에서 해요. 이름이나 연락처는 받지 않아요.', o_done: '주문을 보냈어요', o_code: '가게가 번호 {c}로 확인해요. 결제는 자리에서.', o_ride: '귀가와 막차 안내 보기', o_plus: '{s} 하나 더', o_minus: '{s} 하나 빼기', o_fail: '주문을 보내지 못했어요', lang: '언어', cancel: '취소', busy: '최근 3시간 {n}팀 이용', stamped: '도장이 찍혔어요: {s}', lpg: '손님', lpn: '이웃', lpp: '약속', lscore: '이번 주 골목 점수 {s}', lnext: '다음 주 테이블 {a} → {b}개, {c} 마감', lhow: '손님 이용, 이웃 소음, 가게 약속으로 매주 다시 정해요', recruit: '약속 가게 모집 중', ng_t: '공연 끝났죠? 지금 갈 달빛야장', ng_actnow: '지금 활기', q_ph: '야장 찾기', q_none: '찾는 야장이나 가게가 없어요', ng_chn: '손님 평가 {n}개로 정해진 유형', st_go: '길 안내', st_qr: 'QR 앉기', st_ok: '가게 확인', st_rate: '평가', st_seat: '이 야장 자리', ng_qrp: 'QR 앉기 {n}', ng_cityp: '서울시 혼잡도 {n}', ng_sdotp: '밤 소음 S-DoT {n}', ng_seats: '자리', ng_calc: '배정 {t} − 최근 90분 앉음 {s}', ng_own: '사장님 보정 {n}곳', ng_shops: '테이블을 내놓은 가게 {n}곳', ng_noshops: '아직 테이블을 내놓은 가게가 없어요', ng_sub: '{t} 기준', ng_act: '활기', ng_free: '여유 테이블 {n}', ng_few: '임박 테이블 {n}', ng_go: '{i}번 {s} 자리 잡기', ng_busy: '북적', ng_some: '손님 있음', ng_quiet: '아직 오늘 밤 기록이 없어요. 남은 테이블과 거리 순이에요.', ng_how: '활기 = 테이블 QR, 서울시 혼잡도, 밤 소음 기록', ng_light: '지도의 빛이 밝을수록 지금 활기 있는 야장이에요.', h_demo: '시연 화면이에요. 실제로 예약되지 않고, 이름이나 연락처는 받지 않아요.', h_n: '몇 명이에요?', h_when: '언제 도착해요?', h_10: '10분 안', h_30: '30분 안', h_go: '자리 잡기', h_ok: '자리를 잡아 두었어요: {p}, {w}', h_okn: '시연 기록이에요. 도착하면 테이블 QR을 찍어 주세요.', h_route: '길 안내 열기', h_close: '닫기', h_p: ['1명', '2명', '3명', '4명 이상'], ng_left: '남은 테이블 {f}/{t}', ng_qr: '도착하면 테이블 QR을 찍어 주세요.', ng_full: '만석', ng_cw: '손님 평가 {m}개가 더 모이면 이 야장의 캐릭터가 생겨요', nowtables: '오늘 밤 테이블 {n}개', nowshops: '약속 가게 {n}곳', nowopen: '지금 영업 중 {n}곳', go: '메뉴 보기', cnt: '{n}곳', lg_pilot: '성수 시범 골목', lg_dalbit: '서울 달빛야장', lg_prop: '밤테이블 제안',
    why_d: '서울시가 키우는 밤 골목이에요. 늦게까지 머물 수 있게 거리와 조명, 화장실을 정비하고, 상인과 주민이 함께 정한 운영 수칙을 지켜요.', why_p: '저녁 장사는 되는데 21시가 넘으면 손님이 빠지는 골목이라 밤테이블이 제안해요.', why_s: '저녁 장사는 되는데 21시가 넘으면 손님이 빠지는 성수 골목이라, 밤테이블이 먼저 테이블을 놓아 보는 시범 골목이에요.', night_l: '21시 이후 외식 매출 비중', rank_p: '서울 골목상권 중간보다 낮음 (8.5~15.7%)', shops_l: '골목 음식점', shops_v: '{n}곳', join: '가게 참여', src: '서울시 상권분석서비스 추정매출 2025, 소상공인 상가정보 2026.9' },
  en: { tour: '3-minute tour', gomap: 'See the map', ride: 'Getting home', pick: 'Which station will you take?', only: 'Only stations around Seongsu for now. More stations will follow as we add their last-train timetables.', off: 'Turn off', 
    stn: (t) => `${t.station} Stn.`, toward: (t) => `toward ${t.to}`, line: 'Line {n}', walkv: '{n} min walk from the venue', busl: 'After the last train: night bus {r} ({h})',
    s_pay: 'Pay and leave', s_how: 'Rate this spot and get 1 stamp. Stamps from 3 different spots trade for a character goodie.', s_got: 'Spot stamps {n}/3', s_full: '3 stamps collected. You can trade them for a goodie (demo, so no real trade).', s_wait: 'Once the shop checks number {c}, you can rate and get a stamp.', o_send: 'Send order ({n} items)', o_send1: 'Send order (1 item)', o_sum: 'Total {p}', o_pay: 'Pay at the shop. No name or contact needed.', o_done: 'Order sent', o_code: 'The shop checks it with number {c}. Pay at the shop.', o_ride: 'Getting home and last trains', o_plus: 'One more {s}', o_minus: 'One less {s}', o_fail: 'Couldn’t send the order', lang: 'Language', cancel: 'Cancel', busy: '{n} groups in the last 3 hours', busy1: '1 group in the last 3 hours', nowtables1: '1 table tonight', nowshops1: '1 promise shop', cnt1: '1 alley', stamped: 'Stamped: {s}', lpg: 'Guests', lpn: 'Neighbours', lpp: 'Promises', lscore: 'Alley score this week {s}', lnext: 'Next week {a} → {b} tables, closing {c}', lhow: 'Reset every week from guest visits, neighbourhood noise and shop promises', recruit: 'Signing up shops', ng_t: 'Show over? Where to now', ng_actnow: 'Activity now', q_ph: 'Search', q_none: 'No spot or shop by that name', ng_chn: 'Type set by {n} guest ratings', st_go: 'Find it', st_qr: 'Scan QR', st_ok: 'Shop check', st_rate: 'Rate', st_seat: 'Tables here', ng_qrp: 'Table QR {n}', ng_cityp: 'Seoul crowd data {n}', ng_sdotp: 'Night noise S-DoT {n}', ng_seats: 'Tables', ng_calc: '{t} assigned − {s} taken in the last 90 min', ng_own: 'corrected by {n} shops', ng_shops: '{n} shops share these tables', ng_noshops: 'No shops have joined these tables yet', ng_sub: 'As of {t}', ng_act: 'Activity', ng_free: '{n} tables free', ng_few: 'Only {n} left', ng_go: 'Hold a table at #{i} {s}', ng_busy: 'Busy', ng_some: 'Some guests', ng_quiet: 'Nothing recorded yet tonight. Sorted by free tables and distance.', ng_how: 'Activity = table QR scans, Seoul crowd data, night noise', ng_light: 'The brighter a light on the map, the livelier that spot is right now.', h_demo: 'Demo only. Nothing is actually booked, and we ask for no name or contact.', h_n: 'How many?', h_when: 'When will you get there?', h_10: 'Within 10 min', h_30: 'Within 30 min', h_go: 'Hold a table', h_ok: 'Table held: {p}, {w}', h_okn: 'Demo record. Scan the table QR when you arrive.', h_route: 'Open directions', h_close: 'Close', h_p: ['1 person', '2 people', '3 people', '4 or more'], ng_left: '{f} of {t} tables free', ng_qr: 'When you arrive, scan the QR on your table.', ng_full: 'Full', ng_cw: '{m} more guest ratings and this spot gets its character', nowtables: '{n} tables tonight', nowshops: '{n} promise shops', nowopen: '{n} open now', go: 'See the menu', cnt: '{n} alleys', lg_pilot: 'Seongsu pilots', lg_dalbit: 'Seoul Moonlight Outdoor Dining', lg_prop: 'Bam Table picks',
    why_d: 'A night street backed by the City of Seoul. The city is upgrading its walkways, lighting and restrooms so you can stay late, and merchants and residents keep house rules they agreed on together.', why_p: 'Busy at dinner but quiet after 9pm, so Bam Table proposes tables here.', why_s: 'A Seongsu alley that is busy at dinner but quiet after 9pm, so Bam Table pilots its tables here first.', night_l: 'Restaurant sales after 9pm', rank_p: 'Below the Seoul alley median (8.5 to 15.7%)', shops_l: 'Restaurants in this alley', shops_v: '{n}', join: 'Join as a shop', src: 'Seoul commercial district sales estimates 2025, SEMAS store data 2026.9' },
  ja: { tour: '3分体験', gomap: '地図を見る', ride: '帰り道', pick: 'どの駅から乗りますか？', only: '今は聖水周辺の駅だけです。ほかの路地の駅は終電の時刻表を入れしだい増えます。', off: '帰り道の案内をオフ',
    stn: (t) => `${t.station}駅`, toward: (t) => `${t.to}方面`, line: '{n}号線', walkv: '会場から徒歩{n}分', busl: '終電のあとは深夜バス {r}（{h}）',
    s_pay: 'お会計', s_how: '評価するとスタンプ1つ。違う屋外席3か所でキャラクターグッズと交換できます。', s_got: 'スタンプ {n}/3', s_full: 'スタンプが3つたまりました。グッズと交換できます（デモのため実際の交換はありません）。', s_wait: 'お店が番号{c}を確認すると、評価してスタンプがもらえます。', o_send: '注文を送る（{n}点）', o_sum: '合計 {p}', o_pay: 'お支払いはお店で。名前や連絡先は要りません。', o_done: '注文を送りました', o_code: 'お店が番号{c}で確認します。お支払いはお店で。', o_ride: '帰り道と終電を見る', o_plus: '{s}を1つ追加', o_minus: '{s}を1つ減らす', o_fail: '注文を送れませんでした', lang: '言語', cancel: 'キャンセル', busy: '直近3時間で{n}組が利用', stamped: 'スタンプが押されました：{s}', lpg: '客', lpn: '住民', lpp: '約束', lscore: '今週の路地スコア {s}', lnext: '来週のテーブル {a} → {b}卓、{c}まで', lhow: '利用、近隣の騒音、店の約束で毎週決め直します', recruit: '約束店を募集中', ng_t: '公演のあとに、今行ける屋外席', ng_actnow: '今のにぎわい', q_ph: '検索', q_none: '該当する屋外席や店はありません', ng_chn: 'お客さんの評価{n}件で決まったタイプ', st_go: '道案内', st_qr: 'QRで着席', st_ok: '店の確認', st_rate: '評価', st_seat: 'この屋外席', ng_qrp: 'テーブルQR {n}', ng_cityp: 'ソウル市の混雑度 {n}', ng_sdotp: '夜の騒音 S-DoT {n}', ng_seats: '席', ng_calc: '配置{t} − 直近90分の利用{s}', ng_own: '店主の補正 {n}軒', ng_shops: 'テーブルを出している店 {n}軒', ng_noshops: 'まだ参加している店はありません', ng_sub: '{t}時点', ng_act: 'にぎわい', ng_free: '空き{n}卓', ng_few: '残り{n}卓', ng_go: '{i}番 {s}の席を確保', ng_busy: 'にぎわい', ng_some: 'お客さんあり', ng_quiet: '今夜はまだ記録がありません。空きテーブルと距離の順です。', ng_how: 'にぎわい = テーブルQR、ソウル市の混雑度、夜の騒音記録', ng_light: '地図の光が明るいほど、今にぎわっている屋外席です。', h_demo: 'デモ画面です。実際には予約されず、名前や連絡先も受け取りません。', h_n: '何人ですか？', h_when: 'いつ着きますか？', h_10: '10分以内', h_30: '30分以内', h_go: '席を確保', h_ok: '席を確保しました：{p}、{w}', h_okn: 'デモ記録です。着いたらテーブルのQRを読み取ってください。', h_route: '道案内を開く', h_close: '閉じる', h_p: ['1人', '2人', '3人', '4人以上'], ng_left: '空きテーブル {f}/{t}', ng_qr: '着いたらテーブルのQRを読み取ってください。', ng_full: '満席', ng_cw: 'あと{m}件の評価でこの屋台席のキャラクターが決まります', nowtables: '今夜のテーブル{n}卓', nowshops: '約束店{n}軒', nowopen: '営業中{n}軒', go: 'メニューを見る', cnt: '{n}か所', lg_pilot: '聖水の試行路地', lg_dalbit: 'ソウル月明かり屋外席', lg_prop: 'パムテーブル提案',
    why_d: 'ソウル市が育てる夜の路地です。遅くまで過ごせるよう道や照明、トイレを整え、店と住民が一緒に決めた運営ルールを守ります。', why_p: '夕食どきはにぎわうのに21時を過ぎると客足が引く路地なので、パムテーブルが提案しています。', why_s: '夕食どきはにぎわうのに21時を過ぎると客足が引く聖水の路地なので、パムテーブルが先にテーブルを置いてみる試行路地です。', night_l: '21時以降の外食売上の割合', rank_p: 'ソウルの路地商圏の中央値より低い（8.5〜15.7%）', shops_l: '路地の飲食店', shops_v: '{n}軒', join: 'お店として参加', src: 'ソウル市商圏分析サービス推計売上2025年、小商工人商圏情報2026年9月' },
  'zh-CN': { tour: '3分钟体验', gomap: '查看地图', ride: '回家', pick: '您从哪个车站上车？', only: '目前只提供圣水一带的车站。其他小巷的车站会随着末班车时刻表的加入而增加。', off: '关闭回家提示',
    stn: (t) => `${t.station}站`, toward: (t) => `开往${t.to}`, line: '{n}号线', walkv: '从会场步行{n}分钟', busl: '末班车之后：深夜巴士 {r}（{h}）',
    s_pay: '结账', s_how: '评价后得1枚印章。集齐3处不同夜桌的印章，可换角色周边。', s_got: '印章 {n}/3', s_full: '已集齐3枚印章，可换周边（演示版不实际兑换）。', s_wait: '店家确认号码{c}后，就能评价并获得印章。', o_send: '发送订单（{n}份）', o_sum: '合计 {p}', o_pay: '在店里付款。不需要姓名或联系方式。', o_done: '订单已发送', o_code: '店家会用号码{c}确认。在店里付款。', o_ride: '查看回家和末班车', o_plus: '再加一份{s}', o_minus: '减少一份{s}', o_fail: '订单未能发送', lang: '语言', cancel: '取消', busy: '近3小时{n}组客人', stamped: '已盖章：{s}', lpg: '客人', lpn: '居民', lpp: '承诺', lscore: '本周小巷得分 {s}', lnext: '下周餐桌 {a} → {b}张，营业至{c}', lhow: '根据客人使用、周边噪音和店铺承诺每周重新决定', recruit: '正在招募承诺店铺', ng_t: '演出结束了？现在去夜桌', ng_actnow: '当前热闹度', q_ph: '搜索', q_none: '没有找到相符的夜桌或店铺', ng_chn: '由{n}条客人评价决定的类型', st_go: '导航', st_qr: '扫码入座', st_ok: '店铺确认', st_rate: '评价', st_seat: '这里的座位', ng_qrp: '餐桌二维码 {n}', ng_cityp: '首尔拥挤度 {n}', ng_sdotp: '夜间噪音 S-DoT {n}', ng_seats: '座位', ng_calc: '分配{t}张 − 近90分钟使用{s}张', ng_own: '店主校正 {n}家', ng_shops: '提供餐桌的店 {n}家', ng_noshops: '还没有店铺参与', ng_sub: '{t} 更新', ng_act: '热闹度', ng_free: '空桌 {n}', ng_few: '仅剩 {n} 桌', ng_go: '预留 {i}号 {s} 的座位', ng_busy: '热闹', ng_some: '有客人', ng_quiet: '今晚还没有记录。按空桌和距离排序。', ng_how: '热闹度 = 餐桌二维码、首尔拥挤度、夜间噪音', ng_light: '地图上的光越亮，那里现在越热闹。', h_demo: '这是演示画面。不会真的预订，也不收集姓名或联系方式。', h_n: '几位？', h_when: '什么时候到？', h_10: '10分钟内', h_30: '30分钟内', h_go: '预留座位', h_ok: '已预留座位：{p}，{w}', h_okn: '演示记录。到达后请扫描餐桌二维码。', h_route: '打开导航', h_close: '关闭', h_p: ['1人', '2人', '3人', '4人以上'], ng_left: '空桌 {f}/{t}', ng_qr: '到店后请扫描餐桌上的二维码。', ng_full: '满座', ng_cw: '再有{m}条客人评价，这里的特色就会出现', nowtables: '今晚{n}张桌', nowshops: '{n}家承诺店', nowopen: '{n}家营业中', go: '查看菜单', cnt: '{n}处', lg_pilot: '圣水试点小巷', lg_dalbit: '首尔月光露天餐座', lg_prop: '夜桌提议',
    why_d: '首尔市重点培育的夜间小巷。正在改善步道、照明和厕所，方便你待到深夜；商家和居民遵守共同商定的营业守则。', why_p: '晚餐时段很热闹，过了21点客人就散去的小巷，所以夜桌提议在这里摆桌。', why_s: '晚餐时段热闹、过了21点客人就散去的圣水小巷，夜桌先在这里试点摆桌。', night_l: '21点以后餐饮营业额占比', rank_p: '低于首尔小巷商圈中位数（8.5%至15.7%）', shops_l: '小巷里的餐饮店', shops_v: '{n}家', join: '店铺加入', src: '首尔市商圈分析服务2025年推估营业额、小商工人商圈信息2026年9月' },
  'zh-TW': { tour: '3分鐘體驗', gomap: '查看地圖', ride: '回家', pick: '您從哪個車站上車？', only: '目前只提供聖水一帶的車站。其他巷弄的車站會隨著末班車時刻表的加入而增加。', off: '關閉回家提示',
    stn: (t) => `${t.station}站`, toward: (t) => `開往${t.to}`, line: '{n}號線', walkv: '從會場步行{n}分鐘', busl: '末班車之後：深夜公車 {r}（{h}）',
    s_pay: '結帳', s_how: '評價後得1枚印章。集滿3處不同夜桌的印章，可換角色周邊。', s_got: '印章 {n}/3', s_full: '已集滿3枚印章，可換周邊（示範版不實際兌換）。', s_wait: '店家確認號碼{c}後，就能評價並獲得印章。', o_send: '送出訂單（{n}份）', o_sum: '合計 {p}', o_pay: '在店裡付款。不需要姓名或聯絡方式。', o_done: '訂單已送出', o_code: '店家會用號碼{c}確認。在店裡付款。', o_ride: '查看回家和末班車', o_plus: '再加一份{s}', o_minus: '減少一份{s}', o_fail: '訂單未能送出', lang: '語言', cancel: '取消', busy: '近3小時{n}組客人', stamped: '已蓋章：{s}', lpg: '客人', lpn: '居民', lpp: '承諾', lscore: '本週巷弄得分 {s}', lnext: '下週餐桌 {a} → {b}張，營業至{c}', lhow: '依客人使用、周邊噪音和店家承諾每週重新決定', recruit: '正在招募承諾店家', ng_t: '演出結束了？現在去夜桌', ng_actnow: '目前熱鬧度', q_ph: '搜尋', q_none: '沒有找到相符的夜桌或店家', ng_chn: '由{n}則客人評價決定的類型', st_go: '導航', st_qr: '掃碼入座', st_ok: '店家確認', st_rate: '評價', st_seat: '這裡的座位', ng_qrp: '餐桌QR碼 {n}', ng_cityp: '首爾擁擠度 {n}', ng_sdotp: '夜間噪音 S-DoT {n}', ng_seats: '座位', ng_calc: '分配{t}張 − 近90分鐘使用{s}張', ng_own: '店主校正 {n}家', ng_shops: '提供餐桌的店家 {n}家', ng_noshops: '還沒有店家參與', ng_sub: '{t} 更新', ng_act: '熱鬧度', ng_free: '空桌 {n}', ng_few: '僅剩 {n} 桌', ng_go: '預留 {i}號 {s} 的座位', ng_busy: '熱鬧', ng_some: '有客人', ng_quiet: '今晚還沒有紀錄。按空桌和距離排序。', ng_how: '熱鬧度 = 餐桌QR碼、首爾擁擠度、夜間噪音', ng_light: '地圖上的光越亮，那裡現在越熱鬧。', h_demo: '這是示範畫面。不會真的預訂，也不收集姓名或聯絡方式。', h_n: '幾位？', h_when: '什麼時候到？', h_10: '10分鐘內', h_30: '30分鐘內', h_go: '預留座位', h_ok: '已預留座位：{p}，{w}', h_okn: '示範紀錄。到達後請掃描餐桌QR碼。', h_route: '開啟導航', h_close: '關閉', h_p: ['1人', '2人', '3人', '4人以上'], ng_left: '空桌 {f}/{t}', ng_qr: '到店後請掃描餐桌上的QR碼。', ng_full: '客滿', ng_cw: '再有{m}則客人評價，這裡的特色就會出現', nowtables: '今晚{n}張桌', nowshops: '{n}家承諾店', nowopen: '{n}家營業中', go: '查看菜單', cnt: '{n}處', lg_pilot: '聖水試行巷弄', lg_dalbit: '首爾月光露天餐座', lg_prop: '夜桌提議',
    why_d: '首爾市重點培育的夜間巷弄。正在改善步道、照明和廁所，讓你能待到深夜；店家和居民遵守共同商定的營業守則。', why_p: '晚餐時段很熱鬧，過了21點客人就散去的巷弄，所以夜桌提議在這裡擺桌。', why_s: '晚餐時段熱鬧、過了21點客人就散去的聖水巷弄，夜桌先在這裡試行擺桌。', night_l: '21點以後餐飲營業額占比', rank_p: '低於首爾巷弄商圈中位數（8.5%至15.7%）', shops_l: '巷弄裡的餐飲店', shops_v: '{n}家', join: '店家加入', src: '首爾市商圈分析服務2025年推估營業額、小商工人商圈資訊2026年9月' }
};
// 12/19 1차 피드백: 목록 단순화, 정렬·필터, 홍보, 예약 표시, 화면 안 길 안내
const NEW = {
  ko: { tab: '예약', mine: '내 예약', h_none: '아직 잡은 자리가 없어요. 목록에서 야장을 고르고 자리 잡기를 눌러 주세요.', h_ppl: '인원', h_arr: '도착', h_cxu: '{t}까지 취소할 수 있어요', min: '{n}분', km: '{n}km', sort: '정렬', s_act: '활기순', s_walk: '가까운 순', s_free: '여유순', ty: '성향 색으로 고르기', ty_all: '모두', none: '고른 성향의 야장이 없어요', promo: '홍보', promo_by: '{s} 홍보', w: ['20분 뒤', '30분 뒤', '1시간 뒤'], cx_rule: '도착 10분 전에 알려 드려요. 취소는 도착 15분 전까지 돼요.', held: '예약됨', at: '{t} 도착', cx: '취소', cx_done: '예약을 취소했어요', go: '길 안내', alert: '{s} 도착 10분 전이에요. {p} 자리를 잡아 두었어요.', r_to: '{s}까지 걸어서', r_m: '{n}m', r_end: '안내 끝', r_line: '경로를 못 받아 직선으로 보여요', r_by: '경로 OSRM, OpenStreetMap', r_me: '내 위치', r_venue: '위치를 못 받아 대회장에서 출발해요', r_arr: '거의 다 왔어요' },
  en: { tab: 'Bookings', mine: 'My booking', h_none: 'No table held yet. Pick a spot in the list and tap Hold a table.', h_ppl: 'People', h_arr: 'Arrive', h_cxu: 'You can cancel until {t}', min: '{n} min', km: '{n} km', sort: 'Sort', s_act: 'Liveliest', s_walk: 'Nearest', s_free: 'Most free', ty: 'Pick by colour', ty_all: 'All', none: 'No spot of that type', promo: 'Ad', promo_by: 'Ad by {s}', w: ['In 20 min', 'In 30 min', 'In 1 hour'], cx_rule: 'We’ll remind you 10 min before. You can cancel until 15 min before.', held: 'Held', at: 'arrive {t}', cx: 'Cancel', cx_done: 'Hold cancelled', go: 'Directions', alert: '10 min to {s}. Your table for {p} is held.', r_to: 'Walk to {s}', r_m: '{n} m', r_end: 'End', r_line: 'No route found, showing a straight line', r_by: 'Route OSRM, OpenStreetMap', r_me: 'You', r_venue: 'No location, starting from the venue', r_arr: 'Almost there' },
  ja: { tab: '予約', mine: 'わたしの予約', h_none: 'まだ席を確保していません。リストから屋外席を選んで「席を確保」を押してください。', h_ppl: '人数', h_arr: '到着', h_cxu: '{t}までキャンセルできます', min: '{n}分', km: '{n}km', sort: '並べ替え', s_act: 'にぎわい順', s_walk: '近い順', s_free: '空き順', ty: '色で選ぶ', ty_all: 'すべて', none: 'そのタイプの屋外席はありません', promo: '広告', promo_by: '{s}の広告', w: ['20分後', '30分後', '1時間後'], cx_rule: '到着10分前にお知らせします。キャンセルは到着15分前まで。', held: '確保済み', at: '{t}着', cx: 'キャンセル', cx_done: '確保を取り消しました', go: '道案内', alert: '{s}まであと10分。{p}の席を確保しています。', r_to: '{s}まで徒歩', r_m: '{n}m', r_end: '案内終了', r_line: '経路が取れず直線で表示しています', r_by: '経路 OSRM、OpenStreetMap', r_me: '現在地', r_venue: '位置が取れないため会場から出発します', r_arr: 'もうすぐです' },
  'zh-CN': { tab: '预订', mine: '我的预订', h_none: '还没有预留座位。请在列表中选择夜桌，然后点“预留座位”。', h_ppl: '人数', h_arr: '到达', h_cxu: '{t}前可以取消', min: '{n}分钟', km: '{n}公里', sort: '排序', s_act: '最热闹', s_walk: '最近', s_free: '空桌最多', ty: '按颜色选', ty_all: '全部', none: '没有这种类型的夜桌', promo: '推广', promo_by: '{s}的推广', w: ['20分钟后', '30分钟后', '1小时后'], cx_rule: '到达前10分钟提醒你。到达前15分钟内不能取消。', held: '已预留', at: '{t}到达', cx: '取消', cx_done: '已取消预留', go: '导航', alert: '还有10分钟到{s}。已为{p}预留座位。', r_to: '步行到{s}', r_m: '{n}米', r_end: '结束导航', r_line: '未取得路线，显示直线', r_by: '路线 OSRM、OpenStreetMap', r_me: '我的位置', r_venue: '无法取得位置，从会场出发', r_arr: '快到了' },
  'zh-TW': { tab: '預訂', mine: '我的預訂', h_none: '還沒有預留座位。請在列表中選擇夜桌，然後點「預留座位」。', h_ppl: '人數', h_arr: '到達', h_cxu: '{t}前可以取消', min: '{n}分鐘', km: '{n}公里', sort: '排序', s_act: '最熱鬧', s_walk: '最近', s_free: '空桌最多', ty: '按顏色選', ty_all: '全部', none: '沒有這種類型的夜桌', promo: '推廣', promo_by: '{s}的推廣', w: ['20分鐘後', '30分鐘後', '1小時後'], cx_rule: '到達前10分鐘提醒你。到達前15分鐘內不能取消。', held: '已預留', at: '{t}到達', cx: '取消', cx_done: '已取消預留', go: '導航', alert: '還有10分鐘到{s}。已為{p}預留座位。', r_to: '步行到{s}', r_m: '{n}公尺', r_end: '結束導航', r_line: '未取得路線，顯示直線', r_by: '路線 OSRM、OpenStreetMap', r_me: '我的位置', r_venue: '無法取得位置，從會場出發', r_arr: '快到了' },
};
const N = (k, v) => { let t = (NEW[st.lang] || NEW.en)[k] ?? NEW.en[k]; if (Array.isArray(t)) return t; for (const [a, b] of Object.entries(v || {})) t = t.replace('{' + a + '}', b); return t; };
const SV = {
  table: '<svg width="24" height="16" viewBox="0 0 24 16" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7.5 7h9M12 7v7M9.8 14h4.4"/><path d="M2 3.5V14M2 10h3.2v4"/><path d="M22 3.5V14M22 10h-3.2v4"/></g></svg>',   // 옆에서 본 테이블(다리 하나)과 양옆 의자
  walk: '<svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="9.2" cy="2.4" r="1.6" fill="currentColor"/><path d="M8.6 5.2 7.2 9.6l2.4 2.2.8 3.2M7.8 6.4 5.2 8l-.6 2.4M8.6 5.2l1.8 2.8 2.4.6M7.2 9.6l-1.6 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};
const walkTxt = (m) => (m > 2400 ? N('km', { n: (m / 1000).toFixed(1) }) : N('min', { n: walkMin(m) }));
const E = (k, v) => { let t = one(EXTRA[st.lang] || EXTRA.en, k, v); if (typeof t === 'function') return t(v); for (const [a, b] of Object.entries(v || {})) t = t.replace('{' + a + '}', b); return t; };

const SECT = {
  'ko': { near: '성수, 대회장 근처', dalbit: '서울 달빛야장', dalbit_by: '서울시 선정', prop: '밤테이블 제안 골목', see: '지도에서 보기', st_name: '{r} {m}m', st_ours: '이 구역은 우리가 제안했어요. 밤 장사 가게가 가장 모인 길을 직접 계산했고, 건물 안이 아니라 길을 뜻해요.', st_dots: '점은 테이블 자리의 대략적인 위치예요.', st_city: '이 구역은 서울시가 정한 것이 아니에요. 상권 안에서 밤 가게가 가장 모인 길이에요.' },
  'en': { near: 'Seongsu, near the venue', dalbit: 'Seoul Moonlight Outdoor Dining', dalbit_by: 'chosen by Seoul', prop: 'Proposed by Bam Table', see: 'Show on map', st_name: '{r}, {m} m', st_ours: 'This area is our proposal: the street with the most night shops, by our own calculation. It means the street, not the buildings.', st_dots: 'Dots show roughly where tables go.', st_city: 'This area was not set by the city. It is the street in this area with the most night shops.' },
  'ja': { near: '聖水（会場の近く）', dalbit: 'ソウル月明かり屋外席', dalbit_by: 'ソウル市選定', prop: 'パムテーブル提案の路地', see: '地図で見る', st_name: '{r} {m}m', st_ours: 'この区域は私たちの提案です。夜営業の店が最も集まる通りを独自に計算しました。建物の中ではなく通りを指します。', st_dots: '点はテーブルのおおよその位置です。', st_city: 'この区域はソウル市が決めたものではありません。このエリアで夜の店が最も集まる通りです。' },
  'zh-CN': { near: '圣水（会场附近）', dalbit: '首尔月光露天餐座', dalbit_by: '首尔市选定', prop: '夜桌提议的小巷', see: '在地图上看', st_name: '{r} {m}米', st_ours: '这个区域由我们提议，是我们自行计算得出的夜间店铺最集中的街道。指的是街道，不是建筑内部。', st_dots: '圆点是餐桌的大致位置。', st_city: '这个区域不是首尔市划定的，而是该商圈内夜间店铺最集中的街道。' },
  'zh-TW': { near: '聖水（會場附近）', dalbit: '首爾月光露天餐座', dalbit_by: '首爾市選定', prop: '夜桌提議的巷弄', see: '在地圖上看', st_name: '{r} {m}公尺', st_ours: '這個區域由我們提議，是我們自行計算得出的夜間店家最集中的街道。指的是街道，不是建築內部。', st_dots: '圓點是餐桌的大致位置。', st_city: '這個區域不是首爾市劃定的，而是該商圈內夜間店家最集中的街道。' }
};
const X2 = (k, v) => { let t = (SECT[st.lang] || SECT.en)[k]; for (const [a, b] of Object.entries(v || {})) t = t.replace('{' + a + '}', b); return t; };

function viewGuide() {
  const g = G();
  const back = `<button class="back" type="button" data-go="home" aria-label="${esc(T('back'))}">${ICON.back}</button>`;
  return `<div class="grab"></div><div class="head">${back}<h2>${esc(g.title)}</h2></div>
  <div class="guide">${g.s.map(([h, b]) => `<section><h3>${esc(h)}</h3>${Array.isArray(b) ? `<ol>${b.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : `<p>${esc(b)}</p>`}</section>`).join('')}</div>`;
}

function render() {
  if (st.sheetFor !== st.view) { sheet.scrollTop = 0; st.sheetFor = st.view; st.sheetOpen = st.view !== 'home'; st.sheetFull = st.sheetMin = false; }
  if (card && (card.view !== st.view || card.lang !== st.lang)) closeLight();
  $('#app').dataset.view = st.view;
  document.documentElement.lang = st.lang; $('#qIn').placeholder = E('q_ph'); $('#qIn').setAttribute('aria-label', E('q_ph'));
  $('#langCode').textContent = { 'zh-CN': '简', 'zh-TW': '繁' }[st.lang] || st.lang.toUpperCase();
  chips();
  sheet.innerHTML = st.view === 'table' ? viewTable() : st.view === 'guide' ? viewGuide() : st.view === 'ride' ? viewRide() : viewHome();
  legend();
  setSheet(st.sheetOpen ? (st.sheetFull ? 2 : 1) : st.sheetMin ? -1 : 0);
  homePill(); holdPill();
  syncMap();
}

const NEAR_M = 3000;   // 대회장에서 이 거리 안의 골목은 '성수' 묶음
const shortName = (n) => n.replace(' 시연 골목', '').replace(/\s*\([^)]*\)\s*$/, '');
// 손님 언어 이름을 먼저, 한글 이름은 작게. 이름 자료는 한국어와 영어뿐이라 일본어·중국어 화면은 영어 이름을 쓴다
const nameOf = (a) => shortName(st.lang === 'ko' ? a.name : a.name_en || a.name);
const isOpen = (a) => a.role !== 'proposed' && statusOf(a).k === 'on';
// 지도 빛과 띠는 '모두 운영 중'을 따르지 않고 실제 영업 시간대로 그린다 (12/19 은수: 빛 모양은 PR 33 이전으로)
const isLit = (a) => a.role !== 'proposed' && statusOf(a, true).k === 'on';   // 제안 골목은 아직 테이블이 없어 켜지 않는다
function groupsOf(m) {
  const near = m.alleys.filter((a) => a.role === 'demo' || a.role === 'pilot').sort((a, b) => (b.role === 'demo') - (a.role === 'demo') || (b.shops > 0) - (a.shops > 0) || (L ? fromVenue(a) - fromVenue(b) : 0));
  return [['near', near], ['dalbit', m.alleys.filter((a) => a.role === 'dalbit')], ['prop', m.alleys.filter((a) => a.role === 'proposed')]].filter(([, xs]) => xs.length);
}
function alleyRow(a) {
  const far = L && fromVenue(a) > NEAR_M;
  const sub = [st.lang === 'ko' ? null : shortName(a.name), a.role === 'demo' ? T('demo') : st.lang === 'ko' ? a.dong : null].filter(Boolean).join(SEP());
  const sa = statusOf(a);
  const meta = [sa.text, a.busy ? E('busy', { n: a.busy }) : null,
    a.role === 'dalbit' || a.role === 'proposed' ? null : (a.shops === 0 ? E('recruit') : T('shops', { n: a.shops })),
    L && !far ? T('walk', { n: walkMin(fromVenue(a)) }) : null].filter(Boolean).join(SEP());
  return `<li class="alley-row${isOpen(a) ? ' lit' : ''}" data-alley="${a.id}">
      <div class="nrow"><span class="name">${esc(nameOf(a))}</span><span class="tcount num">${esc(T('tables', { n: a.tables }))}</span></div>
      ${sub ? `<div class="roman">${esc(sub)}</div>` : ''}
      <div class="meta num"><i class="sdot ${isOpen(a) ? 'on' : ''}"></i>${esc(meta)}</div>
    </li>`;
}
function viewHome() {
  const m = st.map;
  const head = (f = '') => `<div class="grab"></div><div class="hrow"><h1>${esc(T('title'))}</h1>${f}<button class="guide-btn" type="button" data-go="guide">${esc(G().btn)}</button></div>`;
  if (!m) return head() + `<p class="muted">${esc(T('loading'))}</p>`;
  const fold = `<span class="fold num" aria-hidden="true">${esc(E('cnt', { n: m.alleys.length }))}<svg width="12" height="12" viewBox="0 0 12 12"><path d="m3 7.5 3-3 3 3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  const live = m.alleys.filter((a) => a.role === 'demo' || a.role === 'pilot');
  const nShops = live.reduce((s, a) => s + a.shops, 0), nTables = live.reduce((s, a) => s + a.tables, 0), nOpen = null;   // 식당 영업 수는 더 보이지 않는다 (야장 안내 앱)
  const now = `<p class="nowline num"><span>${esc(E('nowtables', { n: nTables }))}</span><span>${esc(E('nowshops', { n: nShops }))}</span>${nOpen != null ? `<span class="on"><i></i>${esc(E('nowopen', { n: nOpen }))}</span>` : ''}</p>`;
  const ng = nowHtml();
  // 지금 갈 야장이 있으면 그 목록이 첫 화면의 제목이 된다 (시안 1번). 없으면 예전 골목 목록
  if (ng) return `<div class="grab"></div><div class="hrow"><h1 id="ngT">${esc(ngTitle())}</h1><button class="guide-btn" type="button" data-go="guide">${esc(G().btn)}</button></div>` + ng + groupsOf(m).filter(([k]) => k !== 'near').map(grpHtml).join('');
  return head(fold) + now + groupsOf(m).map(grpHtml).join('');
}
function grpHtml([k, xs]) {
    const folded = k !== 'near' && !st.grp.has(k);
    return `<section class="grp">
    <div class="grp-h">${k === 'near' ? `<h3>${esc(X2(k))}</h3>` : `<button type="button" class="grp-t" data-grp="${k}" aria-expanded="${!folded}"><h3>${esc(X2(k))}${k === 'dalbit' ? `<small>${esc(X2('dalbit_by'))}</small>` : ''}</h3><span class="num">${esc(E('cnt', { n: xs.length }))}<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span></button>`}</div>
    ${folded ? '' : `<ol class="alleys">${xs.map(alleyRow).join('')}</ol>`}</section>`;
}

// 공연 끝나고 지금 갈 곳: 골목의 야장(테이블 모임) 단위. 등불 = 활기(테이블 QR·도시데이터 혼잡도·밤 소음 기록을 합친 값), 글자 = 남은 테이블
// 만석은 빼지 않고 맨 뒤에 '만석'으로 보인다. 순서는 서버(/api/now)가 정한다
async function loadNow() { try { st.now = await j('/api/now'); } catch { return; } if (st.view === 'home') render(); else syncMap(); }
// 여유(절반 이상 빔)는 민트, 그보다 적으면 임박(호박), 만석은 회색
const seatTxt = (x) => x.seat === 'full' ? E('ng_full') : E(x.seat === 'free' ? 'ng_free' : 'ng_few', { n: x.free });
const actOf = (id) => st.now?.alleys.find((x) => x.id === id)?.act ?? null;
function nowHtml() {
  const all = (st.now?.alleys || []).map((x) => ({ ...x, a: st.map?.alleys.find((y) => y.id === x.id) })).filter((x) => x.a && (x.a.role === 'demo' || x.a.role === 'pilot') && x.open !== false);   // 걸어갈 수 있는 곳만, 영업 전은 추천하지 않는다
  if (!all.length) return '';
  const key = { act: (x, y) => (y.act || 0) - (x.act || 0), walk: (x, y) => x.walk_m - y.walk_m, free: (x, y) => y.free - x.free }[st.ngSort || 'act'];
  const xs = all.sort((x, y) => (x.seat === 'full') - (y.seat === 'full') || key(x, y) || x.walk_m - y.walk_m).slice(0, 5);
  const quiet = all.every((x) => !x.act);
  const at = new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' });
  const pickI = xs.findIndex((x) => x.id === st.nowSel && x.seat !== 'full'), top = pickI >= 0 ? pickI : xs.findIndex((x) => x.seat !== 'full');
  const ctl = `<div class="ngctl"><div class="ngsort" role="radiogroup" aria-label="${esc(N('sort'))}">${['act', 'walk', 'free'].map((k) => `<button type="button" role="radio" aria-checked="${(st.ngSort || 'act') === k}" data-ngsort="${k}">${esc(N('s_' + k))}</button>`).join('')}</div>
  </div>`;
  return `<section class="nowgo" aria-labelledby="ngT"><p class="ngnote num">${esc(E('ng_sub', { t: at }))}${quiet ? SEP() + esc(E('ng_quiet')) : ''}</p>${ctl}<ol>${xs.map((x, i) => {
    const a = x.a, on = st.nowSel === x.id, full = x.seat === 'full';
    const V = VIBE[st.lang] || VIBE.en, ty = x.char?.type, ch = ty ? `${typeLetters(ty, st.lang)} ${typeName(ty, st.lang)}` : x.char?.tags?.length ? x.char.tags.map((k) => V[k]).filter(Boolean).join(SEP()) : null;
    const pct = Math.round((x.act || 0) * 100);
    const seat = full ? esc(E('ng_full')) : `${SV.table}<b>${x.free}</b>`;
    return `<li class="ng${on ? ' on' : ''}${full ? ' full' : ''}" data-ng="${esc(x.id)}"${ty ? ` style="--t:${TCOL[ty]}"` : ''}>
      <span class="ngi num" aria-hidden="true">${i + 1}</span>
      <div class="ngb"><div class="ngr"><span class="ngn">${esc(nameOf(a))}</span><span class="ngs s-${x.seat || 'none'}" role="img" aria-label="${esc(seatTxt(x))}" title="${esc(seatTxt(x))}">${seat}</span></div>
      <div class="ngm num"><span class="ngk">${esc(E('ng_act'))}</span><span class="ngbar" aria-hidden="true"><i style="width:${pct}%"></i></span><b>${pct}</b><span class="ngwalk" aria-label="${esc(T('walk', { n: walkMin(x.walk_m) }))}">${SV.walk}${esc(walkTxt(x.walk_m))}</span></div>
      ${x.promo ? `<div class="ngpromo"><span>${esc(N('promo'))}</span>${esc(x.promo.name)}</div>` : ''}
      ${on && ch ? `<div class="ngc">${ty ? `<i class="ngsw" aria-hidden="true"></i>` : ''}${esc(ch)}</div>` : on && x.char?.need ? `<div class="ngw">${esc(E('ng_cw', { m: x.char.need }))}</div>` : ''}
      ${on ? nowDetail(x) : ''}
      ${on ? `<div class="ngact"><button class="act" type="button" data-hold="${esc(x.id)}">${IC.route}<span>${esc(E('h_go'))}</span></button><button class="act" type="button" data-alley="${esc(x.id)}">${IC.guide}<span>${esc(E('go'))}</span></button></div><p class="ngqr">${esc(E('ng_qr'))}</p>` : ''}</div></li>`;
  }).join('')}</ol>${top >= 0 ? `<button type="button" class="nggo" data-hold="${esc(xs[top].id)}">${esc(E('ng_go', { i: top + 1, s: nameOf(xs[top].a) }))}</button>` : ''}</section>`;
}
// 앉은 뒤 (시안 3번): 길 안내 → QR 앉기 → 가게 확인 → 평가 중 지금 어디인지
function stepsHtml(nDone, rated) {
  const at = rated ? 4 : nDone ? 3 : 2;
  return `<ol class="steps" aria-label="${esc(E('st_qr'))}">${['st_go', 'st_qr', 'st_ok', 'st_rate'].map((k, i) => `<li class="${i + 1 < at ? 'done' : i + 1 === at ? 'now' : ''}"${i + 1 === at ? ' aria-current="step"' : ''}>${esc(E(k))}</li>`).join('')}</ol>`;
}
// 이 야장의 지금 자리 (/api/now 와 같은 값)
function seatLine(id) {
  const x = st.now?.alleys.find((y) => y.id === id);
  return x ? `<p class="seatnow num"><span>${esc(E('st_seat'))}</span><span class="ngs s-${x.seat}">${esc(seatTxt(x))}</span></p>` : '';
}
// 제목 문구: 여러 문구 중 하나. QR 링크마다 ?m=번호(1부터)로 고를 수 있고, 없으면 페이지를 열 때 무작위로 하나 (그 뒤로는 그대로)
const TITLES = {
  ko: ['공연 끝났죠? 지금 갈 달빛야장', '아직 집에 가긴 아쉽죠? 근처 달빛야장', '오늘 밤 한 잔 더, 가까운 달빛야장', '바람 좋은 밤, 지금 열린 달빛야장'],
  en: ['Show over? Where to now', 'Not ready to go home? Night tables nearby', 'One more round? Night tables close by', 'A good night for outdoor tables'],
  ja: ['公演のあとに、今行ける屋外席', 'まだ帰りたくない夜に、近くの屋外席', 'もう一杯なら、近くの屋外席', '夜風が気持ちいい、今開いている屋外席'],
  'zh-CN': ['演出结束了？现在去夜桌', '还不想回家？附近的夜桌', '今晚再喝一杯？附近的夜桌', '晚风正好，正在营业的夜桌'],
  'zh-TW': ['演出結束了？現在去夜桌', '還不想回家？附近的夜桌', '今晚再喝一杯？附近的夜桌', '晚風正好，正在營業的夜桌'],
};
const TITLE_I = (() => { const m = parseInt(q.get('m'), 10); return m >= 1 && m <= TITLES.ko.length ? m - 1 : Math.floor(Math.random() * TITLES.ko.length); })();
const ngTitle = () => (TITLES[st.lang] || TITLES.en)[TITLE_I];
// 지도의 빛을 누르면: 목록을 펼치고 그 야장을 연다 (캐릭터와 자세한 숫자가 있는 창)
function openNow(id) {
  st.nowSel = id; setSheet(st.sheetFull ? 2 : 1); render(); focusLight(id);
  const li = sheet.querySelector(`li.ng[data-ng="${CSS.escape(id)}"]`); if (li) li.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
// 야장 캐릭터: 가만히 있을 때 살짝 숨 쉬고, 누르면 뛰어오른다. 성수 두 곳과 대회장은 시연 평가로 정해진 유형이라 '시연 기록'
function charCard(x) {
  const ty = x.char?.type; if (!ty) return '';
  return `<div class="ngch"><button type="button" class="ngchar" data-hop="1" style="--t:${TCOL[ty]}" aria-label="${esc(typeName(ty, st.lang))}"><img src="/char/${ty}.svg" alt="" onerror="this.remove()"></button>
    <div><small>${esc(typeLetters(ty))}, <em>${esc(RATE[st.lang].demo)}</em></small><b>${esc(typeName(ty, st.lang))}</b><small>${esc(E('ng_chn', { n: x.char.an }))}</small></div></div>`;
}
// 펼친 야장 (시안 2번): 활기가 어디서 왔는지, 테이블 칸, 남은 자리 계산식, 테이블을 내놓은 가게
function nowDetail(x) {
  const c = x.contrib || {}, P = [['qr', 'ng_qrp'], ['city', 'ng_cityp'], ['sdot', 'ng_sdotp']].filter(([k]) => c[k] != null);
  const names = x.names || [];
  return `${charCard(x)}<div class="ngd num">
    <div class="ngdh"><span>${esc(E('ng_actnow'))}${x.demo ? ` <em class="ngdemo">${esc(RATE[st.lang].demo)}</em>` : ''}</span><b>${Math.round((x.act || 0) * 100)}</b></div>
    <div class="ngdbar" aria-hidden="true">${P.map(([k]) => `<i class="p-${k}" style="width:${c[k]}%"></i>`).join('')}</div>
    <p class="ngdl">${P.map(([k, t]) => `<span><i class="p-${k}"></i>${esc(E(t, { n: c[k] }))}</span>`).join('')}</p>
    <div class="ngdh"><span>${esc(E('ng_seats'))}</span></div>
    <div class="ngtb" aria-hidden="true">${Array.from({ length: x.tables }, (_, i) => `<i${i < x.seated ? ' class="on"' : ''}></i>`).join('')}</div>
    <p class="ngdl">${esc(E('ng_calc', { t: x.tables, s: x.seated }))}${x.owner ? SEP() + esc(E('ng_own', { n: x.owner })) : ''}</p>
    <p class="ngdl">${esc(names.length ? E('ng_shops', { n: names.length }) : E('ng_noshops'))}</p>${names.length ? `<p class="ngdn">${esc(names.join(', '))}</p>` : ''}
  </div>`;
}
// 대회장 골목은 테이블 번호로 층을 알려 준다 (3층 라운지 1~20, 1층 커넥트홀 21~40)
function tableName() {
  const z = st.menu?.venue?.zones?.find((x) => st.tableNo >= x.from && st.tableNo <= x.to);
  return z ? T('tableAt', { z: z[st.lang] || z.en, n: st.tableNo }) : T('table', { n: st.tableNo });
}

// 지도의 띠가 어느 길인지, 누가 정한 구역인지
function streetLine(a) {
  const s = AL?.streets?.[a.id]; if (!s) return '';
  const note = a.role === 'dalbit' ? X2('st_city') : X2('st_ours') + (a.role === 'pilot' ? ' ' + X2('st_dots') : '');
  return `<p class="street num"><b>${esc(X2('st_name', { r: s.road, m: s.m }))}</b><small>${esc(note)}</small></p>`;
}
// 이 골목의 이번 주 점수와 다음 주 배정 (성적표와 같은 값)
function loopLine(l) {
  if (!l || l.trend.score == null) return '';
  const t = l.trend, d = t.tables - l.tables;
  // 점수가 어디서 왔는지 한 줄 막대로: 손님 40 + 이웃 35 + 약속 25 칸 안에 실제 점수만큼 채운다
  const w = l.rules?.w || { guest: 40, neighbor: 35, promise: 25 }, K = [['guest', 'lpg'], ['neighbor', 'lpn'], ['promise', 'lpp']];
  const v = (k) => Math.max(0, Math.min(w[k], t[k] ?? 0));
  return `<section class="loopline num" aria-label="${esc(E('lscore', { s: t.score.toFixed(1) }))}">
    <p class="lsc"><b>${esc(t.score.toFixed(1))}</b><span>${esc(E('lscore', { s: '' }).trim())}</span></p>
    <div class="lbar" aria-hidden="true">${K.map(([k]) => `<span style="flex:${w[k]}"><i style="width:${((v(k) / w[k]) * 100).toFixed(1)}%"></i></span>`).join('')}</div>
    <p class="lparts">${K.map(([k, lab]) => `<span style="flex:${w[k]}">${esc(E(lab))}<em><b>${v(k).toFixed(1)}</b>/${w[k]}</em></span>`).join('')}</p>
    <p class="lnx ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${esc(E('lnext', { a: l.tables, b: t.tables, c: t.close_at }))}</p><small>${esc(E('lhow'))}</small></section>`;
}
// 도장을 하나라도 받은 손님에게만 골목 평가를 묻는다 (앉은 자리 하나에 한 번)
// 야장 스탬프 (12/19 은수): 평가를 마치면 답과 상관없이 그 야장 1개. 서로 다른 야장 3곳이면 굿즈 교환 대상 (시연, 기기 저장)
const stamps = () => { try { return JSON.parse(ls.get('stamps') || '[]'); } catch { return []; } };
const stampLine = () => { const n = Math.min(3, stamps().length); return `<p class="stampline num"><span class="stdots" aria-hidden="true">${[0, 1, 2].map((i) => `<i${i < n ? ' class="on"' : ''}></i>`).join('')}</span><b>${esc(E('s_got', { n }))}</b>${n >= 3 ? `<span>${esc(E('s_full'))}</span>` : ''}</p>`; };
function rating(m, done) {
  if (st.sitting && !done.length && st.paying) return `<section class="stampbox" id="rateBox"><p class="swait">${esc(E('s_wait', { c: st.code || '' }))}</p>${stampLine()}</section>`;
  if (!st.sitting || !done.length) return '';
  if (!m.rated) return `<section class="stampbox" id="rateBox"><p class="shw">${esc(E('s_how'))}</p>${stampLine()}</section>` + rateHtml(st.rate, done, st.lang, st.rateBusy, nameOf(m.alley));
  return `<section class="stampbox" id="rateBox">${stampLine()}</section>` + (m.rated ? `<p class="rated">${esc(RATE[st.lang].done)}</p>${st.mined?.sitting === st.sitting ? minedHtml(st.mined.k, st.mined.same, st.lang) : ''}` : '');
}
async function sendRate() {
  st.rateBusy = true; render();
  try {
    const k = axesKey(st.rate.axes);
    const res = await j('/api/rate', { sitting: st.sitting, ...st.rate, axes: k ? st.rate.axes : undefined, lang: st.lang });
    st.mined = k ? { sitting: st.sitting, k, same: res?.same } : null;
    const sp = stamps(); if (!sp.includes(st.alley)) { sp.push(st.alley); ls.set('stamps', JSON.stringify(sp)); }
    st.menu = await j(`/api/menu?alley=${encodeURIComponent(st.alley)}&sitting=${st.sitting}`); st.rate = newRate();
  } catch { toast(RATE[st.lang].err); }
  st.rateBusy = false; render();
}
// 앉은 직후: 앉았다는 말과 주문 번호, 바로 밑에 메뉴
const SIT_T = { ko: '자리에 앉았어요. 아래에서 메뉴를 골라 주문하세요.', en: 'You are seated. Pick a menu below to order.', ja: '着席しました。下のメニューから注文できます。', 'zh-CN': '已入座。请在下方选菜下单。', 'zh-TW': '已入座。請在下方選菜點餐。' };
const EX_T = { ko: '시연용으로 만든 가상 가게예요.', en: 'These are made-up shops for the demo.', ja: 'デモ用の架空のお店です。', 'zh-CN': '以下为演示用的虚构店铺。', 'zh-TW': '以下為示範用的虛構店家。' };
function viewTable() {
  const m = st.menu;
  const back = `<button class="back" type="button" data-go="home" aria-label="${esc(T('back'))}">${ICON.back}</button>`;
  if (!m) return `<div class="grab"></div><div class="head">${back}</div><p class="muted" role="status">${esc(st.msg || T('loading'))}</p>`;
  const a = m.alley;
  const done = m.shops.filter((s) => s.visited);
  const seals = done.length ? `<div class="seals">${done.map((s, i) => `<span class="seal mini" style="--r:${-14 + i * 9}deg" title="${esc(s.name)}"><b>${esc(sealChar(s.name))}</b></span>`).join('')}${done.length >= 2 ? `<span class="round2">${esc(T('round2', { n: done.length }))}</span>` : ''}</div>` : '';
  const sa = statusOf(a);
  const stub = done.length ? done.slice(0, 3).map((s, i) => `<span class="seal mini${st.fresh?.has(s.id) ? ' fresh' : ''}" style="--r:${-14 + i * 11}deg" title="${esc(s.name)}"><b>${esc(sealChar(s.name))}</b></span>`).join('') : '<span class="cp-empty" aria-hidden="true"></span>';
  const ticket = st.code ? `<div class="coupon" role="group" aria-label="${esc(U('cp'))}">
      <div class="cp-main">
        <span class="cp-brand">${esc(U('cp'))}</span>
        <span class="code num" aria-label="${esc(st.code)}">${esc(st.code)}</span>
        <span class="cp-how">${esc(T('show'))}</span>
        <span class="cp-meta num">${esc(st.tableNo ? tableName() : a.name)}</span>
        <span class="cp-valid num">${esc(U('valid', { t: a.close_at }))}${sa.k === 'on' ? `<em>${esc(U('left', { d: dur(sa.left) }))}</em>` : ''}</span>
      </div>
      <div class="cp-stub"><div class="cp-seals">${stub}</div><span class="num">${esc(U('stamps', { n: done.length }))}</span></div>
    </div>${done.length >= 2 ? `<p class="round2">${esc(T('round2', { n: done.length }))}</p>` : ''}` : '';
  const promised = `<p class="promised"><span>${esc(T('promised'))}</span>${GUEST_P.map((k) => `<em>${ICON.ok}${esc(T('p_' + k))}</em>`).join('')}</p>`;
  const shops = m.shops.length ? (m.shops.some((x) => /^S99/.test(x.id)) ? `<p class="hint">${esc(EX_T[st.lang] || EX_T.en)}</p>` : '') + (m.shops.some((x) => x.seat) ? `<p class="seatorder">${esc(T('seatorder'))}</p>` : '') + `<ol class="shops">${m.shops.map((s, i) => shopRow(s, i)).join('')}</ol>` : `<p class="empty">${esc(T('empty'))}</p>`;
  return `<div class="grab"></div>
  <div class="head place">${back}<div class="pt"><h2>${esc(nameOf(a))}</h2>${st.lang === 'ko' ? '' : `<span class="roman">${esc(shortName(a.name))}</span>`}<span class="ptag r-${a.role}">${a.role === 'dalbit' || a.role === 'proposed' ? ROLE_ICON[a.role] : ''}${esc(tagOf(a.role))}</span></div></div>
  <p class="pstat num"><i class="sdot ${isOpen(a) ? 'on' : ''}"></i>${esc([sa.text, T('tables', { n: a.tables }), L && st.map ? (() => { const x = st.map.alleys.find((y) => y.id === a.id); return x ? T('walk', { n: walkMin(fromVenue(x)) }) : null; })() : null].filter(Boolean).join(SEP()))}</p>
  ${st.sitting ? `<p class="satline" role="status">${esc(SIT_T[st.lang] || SIT_T.en)}</p>${ticket}${rating(m, done)}${shops}` : ''}
  <div class="acts">
    <button class="act" type="button" data-route="${esc(a.id)}">${IC.route}<span>${esc(U('route'))}</span></button>
    ${sat() ? `<button class="act" type="button" data-act="home">${IC.home}<span>${esc(U('home'))}</span></button>` : ''}
    <button class="act" type="button" data-act="share">${IC.share}<span>${esc(U('share'))}</span></button>
    <button class="act" type="button" data-go="guide">${IC.guide}<span>${esc(U('guide'))}</span></button>
  </div>
  ${st.sitting ? stepsHtml(done.length, m.rated) : ''}${seatLine(a.id)}${typeHtml(m.loop?.rating?.an ? m.loop.rating : st.now?.alleys.find((x) => x.id === a.id)?.char, st.lang, nameOf(a), a.role === 'demo' || a.role === 'pilot' || !!st.now?.alleys.find((x) => x.id === a.id)?.char?.type) || charHtml(m.loop, st.lang, a.role === 'demo')}${streetLine(a)}${loopLine(m.loop)}${st.sitting ? '' : shops}
  ${m.not_yet ? `<p class="hint">${esc(T('notyet', { n: m.not_yet }))}</p>` : ''}
  ${st.msg ? `<p class="ok-msg">${esc(st.msg)}</p>` : ''}`;
}

// 사장님이 누른 좌석 상태와 좌석 설비. stale은 오래돼서 변동 확인 필요
const SEAT_T = {
  ko: { free: '자리 여유', some: '자리 보통', few: '자리 임박', full: '만석', stale: '자리 변동 확인 필요', open: '개방형 야외', semi: '반차폐 야외', all: '전천후 야외' },
  en: { free: 'Seats free', some: 'Some seats', few: 'Almost full', full: 'Full', stale: 'Seats may have changed', open: 'Open-air', semi: 'Partly sheltered', all: 'All-weather' },
  ja: { free: '空席あり', some: 'やや混雑', few: '残りわずか', full: '満席', stale: '空席は要確認', open: '屋外', semi: '半屋外', all: '全天候型' },
  'zh-CN': { free: '有空位', some: '座位一般', few: '快满了', full: '已满', stale: '座位待确认', open: '露天', semi: '半遮蔽', all: '全天候' },
  'zh-TW': { free: '有空位', some: '座位普通', few: '快滿了', full: '客滿', stale: '座位待確認', open: '露天', semi: '半遮蔽', all: '全天候' }
};
const seatT = (k) => (k ? (SEAT_T[st.lang] || SEAT_T.en)[k] : null);
// 테이블 주문 (12/19 은수): 앉은 뒤 메뉴 수량을 골라 가게로 보낸다. 결제는 자리에서, 이름·연락처는 받지 않는다
function orderBox(s) {
  const cart = st.cart[s.id] || {}, lines = s.menu.filter((x) => cart[x.id]), n = lines.reduce((a, x) => a + cart[x.id], 0);
  const sum = lines.every((x) => x.price != null) ? lines.reduce((a, x) => a + x.price * cart[x.id], 0) : null;
  const done = st.orders[s.id];
  const sent = done ? `<div class="odone"><p class="ook">${ICON.ok}<span>${esc(E('o_done'))}</span></p><p class="oitems">${esc(done.items.map((x) => `${s.menu.find((m) => m.id === x.id) ? (st.lang === 'ko' ? x.ko : s.menu.find((m) => m.id === x.id).en || x.ko) : x.ko} ${x.n}`).join(', '))}${done.total != null ? SEP() + esc(E('o_sum', { p: won(done.total) })) : ''}</p><p class="ocode num">${esc(E('o_code', { c: done.code }))}</p><div class="obtns"><button type="button" class="go" data-pay="1">${esc(E('s_pay'))}</button><button type="button" class="oride" data-act="home">${esc(E('o_ride'))}</button></div></div>` : '';
  return `${sent}${n ? `<div class="osend"><button type="button" class="go" data-order="${s.id}">${esc(E('o_send', { n }))}${sum != null ? `, ${esc(won(sum))}` : ''}</button><p>${esc(E('o_pay'))}</p></div>` : ''}`;
}
function shopRow(s, i) {
  const meta = [T('walk', { n: walkMin(s.walk_m) }), seatT(s.seat), seatT(s.seat_kind)].filter(Boolean).join(SEP());   // 업종은 보이지 않는다 (야장 안내 앱)
  const open = st.open.has(s.id);
  const prices = s.menu.map((x) => x.price).filter((x) => x != null);
  const sum = s.menu.length ? [T('menuN', { n: s.menu.length }), prices.length ? T('from', { p: won(Math.min(...prices)) }) : null].filter(Boolean).join(SEP()) : T('nomenu');
  const toggle = s.menu.length ? `<button class="mtoggle" type="button" data-toggle="${s.id}" aria-expanded="${open}">${esc(open ? T('close') : T('open'))}<svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>` : '';
  const canOrder = !!st.sitting, cart = st.cart[s.id] || {}, mname = (x) => (st.lang === 'ko' ? x.ko : x.en || x.ko);
  const qty = (x) => { const q = cart[x.id] || 0; return `<span class="qty num"><button type="button" data-qd="${s.id}|${x.id}" aria-label="${esc(E('o_minus', { s: mname(x) }))}"${q ? '' : ' disabled'}>−</button><b aria-live="polite">${q}</b><button type="button" data-qi="${s.id}|${x.id}" aria-label="${esc(E('o_plus', { s: mname(x) }))}">+</button></span>`; };
  const menu = !open ? '' : s.menu.length ? `<ul class="menu${canOrder ? ' ordering' : ''}">${s.menu.map((x) => `<li><span class="mn">${esc(mname(x))}${st.lang !== 'ko' && x.en ? `<small>${esc(x.ko)}</small>` : ''}</span><span class="mp num">${esc(won(x.price))}${x.solo ? `<small>${esc(T('solo'))}</small>` : ''}</span>${canOrder ? qty(x) : ''}</li>`).join('')}</ul>${canOrder ? orderBox(s) : ''}` : `<p class="nomenu">${esc(T('nomenu'))}</p>`;
  const rep = st.reportFor === s.id
    ? `<div class="rep"><span>${esc(T('which'))}</span>${GUEST_P.map((k) => `<button type="button" data-rep="${k}" data-shop="${s.id}">${esc(T('p_' + k))}</button>`).join('')}<button type="button" class="repx" data-repx>${esc(E('cancel'))}</button></div>`
    : (st.sitting ? `<button class="replink" type="button" data-repopen="${s.id}">${esc(T('report'))}</button>` : '');
  const pchips = (s.promises || []).filter((k) => GUEST_P.includes(k)).map((k) => `<span class="pchip">${esc(T('p_' + k))}</span>`).join('');
  return `<li class="shop-row${i === st.sel ? ' on' : ''}${s.visited ? ' done' : ''}" data-i="${i}">
    <span class="stile${s.visited ? ' sealed' : ''}" aria-hidden="true"><b>${esc(sealChar(s.name))}</b></span>
    <div class="sbody">
      <div class="srow"><span class="sname">${esc(s.name)}</span>${s.visited ? `<span class="vtag">${esc(T('visited'))}</span>` : ''}</div>
      <div class="meta num">${esc(meta)}</div>
      ${pchips ? `<div class="pchips">${pchips}</div>` : ''}
      <div class="msum num"><span>${esc(sum)}</span>${toggle}</div>
      ${menu}${open || !s.menu.length ? rep : ''}
    </div>
  </li>`;
}

// 막차 안내는 테이블에서 주문을 보낸 뒤에만 (12/19 은수): 12시간 동안 열어 둔다
const sat = () => Date.now() - (+ls.get('ordered') || 0) < 12 * 3600e3;
function homePill() {
  const p = $('#homePill'), h = st.map?.home;
  $('#rideBtn').hidden = !sat();
  $('#rideBtn').classList.toggle('on', !!st.ride);
  $('#rideBtn').setAttribute('aria-label', E('ride'));
  const ts = h ? h.trains.filter((t) => t.station_ko === st.ride) : [];
  if (!sat() || !st.ride || !h || !ts.length) { p.hidden = true; return; }
  const live = ts.filter((t) => t.status !== 'missed').sort((a, b) => a.minutes_left - b.minutes_left)[0];
  p.hidden = false;
  p.classList.toggle('hurry', !!live && live.status === 'hurry');
  $('#homePillText').innerHTML = live ? `<span class="num">${esc(T('last', { t: live.last_train }))}</span><span class="sub num">${esc(T('leave', { t: live.leave_by }))}</span>` : `<span>${esc(T('bus', { r: h.night_bus.route }))}</span>`;
}
function viewRide() {
  const h = st.map?.home;
  const back = `<button class="back" type="button" data-go="back" aria-label="${esc(T('back'))}">${ICON.back}</button>`;
  if (!h) return `<div class="grab"></div><div class="head">${back}<h2>${esc(E('ride'))}</h2></div><p class="muted">…</p>`;
  const by = {};
  for (const t of h.trains) (by[t.station_ko] ||= []).push(t);
  const rows = Object.entries(by).map(([ko, ts]) => `<li><button type="button" class="ride-row${st.ride === ko ? ' on' : ''}" data-ride="${esc(ko)}">
      <span class="rn"><b>${esc(E('stn', ts[0]))}</b><span class="ln2">${esc(E('line', { n: ts[0].line }))}</span>${st.ride === ko ? ICON.ok : ''}</span>
      <span class="rd num">${ts.map((t) => `<span>${esc(E('toward', t))}: ${esc(T('last', { t: t.last_train }))}</span>`).join('')}</span>
      <span class="rw">${esc(E('walkv', { n: ts[0].walk_min }))}</span></button></li>`).join('');
  return `<div class="grab"></div><div class="head">${back}<h2>${esc(E('ride'))}</h2></div>
    <p class="ride-q">${esc(E('pick'))}</p><ol class="rides">${rows}</ol>
    <p class="hint">${esc(E('busl', { r: h.night_bus.route, h: h.night_bus.hours }))}</p>
    <p class="hint">${esc(E('only'))}</p>
    ${st.ride ? `<button type="button" class="ride-off" data-ride="">${esc(E('off'))}</button>` : ''}`;
}
// ---------- 화면 이동과 뒤로가기 ----------
// 화면을 옮길 때마다 떠나는 화면을 쌓아 둔다. 화면의 뒤로 단추, 안드로이드 뒤로 단추, iOS 쓸어넘기기가 모두 한 단계씩 같은 길로 돌아간다
const trail = [];
const snap = () => ({ view: st.view, alley: st.alley, menu: st.menu, code: st.code, sitting: st.sitting, tableNo: st.tableNo, focus: st.focus, open: st.open });
function go(fn) { trail.push(snap()); try { history.pushState({ bt: trail.length }, ''); } catch { /* 기록을 못 쓰는 브라우저 */ } fn(); }
function restore() {
  const s = trail.pop(); if (!s) return;
  Object.assign(st, s, { sel: -1, reportFor: null, msg: '' });
  render(); sheet.scrollTop = 0;
  if (st.view === 'table' && st.menu) fitTable(); else if (st.view === 'home') fitAll(st.focus || 'near');
}
function goHome() { st.focus = 'near'; st.view = 'home'; st.sel = -1; render(); fitAll(); }
function back() { if (trail.length) { try { history.back(); return; } catch { /* 아래로 */ } restore(); } else if (st.view !== 'home') go(goHome); }
addEventListener('popstate', () => { menuEl.hidden = true; if (card) closeLight(); restore(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!menuEl.hidden) { menuEl.hidden = true; return; }
  if (card) return closeLight();
  if (st.reportFor) { st.reportFor = null; return render(); }
  if (st.view !== 'home') back();
});
const openRide = () => { if (st.view !== 'ride') go(() => { st.view = 'ride'; render(); sheet.scrollTop = 0; }); };
$('#rideBtn').addEventListener('click', openRide);
$('#homePill').addEventListener('click', openRide);

// ---------- QR 첫 화면: 언어 고르기와 짧은 설명 (한 번만) ----------
// 안내판·숙소·공연장 QR로 지도에 처음 들어오면 골목 고르기부터 세 단계, 테이블 QR이면 그 뒤 두 단계
function introHtml() {
  const atTable = st.view === 'table';
  const steps = atTable ? G().s[1][1].slice(1) : G().s[1][1];
  return `<div class="intro-card" role="dialog" aria-modal="true" aria-labelledby="introT">
    <div class="intro-brand"><span class="brand-ko">밤테이블</span><span id="introT">${esc(atTable ? tableName() : T('title'))}</span></div>
    <p class="intro-l">${esc(E('lang'))}</p>
    <div class="intro-langs" role="radiogroup">${LANGS.map(([k, n]) => `<button type="button" role="radio" aria-checked="${k === st.lang}" data-ilang="${k}">${esc(n)}</button>`).join('')}<button type="button" data-lother="1">${OTHER_TXT}</button></div>
    <ol class="intro-steps">${steps.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
    ${atTable ? '' : `<p class="intro-how">${esc(E('ng_light'))}</p>`}
    <button type="button" class="intro-go" data-igo>${esc(st.view === 'table' ? E('go') : E('gomap'))}</button>
  </div>`;
}
// 자리 잡기 (시연): 길 안내 전에 인원과 도착 시각을 고른다. 서버에 아무것도 보내지 않고, 이름·연락처·결제는 받지 않는다
// 잡은 자리는 이 기기에만 둔다 (ls 'hold'). 왼쪽 위 '예약됨' 표시, 도착 10분 전 알림, 취소는 도착 15분 전까지
const HOLD_MIN = [20, 30, 60], HOLD_RULE = { alert: 10, cancel: 15, keep: 30 };
const hold = { id: null, p: 1, w: 0, done: false };
const hmTime = (t) => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' });
function myHold() { try { const h = JSON.parse(ls.get('hold') || 'null'); return h && Date.now() < h.arrive + HOLD_RULE.keep * 60e3 ? h : null; } catch { return null; } }
// 약속을 지켜 달라는 경고 (12/19 은수). 예약할 때, 예약한 뒤, 내 예약에 보인다
const KEEP_T = { ko: '예약은 약속이에요. 가게가 자리를 비워 두니, 못 오게 되면 도착 15분 전까지 꼭 취소해 주세요.', en: 'A booking is a promise. The shop keeps a table empty for you, so please cancel at least 15 min before if you can’t come.', ja: '予約は約束です。お店は席を空けて待つので、来られないときは到着15分前までに必ずキャンセルしてください。', 'zh-CN': '预订就是约定。店家会为您空出座位，如果不能来，请务必在到达前15分钟取消。', 'zh-TW': '預訂就是約定。店家會為您空出座位，如果不能來，請務必在到達前15分鐘取消。' };
const keepWarn = () => `<p class="hold-warn">${esc(KEEP_T[st.lang] || KEEP_T.en)}</p>`;
function holdHtml() {
  const x = st.now?.alleys.find((y) => y.id === hold.id), a = st.map?.alleys.find((y) => y.id === hold.id);
  if (!x || !a) return '';
  const P = E('h_p'), W = N('w'), h = myHold();
  const pick = (k, arr, cur) => `<div class="hold-pick" role="radiogroup">${arr.map((t, i) => `<button type="button" role="radio" aria-checked="${i === cur}" data-h${k}="${i}">${esc(t)}</button>`).join('')}</div>`;
  return `<div class="intro-card hold-card" role="dialog" aria-modal="true" aria-labelledby="holdT">
    <div class="hold-top"><div class="hold-h"><small>${esc(E('h_go'))}</small><h2 id="holdT">${esc(nameOf(a))}</h2></div><span class="ngs s-${x.seat || 'none'}">${esc(seatTxt(x))}</span></div>
    <p class="hold-demo">${esc(E('h_demo'))}</p>
    ${hold.done && h ? `<p class="hold-ok">${ICON.ok}<span>${esc(E('h_ok', { p: P[h.p], w: N('at', { t: hmTime(h.arrive) }) }))}</span></p><p class="hold-sub">${esc(N('cx_rule'))}</p>${keepWarn()}
    <button type="button" class="intro-go hold-go" data-hroute>${esc(N('go'))}</button>`
    : `<p class="intro-l">${esc(E('h_n'))}</p>${pick('p', P, hold.p)}<p class="intro-l">${esc(E('h_when'))}</p>${pick('w', W, hold.w)}
    <p class="hold-sub">${esc(N('cx_rule'))}</p>${keepWarn()}
    <button type="button" class="intro-go" data-hgo>${esc(E('h_go'))}</button>`}
    <button type="button" class="hold-x" data-hx>${esc(E('h_close'))}</button>
  </div>`;
}
function openHold(id) {
  Object.assign(hold, { id, p: 1, w: 0, done: false });
  $('#hold')?.remove();
  const el = document.createElement('div'); el.className = 'intro'; el.id = 'hold'; el.innerHTML = holdHtml();
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (e.target === el || b?.dataset.hx !== undefined) { el.remove(); return; }
    if (!b) return;
    if (b.dataset.hroute !== undefined) { el.remove(); return startRoute(hold.id); }
    if (b.dataset.hp !== undefined) hold.p = +b.dataset.hp; else if (b.dataset.hw !== undefined) hold.w = +b.dataset.hw;
    else if (b.dataset.hgo !== undefined) {
      const a = st.map?.alleys.find((y) => y.id === hold.id);
      ls.set('hold', JSON.stringify({ id: hold.id, name: a ? a.name : '', p: hold.p, arrive: Date.now() + HOLD_MIN[hold.w] * 60e3, at: Date.now() }));
      hold.done = true; askNotify(); armHold(); holdPill(); chips();
    } else return;
    el.innerHTML = holdHtml(); el.querySelector(hold.done ? '.hold-go' : `[data-h${b.dataset.hp !== undefined ? 'p' : 'w'}="${b.dataset.hp ?? b.dataset.hw}"]`)?.focus();
  });
  $('#app').appendChild(el);
  requestAnimationFrame(() => el.querySelector('[aria-checked="true"]')?.focus());
}
// 내 예약 (지도 위 '예약' 탭): 야장, 인원, 도착 시각, 취소 가능 여부. 이 기기에만 있는 시연 기록
function mineHtml() {
  const h = myHold();
  if (!h) return `<div class="intro-card hold-card" role="dialog" aria-modal="true" aria-labelledby="mineT"><div class="hold-h"><h2 id="mineT">${esc(N('mine'))}</h2></div><p class="hold-sub">${esc(N('h_none'))}</p><button type="button" class="hold-x" data-mx>${esc(E('h_close'))}</button></div>`;
  const a = st.map?.alleys.find((y) => y.id === h.id), cut = h.arrive - HOLD_RULE.cancel * 60e3, can = Date.now() < cut;
  return `<div class="intro-card hold-card" role="dialog" aria-modal="true" aria-labelledby="mineT">
    <div class="hold-h"><small>${esc(N('mine'))}</small><h2 id="mineT">${esc(a ? nameOf(a) : h.name)}</h2></div>
    <dl class="mine num"><div><dt>${esc(N('h_ppl'))}</dt><dd>${esc(E('h_p')[h.p])}</dd></div><div><dt>${esc(N('h_arr'))}</dt><dd>${esc(hmTime(h.arrive))}</dd></div></dl>
    ${can ? `<p class="hold-sub">${esc(N('h_cxu', { t: hmTime(cut) }))}</p>` : ''}${keepWarn()}
    <p class="hold-demo">${esc(E('h_demo'))}</p>
    <button type="button" class="intro-go" data-mgo>${esc(N('go'))}</button>
    ${can ? `<button type="button" class="hold-x mine-cx" data-mcx>${esc(N('cx'))}</button>` : ''}
    <button type="button" class="hold-x" data-mx>${esc(E('h_close'))}</button>
  </div>`;
}
function openMine() {
  $('#hold')?.remove();
  const el = document.createElement('div'); el.className = 'intro'; el.id = 'hold'; el.innerHTML = mineHtml();
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'), h = myHold();
    if (e.target === el || b?.dataset.mx !== undefined) return el.remove();
    if (b?.dataset.mgo !== undefined && h) { el.remove(); return startRoute(h.id); }
    if (b?.dataset.mcx !== undefined && h && Date.now() < h.arrive - HOLD_RULE.cancel * 60e3) { ls.set('hold', ''); clearTimeout(holdTimer); holdPill(); chips(); toast(N('cx_done')); el.innerHTML = mineHtml(); }
  });
  $('#app').appendChild(el);
  requestAnimationFrame(() => el.querySelector('button')?.focus());
}
// 도착 10분 전 알림: 브라우저 알림을 허락했으면 알림으로, 아니면 화면 안 안내로. 기기 안에서만 울린다 (서버 푸시 없음)
function askNotify() { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); } catch { /* 없는 브라우저 */ } }
let holdTimer = 0, cutTimer = 0;
function armHold() {
  clearTimeout(holdTimer);
  const h = myHold(); if (!h || h.alerted) return;
  const wait = h.arrive - HOLD_RULE.alert * 60e3 - Date.now();
  holdTimer = setTimeout(() => {
    const now = myHold(); if (!now || now.at !== h.at) return;
    const a = st.map?.alleys.find((y) => y.id === h.id), msg = N('alert', { s: a ? nameOf(a) : h.name, p: E('h_p')[h.p] });
    let shown = false;
    try { if ('Notification' in window && Notification.permission === 'granted') { new Notification('밤테이블', { body: msg, tag: 'bt-hold' }); shown = true; } } catch { /* 모바일 일부는 서비스 워커 알림만 된다 */ }
    if (!shown || !document.hidden) toast(msg);
    ls.set('hold', JSON.stringify({ ...now, alerted: true }));
  }, Math.max(0, wait));
}
function holdPill() {
  let el = $('#holdPill'); const h = myHold();
  // 취소 마감과 예약 끝 시각에 다시 그려서, 취소 단추와 지난 예약이 저절로 사라진다
  clearTimeout(cutTimer);
  if (h) { const cut = h.arrive - HOLD_RULE.cancel * 60e3; cutTimer = setTimeout(() => { holdPill(); chips(); if ($('#mineT')) $('#hold').innerHTML = mineHtml(); }, (Date.now() < cut ? cut : h.arrive + HOLD_RULE.keep * 60e3) - Date.now() + 50); }
  if (!h || st.route) { el?.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'holdPill'; el.className = 'holdpill chrome'; $('#app').appendChild(el); }
  const a = st.map?.alleys.find((y) => y.id === h.id), canCx = Date.now() < h.arrive - HOLD_RULE.cancel * 60e3;
  el.innerHTML = `<span class="hp-ok">${ICON.ok}</span><span class="hp-t"><b>${esc(N('held'))}, ${esc(a ? nameOf(a) : h.name)}</b><small class="num">${esc(E('h_p')[h.p])}, ${esc(N('at', { t: hmTime(h.arrive) }))}</small></span>
    <button type="button" data-hpgo>${esc(N('go'))}</button>${canCx ? `<button type="button" data-hpcx>${esc(N('cx'))}</button>` : ''}`;
}
document.addEventListener('click', (e) => {
  const p = e.target.closest('#holdPill'); if (!p) return;
  const h = myHold(); if (!h) return holdPill();
  if (e.target.closest('[data-hpgo]')) return startRoute(h.id);
  if (e.target.closest('[data-hpcx]') && Date.now() < h.arrive - HOLD_RULE.cancel * 60e3) { ls.set('hold', ''); clearTimeout(holdTimer); holdPill(); chips(); toast(N('cx_done')); }
});

// 화면 안 길 안내 (12/19 은수: 네이버 지도로 넘기지 않는다). 경로는 서버(/api/route)가 공개 OSRM 도보 경로에 대신 묻는다
// 내 위치는 이 기기에서만 지도에 그린다. 경로를 물을 때만 좌표(약 10m 단위)가 서버를 거쳐 경로 서버로 간다
let me = null, meMk = null, meWatch = null;
function watchMe() {
  if (meWatch !== null || !('geolocation' in navigator) || !BM) return;
  meWatch = navigator.geolocation.watchPosition((p) => {
    showMe(p);
    if (st.route) routeTick();
  }, () => { meWatch = -1; }, { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 });
}
function showMe(p) {
    me = [p.coords.longitude, p.coords.latitude];
    if (!meMk) { const el = document.createElement('div'); el.className = 'me-dot'; el.setAttribute('role', 'img'); el.setAttribute('aria-label', N('r_me')); meMk = new Marker({ element: el }).setLngLat(me).addTo(MAP); } else meMk.setLngLat(me);
}
// 위치 단추: 내 위치를 지도에서 보이는 칸의 가운데로. 위치를 못 받거나 지도(서울) 밖이면 이유를 알리고 대회장을 보여 준다
const ME_T = { ko: ['위치를 받지 못해 대회장을 보여 드려요. 브라우저의 위치 권한을 확인해 주세요.', '서울 밖에 있어 대회장을 보여 드려요.'], en: ['Could not get your location, so here is the venue. Check location permission.', 'You are outside Seoul, so here is the venue.'], ja: ['現在地を取得できないため会場を表示します。位置情報の許可を確認してください。', 'ソウルの外にいるため会場を表示します。'], 'zh-CN': ['无法获取位置，已显示会场。请检查定位权限。', '您在首尔以外，已显示会场。'], 'zh-TW': ['無法取得位置，已顯示會場。請檢查定位權限。', '您在首爾以外，已顯示會場。'] };
function goMe() {
  if (!BM) return;
  const no = (i) => { toast((ME_T[st.lang] || ME_T.en)[i]); if (st.route) return; st.focus = 'near'; chips(); syncMap(); fitAll('near'); };
  if (!('geolocation' in navigator)) return no(0);
  navigator.geolocation.getCurrentPosition((p) => {
    const b = MAP.getMaxBounds();
    if (b && !b.contains([p.coords.longitude, p.coords.latitude])) return no(1);
    showMe(p); BM.ease(...me, Math.max(MAP.getZoom(), 16), pad());
  }, () => no(0), { enableHighAccuracy: true, timeout: 8000, maximumAge: 10000 });
}
const meters = (a, b) => Math.round(Math.hypot((a[1] - b[1]) * 111000, (a[0] - b[0]) * 88200));
async function startRoute(id) {
  const a = st.map?.alleys.find((y) => y.id === id); if (!a || !BM) return;
  $('#hold')?.remove();
  watchMe();
  const to = lightAt(a);
  const from = me || (await new Promise((ok) => { if (!('geolocation' in navigator)) return ok(null); navigator.geolocation.getCurrentPosition((p) => ok([p.coords.longitude, p.coords.latitude]), () => ok(null), { timeout: 6000, maximumAge: 30000 }); }));
  const start = from && meters(from, to) < 20000 ? from : L.venue;
  let r = null;
  try { r = (await j(`/api/route?flng=${start[0]}&flat=${start[1]}&tlng=${to[0]}&tlat=${to[1]}`)).route; } catch { r = null; }
  st.route = { id, to, coords: r?.coords || [start, to], m: r?.m ?? meters(start, to), s: r?.s ?? null, line: !r, venue: !from };
  setSheet(-1); holdPill();
  drawRoute(); routeTick();
  setTimeout(() => { if (!st.route) return; MAP.stop(); MAP.setPadding({ top: 0, bottom: 0, left: 0, right: 0 }); BM.fit(st.route.coords, { ...pad(40), top: innerWidth >= 720 ? 170 : 240, left: (innerWidth >= 720 ? 480 : 0) + 40, right: 60 }); }, 400);   // 시트가 접힌 뒤 재야 지도 칸이 맞다. 앞선 ease가 남긴 지도 여백을 비워야 맞추기가 실패하지 않는다
}
function drawRoute() {
  const data = { type: 'Feature', geometry: { type: 'LineString', coordinates: st.route ? st.route.coords : [] } };
  const go = () => {
    if (MAP.getSource('walk')) return MAP.getSource('walk').setData(data);
    MAP.addSource('walk', { type: 'geojson', data });
    MAP.addLayer({ id: 'walk-case', type: 'line', source: 'walk', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#0F1626', 'line-width': 9, 'line-opacity': 0.9 } });
    MAP.addLayer({ id: 'walk-line', type: 'line', source: 'walk', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#5B9BFF', 'line-width': 5, 'line-dasharray': st.route?.line ? [1.5, 1.5] : [1, 0] } });
  };
  try { go(); } catch { MAP.once('load', go); }   // isStyleLoaded()는 타일을 받는 중에도 false인데 load는 처음 한 번뿐이라 선이 안 그려질 수 있다
}
function routeTick() {
  const r = st.route; if (!r) return;
  let el = $('#routeBar');
  if (!el) { el = document.createElement('div'); el.id = 'routeBar'; el.className = 'routebar chrome'; el.setAttribute('role', 'status'); $('#app').appendChild(el); }
  const a = st.map?.alleys.find((y) => y.id === r.id);
  const left = me && !r.venue ? Math.min(r.m, meters(me, r.to)) : r.m;
  const near = me && !r.venue && meters(me, r.to) < 40;
  el.innerHTML = `<span class="rb-t"><small>${esc(N('r_to', { s: a ? nameOf(a) : '' }))}</small><b class="num">${near ? esc(N('r_arr')) : `${esc(N('min', { n: walkMin(left / 1.3) }))}, ${esc(N('r_m', { n: left }))}`}</b>${r.line ? `<small class="rb-w">${esc(N('r_line'))}</small>` : r.venue ? `<small class="rb-w">${esc(N('r_venue'))}</small>` : ''}<small class="rb-by">${esc(N('r_by'))}</small></span><button type="button" data-rend>${esc(N('r_end'))}</button>`;
}
document.addEventListener('click', (e) => {
  if (!e.target.closest('#routeBar [data-rend]')) return;
  st.route = null; $('#routeBar')?.remove(); drawRoute(); holdPill();
});
// 5개 밖의 언어 (12/19 은수): 화면을 영어로 두고 브라우저 번역이나 Google 번역으로 넘긴다.
// Google에는 공개 주소(첫 화면, 영어)만 보낸다. 테이블 번호, 앉은 기록, 기기 표시 같은 주소 뒤 값은 붙이지 않는다
const OTHER_TXT = '🌐 Other, Otros, Autres, Khác';
function openOther() {
  st.lang = 'en'; ls.set('lang', 'en'); render(); loadMap();
  const tl = (navigator.language || 'en').toLowerCase().startsWith('zh') ? navigator.language : (navigator.language || 'en').split('-')[0];
  const url = `https://translate.google.com/translate?sl=en&tl=${encodeURIComponent(tl)}&u=${encodeURIComponent(location.origin + '/?lang=en')}`;
  $('#other')?.remove();
  const el = document.createElement('div'); el.className = 'intro'; el.id = 'other';
  el.innerHTML = `<div class="intro-card" role="dialog" aria-modal="true" aria-labelledby="otherT" lang="en">
    <div class="hold-h"><small>🌐</small><h2 id="otherT" class="other-h">Any other language</h2></div>
    <p class="intro-how">Bam Table is written in Korean, English, Japanese and Chinese. For any other language, use your browser’s translation. Chrome: ⋮ menu → Translate. Safari: aA → Translate. Samsung Internet: ≡ → Translate.</p>
    <a class="intro-go hold-go" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open in Google Translate</a>
    <p class="hold-demo">Only this page’s public address goes to Google. Your table, order and rating are not sent.</p>
    <button type="button" class="hold-x" data-ox>Close</button></div>`;
  el.addEventListener('click', (e) => { if (e.target === el || e.target.closest('[data-ox]')) el.remove(); });
  $('#app').appendChild(el);
}
function showIntro() {
  const el = document.createElement('div'); el.className = 'intro'; el.id = 'intro'; el.innerHTML = introHtml();
  el.addEventListener('click', (e) => {
    const l = e.target.closest('[data-ilang]');
    if (l) { st.lang = l.dataset.ilang; ls.set('lang', st.lang); el.innerHTML = introHtml(); render(); loadMap(); el.querySelector(`[data-ilang="${st.lang}"]`)?.focus(); return; }
    if (e.target.closest('[data-lother]')) { ls.set(st.view === 'table' ? 'intro1' : 'intro0', '1'); el.remove(); return openOther(); }
    if (e.target.closest('[data-itour]')) { ls.set('intro0', '1'); return; }
    if (e.target.closest('[data-igo]')) { ls.set(st.view === 'table' ? 'intro1' : 'intro0', '1'); el.remove(); watchMe(); }
  });
  $('#app').appendChild(el);
  requestAnimationFrame(() => el.querySelector('[aria-checked="true"]')?.focus());
}

// ---------------- 동작 ----------------
// 아래 창의 높이: -1 손잡이만(지도가 다 보이게), 0 접힘, 1 반, 2 전체
function setSheet(lv) {
  st.sheetOpen = lv > 0; st.sheetFull = lv === 2; st.sheetMin = lv < 0;
  sheet.classList.toggle('closed', lv < 1); sheet.classList.toggle('min', lv < 0); sheet.classList.toggle('full', lv === 2);
  if (lv < 1) sheet.scrollTop = 0;
}
// 누른 빛을 창 위에 남은 지도 가운데로. 창은 아직 펼쳐지는 중이라 재지 않고, app.css에 적힌 다 펼친 높이(56%, 야장 62%)로 셈한다
function focusLight(id) {
  const a = st.map?.alleys.find((x) => x.id === id) || st.menu?.alley; if (!a || !BM) return;
  const p = pad(); if (innerWidth < 720) p.bottom = innerHeight * (st.view === 'table' ? 0.62 : 0.56) + 8;
  setTimeout(() => { if (st.route || (st.view === 'table' ? st.alley : st.nowSel) !== id) return; BM.ease(...lightAt(a), Math.max(MAP.getZoom(), 16), p); }, 60);
}
// 폰에서 창을 끌어올리고 끌어내린다. 손잡이와 제목 줄은 언제나, 내용은 더 스크롤할 것이 없는 방향일 때만 창을 움직인다
sheet.addEventListener('touchstart', (e) => {
  if (innerWidth >= 720 || e.touches.length > 1) return;
  const el = e.target, x0 = e.touches[0].clientX, y0 = e.touches[0].clientY, h0 = sheet.getBoundingClientRect().height;
  const lv = !st.sheetOpen ? (st.sheetMin ? -1 : 0) : st.sheetFull ? 2 : 1, head = !!el.closest('.grab, .hrow, .head');
  let mode = null, up = 0;
  const move = (ev) => {
    const t = ev.touches[0], dx = t.clientX - x0; up = y0 - t.clientY;
    if (!mode) {
      if (!dx && !up) return;
      mode = Math.abs(up) > Math.abs(dx) && (head || (up > 0 ? lv < 2 : sheet.scrollTop <= 0)) ? 'drag' : 'scroll';
      if (mode === 'drag') { sheet.classList.remove('closed', 'min'); sheet.style.transition = 'none'; }
    }
    if (mode !== 'drag') return;
    if (ev.cancelable) ev.preventDefault();
    sheet.style.setProperty('max-height', Math.max(44, Math.min(innerHeight - 116, h0 + up)) + 'px', 'important');
  };
  const end = (ev) => {
    el.removeEventListener('touchmove', move); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end);
    if (mode !== 'drag') return;
    void sheet.offsetHeight; sheet.style.transition = ''; sheet.style.removeProperty('max-height');
    // 끈 방향에 있는 높이 가운데 손을 뗀 곳에서 가장 가까운 것. 조금(40px)만 움직였으면 제자리
    const H = { '-1': 44, 0: st.view === 'home' ? 176 : 80, 1: innerHeight * 0.55, 2: innerHeight - 116 }, now = h0 + up;
    const to = [-1, 0, 1, 2].filter((k) => up > 0 ? k > lv : k < lv).sort((a, b) => Math.abs(H[a] - now) - Math.abs(H[b] - now))[0];
    setSheet(ev.type === 'touchcancel' || Math.abs(up) < 40 || to == null ? lv : to);
  };
  // 끄는 중에 목록이 새로 그려져도 놓치지 않게, 누른 요소에 직접 단다
  el.addEventListener('touchmove', move, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
}, { passive: false });
sheet.addEventListener('click', async (e) => {
  // 손잡이, 제목 줄을 누르면 목록을 펼치고 접는다. 접혀 있을 때는 어디를 눌러도 펼친다 (단추 빼고)
  const fold = e.target.closest('.grab, .hrow h1, .head h2');
  if (innerWidth < 720 && (fold || (!st.sheetOpen && !e.target.closest('button')))) return setSheet(st.sheetOpen ? 0 : 1);
  if (e.target.closest('a')) return;   // 길찾기 같은 링크는 그대로 연다
  const b = e.target.closest('button, li.alley-row, li.shop-row, li.ng');
  if (!b) return;
  if (b.dataset.act === 'share' && st.menu) return shareAlley(st.menu.alley);
  if (b.dataset.act === 'home') return openRide();
  if (b.dataset.hold) return openHold(b.dataset.hold);
  if (b.dataset.route) return startRoute(b.dataset.route);
  if (b.dataset.ngsort) { st.ngSort = b.dataset.ngsort; return render(); }
  if (b.dataset.qi || b.dataset.qd) { const [sh, it] = (b.dataset.qi || b.dataset.qd).split('|'), c = (st.cart[sh] ||= {}); c[it] = Math.max(0, Math.min(20, (c[it] || 0) + (b.dataset.qi ? 1 : -1))); if (!c[it]) delete c[it]; return render(); }
  if (b.dataset.pay) { st.paying = true; render(); requestAnimationFrame(() => $('#rateBox')?.scrollIntoView({ block: 'start', behavior: 'smooth' })); return; }
  if (b.dataset.order) {
    const sh = b.dataset.order, items = Object.entries(st.cart[sh] || {}).map(([id, n]) => ({ id, n }));
    b.disabled = true;
    try { st.orders[sh] = await j('/api/order', { sitting: st.sitting, shop: sh, items }); st.cart[sh] = {}; ls.set('ordered', String(Date.now())); } catch (err) { toast(`${E('o_fail')}: ${err.message || err}`); }
    return render();
  }
  if (b.dataset.go === 'back') return back();
  if (b.dataset.grp) { st.grp.has(b.dataset.grp) ? st.grp.delete(b.dataset.grp) : st.grp.add(b.dataset.grp); return render(); }
  if (b.dataset.repx !== undefined) { st.reportFor = null; return render(); }
  if (b.dataset.ride !== undefined) { st.ride = b.dataset.ride; ls.set('ride', st.ride); back(); toast(st.ride ? U('rideOn', { s: E('stn', st.map.home.trains.find((t) => t.station_ko === st.ride)) }) : U('rideOff')); return; }
  if (b.dataset.see) { e.stopPropagation(); st.focus = b.dataset.see; return fitAll(b.dataset.see); }
  if (b.dataset.go === 'guide') return go(() => { st.view = 'guide'; render(); sheet.scrollTop = 0; });
  if (b.dataset.go === 'home') return back();
  if (b.dataset.alley) return openAlley(b.dataset.alley);
  if (b.dataset.hop) { b.classList.remove('hop'); void b.offsetWidth; b.classList.add('hop'); return; }
  if (b.dataset.ng) { if (st.nowSel !== b.dataset.ng) return openNow(b.dataset.ng); st.nowSel = null; return render(); }
  if (b.dataset.rt) { if (b.dataset.rt === 'send') return sendRate(); rateTap(st.rate, b.dataset.rt); return render(); }
  if (b.dataset.repopen) { st.reportFor = b.dataset.repopen; return render(); }
  if (b.dataset.toggle) { const id = b.dataset.toggle; st.open.has(id) ? st.open.delete(id) : st.open.add(id); st.sel = st.menu.shops.findIndex((x) => x.id === id); return render(); }
  if (b.dataset.rep) {
    try { await j('/api/report', { sitting: st.sitting, shop: b.dataset.shop, k: b.dataset.rep }); toast(T('reported')); } catch (err) { toast(String(err.message || err)); }
    st.reportFor = null; return render();
  }
  if (b.matches('li.shop-row')) { st.sel = +b.dataset.i; const s = st.menu.shops[st.sel]; if (s && s.menu.length) st.open.add(s.id); render(); if (s && BM) BM.ease(s.lng, s.lat, Math.max(MAP.getZoom(), 16.7), pad(40)); }
});

async function openAlley(id, push = true) {
  if (push) { trail.push(snap()); try { history.pushState({ bt: trail.length }, ''); } catch { /* */ } }
  st.rate = newRate(); st.alley = id; st.view = 'table'; st.sel = -1; st.menu = null; st.code = null; st.sitting = null; st.msg = ''; st.open = new Set();
  render();
  await loadMenu();
}
async function loadMenu() {
  try { st.menu = await j(`/api/menu?alley=${encodeURIComponent(st.alley)}${st.sitting ? '&sitting=' + st.sitting : ''}`); } catch (err) { st.msg = String(err.message || err); }
  render();
  if (st.menu) fitTable();
}
function fitTable() {
  if (innerWidth < 720) return focusLight(st.alley);   // 폰은 창 위 지도가 좁아 빛을 가운데에 둔다
  const pts = [[st.menu.alley.lng, st.menu.alley.lat], ...st.menu.shops.map((s) => [s.lng, s.lat]), ...(AL?.streets?.[st.alley]?.line || [])];
  requestAnimationFrame(() => fit(pts));
}
function fitAll(k = 'near') {
  if (!st.map || !L) return;
  const xs = k === 'all' ? st.map.alleys : MOODS.includes(k) ? st.map.alleys.filter(inMood) : (groupsOf(st.map).find(([g]) => g === k) || [, []])[1];
  requestAnimationFrame(() => fit(k === 'near' ? [L.venue, ...xs.map((a) => [a.lng, a.lat])] : xs.map((a) => [a.lng, a.lat])));
}
// 테이블 QR로 들어오면 앉은 기록을 만들고 번호를 받는다. 가게가 확인하면 도장이 찍힌다
async function sitDown() {
  try {
    const s = await j('/api/visit', { alley: st.alley, table: st.tableNo, g: GID, lang: st.lang, from: recall('from') || undefined });
    ls.set('from', '');
    st.sitting = s.sitting; st.code = s.code;
  } catch (err) { st.msg = String(err.message || err); }
  await loadMenu();
  const first = st.sitting && st.menu?.shops.find((s) => s.menu.length); if (first) { st.open.add(first.id); render(); }
  every(3000, async () => { if (st.view === 'table' && st.sitting) { const before = JSON.stringify(st.menu?.shops.map((x) => x.visited)); try { const m = await j(`/api/menu?alley=${st.alley}&sitting=${st.sitting}`); if (JSON.stringify(m.shops.map((x) => x.visited)) !== before) {
      // 가게가 방금 번호를 확인했다: 도장이 찍히는 순간을 보여 준다
      const was = new Set((st.menu?.shops || []).filter((x) => x.visited).map((x) => x.id));
      const fresh = m.shops.filter((x) => x.visited && !was.has(x.id));
      const selId = st.menu?.shops[st.sel]?.id; st.menu = m; st.sel = selId ? m.shops.findIndex((x) => x.id === selId) : st.sel; st.fresh = new Set(fresh.map((x) => x.id)); render();
      if (fresh.length) { toast(E('stamped', { s: fresh[0].name })); try { navigator.vibrate?.(60); } catch { /* */ } setTimeout(() => { st.fresh = new Set(); }, 1600); }
    } } catch { /* 다음에 */ } } });
}

const menuEl = $('#langMenu');
// 위쪽 찾기 칸: 야장(골목) 이름, 동 이름, 야장에 테이블을 내놓은 가게 이름. 고르면 그 야장을 연다
const qIn = $('#qIn'), qRes = $('#qRes');
function searchHits(t) {
  const n = (x) => String(x || '').toLowerCase().replace(/\s+/g, ''), k = n(t);
  if (!k || !st.map) return [];
  const out = [];
  for (const a of st.map.alleys) {
    const shop = (st.now?.alleys.find((x) => x.id === a.id)?.names || []).find((nm) => n(nm).includes(k));
    if ([a.name, a.name_en, nameOf(a), a.dong, a.dong_en].some((v) => n(v).includes(k)) || shop) out.push({ a, shop });
  }
  const rank = (x) => (x.a.role === 'demo' || x.a.role === 'pilot' ? 0 : x.a.role === 'dalbit' ? 1 : 2);
  return out.sort((x, y) => rank(x) - rank(y)).slice(0, 6);
}
function showSearch() {
  const hits = searchHits(qIn.value);
  if (!qIn.value.trim()) { qRes.hidden = true; return; }
  qRes.innerHTML = hits.length ? hits.map(({ a, shop }) => `<li role="option"><button type="button" data-qa="${esc(a.id)}"><b>${esc(nameOf(a))}</b><small>${esc([shop, tagOf(a.role)].filter(Boolean).join(SEP()))}</small></button></li>`).join('') : `<li class="none">${esc(E('q_none'))}</li>`;
  qRes.hidden = false;
}
qIn.addEventListener('input', showSearch);
qIn.addEventListener('focus', showSearch);
qIn.addEventListener('keydown', (e) => { if (e.key === 'Escape') { qIn.value = ''; qRes.hidden = true; qIn.blur(); } if (e.key === 'Enter') { const b = qRes.querySelector('[data-qa]'); if (b) b.click(); } });
qRes.addEventListener('click', (e) => {
  const b = e.target.closest('[data-qa]'); if (!b) return;
  const a = st.map.alleys.find((x) => x.id === b.dataset.qa); qRes.hidden = true; qIn.value = ''; qIn.blur();
  if (!a) return;
  if (st.view === 'home' && st.now?.alleys.some((x) => x.id === a.id)) openNow(a.id);
  else openAlley(a.id);
});
document.addEventListener('click', (e) => { if (!e.target.closest('.qbox, #qRes')) qRes.hidden = true; });
$('#langBtn').addEventListener('click', () => {
  menuEl.innerHTML = LANGS.map(([k, n]) => `<li><button type="button" role="option" data-lang="${k}" aria-selected="${k === st.lang}">${esc(n)}<span>${k}</span></button></li>`).join('') + `<li><button type="button" role="option" data-lother="1" aria-selected="false">${OTHER_TXT}<span></span></button></li>`;
  menuEl.hidden = !menuEl.hidden;
});
menuEl.addEventListener('click', (e) => { if (e.target.closest('[data-lother]')) { menuEl.hidden = true; return openOther(); } const b = e.target.closest('[data-lang]'); if (b) { menuEl.hidden = true; st.lang = b.dataset.lang; ls.set('lang', st.lang); render(); loadMap(); } });
document.addEventListener('click', (e) => { if (!menuEl.hidden && !e.target.closest('#langMenu, #langBtn')) menuEl.hidden = true; });


function tick() { $('#clock').textContent = nowDate().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Seoul' }); }
let mapJson = '';
async function loadMap() {
  lastPoll = Date.now();
  try { const m = await j(`/api/map?lang=${encodeURIComponent(st.lang === 'ko' ? 'ko' : 'en')}${AT ? '&at=' + encodeURIComponent(nowDate().toISOString()) : ''}`); const k = JSON.stringify(m); if (k === mapJson) return; mapJson = k; st.map = m; } catch { return; /* 지도 없이도 테이블 화면은 된다 */ }
  render();
}

// 실시간 값 받기: 화면이 꺼져 있거나 다른 앱을 보고 있으면 쉬고, 돌아오면 바로 한 번 받는다
let lastPoll = 0;
function every(ms, fn) { setInterval(() => { if (!document.hidden) fn(); }, ms); }
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - lastPoll > 30000) loadMap(); });
(async () => {
  render(); tick(); setInterval(tick, 10000);
  // 식당 불빛 자료(lights.json 218KB, lights_info.json 380KB)는 더 받지 않는다. 대회장 위치만 쓴다 (data/lights.json의 venue)
  L = { venue: [127.058195, 37.54142] };
  try { AL = await fetch('/data/alleys.json').then((r) => r.json()); } catch { /* 지도 없이 */ }
  if (AL) AL.streets = await fetch('/data/streets.json').then((r) => r.json()).then((d) => d.alleys).catch(() => null);   // 없으면 예전처럼 구역으로 그린다
  // 식당 불빛 5,637개는 손님 지도에 그리지 않는다: 손님 앱은 야장 세 곳으로 안내한다 (12/18 은수 결정). L은 대회장 위치와 층 정보로만 쓴다
  await loadMap();
  loadNow(); every(30000, loadNow);
  fetch('/api/cfg').then((r) => r.json()).then((c) => { GKEY = c.gmaps || null; }).catch(() => {});
  if (q.has('intro') || !ls.get(st.view === 'table' ? 'intro1' : 'intro0')) showIntro(); else watchMe();
  holdPill(); armHold(); every(30000, holdPill);
  // 다른 가게가 자리가 없어 넘긴 손님: 그 가게에서 가까운 테이블 골목을 먼저 연다 (어느 가게인지는 보이지 않는다)
  const from = !tParam && q.get('from') ? await j('/api/near?from=' + encodeURIComponent(q.get('from'))).catch(() => null) : null;
  if (from) ls.set('from', `${q.get('from')}@${Date.now()}`);
  if (st.view === 'table') await sitDown(); else if (from?.alley) await openAlley(from.alley, false); else if (q.get('a') && st.map?.alleys.some((x) => x.id === q.get('a'))) await openAlley(q.get('a'), false); else fitAll();
  every(60000, loadMap);
})();
