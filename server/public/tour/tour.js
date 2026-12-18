// 3분 체험: 한 사람이 폰 하나로 손님 → 가게 → 골목 평가 → 주민 → 성적표를 차례로 해 본다
// 기록은 실제 API로 남긴다. 대회장 골목(DEMO)과 가상 가게 밤숭이네(S99901)에서만 돈다
import { LANGS, I18N } from '/tour/text.js';
import { RATE, newRate, rateTap, rateHtml, charHtml } from '/rate.js';
const ALLEY = 'DEMO', SHOP = 'S99901';
const ICON = {
  quiet: '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M23 6a11 11 0 1 0 5 16A12 12 0 0 1 23 6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  noisy: '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M5 13h5l7-6v20l-7-6H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M22 12c2 2.5 2 7.5 0 10M26 8c4 5 4 13 0 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
};
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get: (k) => { try { return localStorage.getItem('bt_' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('bt_' + k, v); } catch { /* 저장 불가 */ } } };
// 손님 지도, 주민 화면과 같은 기기 번호를 쓴다 (같은 사람을 두 번 세지 않게)
const GID = (() => { let g = ls.get('gid'); if (!/^[0-9a-f]{16}$/.test(g || '')) { g = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join(''); ls.set('gid', g); } return g; })();
function pickLang(c) {
  c = String(c || 'en').toLowerCase();
  if (/^zh-(tw|hk|mo|hant)/.test(c)) return 'zh-TW';
  if (c.startsWith('zh')) return 'zh-CN';
  const b = c.split('-')[0];
  return ['en', 'ko', 'ja'].includes(b) ? b : 'en';
}
let lang = pickLang(new URLSearchParams(location.search).get('lang') || ls.get('lang') || navigator.language);
const T = (k, v = {}) => String(I18N[lang][k]).replace(/\{(\w)\}/g, (_, x) => v[x] ?? '');

// 새로 고쳐도 이어 간다. 손님 번호는 3시간만 쓸 수 있어서 그 무렵이 된 체험은 처음부터 시작한다
const fresh = () => ({ step: 1, table: 1 + Math.floor(Math.random() * 40), before: null, sit: null, checked: null, rated: false, vote: null });
let s = (() => { try { const x = JSON.parse(ls.get('tour')); return x?.sit && Date.now() - Date.parse(x.sit.at) < 170 * 60e3 ? x : fresh(); } catch { return fresh(); } })();
let busy = false, err = '', typed = null, shop = null, after = null, menu = null, mine = newRate();

async function api(p, body) {
  const r = await fetch(p, body ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : undefined);
  const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || r.status); e.status = r.status; throw e; }
  return d;
}
const loop = async () => (await api(`/api/menu?alley=${ALLEY}`)).loop;
const loadShop = async () => { shop = await api(`/api/bshop/${SHOP}/home`); };
const vote = async (v) => { s.vote = (await api('/api/vote', { alley: ALLEY, v, g: GID })).today; };

// 걸음마다 먼저 읽어 둘 것
async function enter() {
  if (s.step === 2) await loadShop();
  if (s.step === 3) { menu = await api(`/api/menu?alley=${ALLEY}&sitting=${s.sit.sitting}`); s.rated = menu.rated; }   // 이 자리에서 이미 남긴 평가
  if (s.step === 4) s.vote = (await api(`/api/vote?alley=${ALLEY}&g=${GID}`)).today;   // 오늘 이미 평가한 기기
  if (s.step === 5) after = await loop();
}
const DO = {
  async sit() {
    const before = await loop();
    s.sit = await api('/api/visit', { alley: ALLEY, table: s.table, g: GID, lang, tour: true });
    s.table = s.sit.table; s.before = before;
  },
  async check() {
    const code = typed ?? s.sit.code;
    try { s.checked = (await api('/api/confirm', { shop: SHOP, code })).table; typed = null; }
    catch (e) {
      if (e.status !== 404) throw e;
      if (code === s.sit.code) { s = fresh(); typed = null; err = T('expired'); } else err = T('wrong', { c: s.sit.code });
      return;
    }
    await loadShop();
  },
  async rate() { await api('/api/rate', { sitting: s.sit.sitting, ...mine, lang }); s.rated = true; mine = newRate(); },
  quiet: () => vote('quiet'), noisy: () => vote('noisy'), undo: () => vote('undo'),
  async next() { s.step++; await enter(); },
  async again() { s.step = 1; after = null; },
  retry: enter
};
async function run(k) {
  if (busy) return;
  const from = s.step; busy = k; err = ''; render();
  try { await DO[k](); } catch { err = T('err'); }
  busy = false; ls.set('tour', JSON.stringify(s)); render();
  if (s.step !== from) { scrollTo(0, 0); $('#th').focus({ preventScroll: true }); }
}

const btn = (k, label, cls = '') => `<button type="button" class="btn wide ${cls}" data-do="${k}" ${busy ? 'disabled' : ''}>${esc(busy === k ? T('busy') : label)}</button>`;
const next = () => btn('next', T('n' + s.step));
const f1 = (x) => (x == null ? '-' : String(Math.round(x * 10) / 10));
const waiting = () => (err ? btn('retry', T('retry'), 'ghost') : `<p>${esc(T('wait'))}</p>`);
const VIEW = {
  1: () => `<div class="tcard"><p class="tname">${esc(T('place'))}</p>${s.sit ? `<p class="tcode num" aria-label="${esc(T('code'))} ${esc(s.sit.code)}">${esc(s.sit.code)}</p><p class="msg ok">${esc(T('d1', { n: s.table }))}</p>` : ''}</div>
    ${s.sit ? next() : btn('sit', T('b1', { n: s.table }))}`,
  2: () => (!shop ? waiting() : `<div class="tcard"><p class="tname">${esc(shop.shop.name)}</p><p class="tsub num">${esc(T('today', { n: shop.today.visits }))}</p>
      ${s.checked ? `<p class="msg ok">${esc(T('d2', { n: s.checked }))}</p>` : `<form class="codein" id="tform"><input id="tcode" class="num" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${esc(T('code'))}" value="${esc(typed ?? s.sit.code)}"><button class="btn" ${busy ? 'disabled' : ''}>${esc(T(busy ? 'busy' : 'b2'))}</button></form>`}</div>
    ${s.checked ? next() : ''}`),
  3: () => (!menu ? waiting() : s.rated ? `<p class="rated">${esc(RATE[lang].done)}</p>${next()}` : rateHtml(mine, menu.shops.filter((x) => x.visited), lang, busy, menu.alley?.name || '')),
  4: () => `<div class="votes" role="group" aria-label="${esc(T('h4'))}">${['quiet', 'noisy'].map((k) => `<button type="button" class="${k}" data-do="${k}" aria-pressed="${s.vote === k}" ${s.vote || busy ? 'disabled' : ''}>${ICON[k]}${esc(T(busy === k ? 'busy' : k))}</button>`).join('')}</div>
    ${s.vote ? `<p class="done">${esc(T('d4'))} <button type="button" class="undo" data-do="undo">${esc(T('undo'))}</button></p>${next()}` : ''}`,
  5: () => {
    if (!after) return waiting();
    const b = s.before, a = after, R = a.rules, d = Math.round((a.trend.score - b.trend.score) * 10) / 10;
    const row = (k, x, y) => `<tr${x !== y ? ' class="ch"' : ''}><th scope="row">${esc(T(k))}</th><td class="num">${esc(x)}</td><td class="num">${esc(y)}</td></tr>`;
    const two = (k, unit, get) => row(k, T(unit, { n: f1(get(b)) }), T(unit, { n: f1(get(a)) }));
    return `<p class="tres ${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${esc(d ? T(d > 0 ? 'up' : 'down', { n: f1(Math.abs(d)) }) : T('same'))}</p>
    <table class="tcmp"><thead><tr><td></td><th scope="col">${esc(T('was'))}</th><th scope="col">${esc(T('now'))}</th></tr></thead><tbody>
      ${two('r_sit', 'cnt', (l) => l.sittings)}${two('r_visit', 'cnt', (l) => l.visits)}${two('r_rate', 'cnt', (l) => l.rating?.n || 0)}${two('r_quiet', 'cnt', (l) => l.quiet)}${two('r_noisy', 'cnt', (l) => l.noisy)}
      ${two('r_score', 'pts', (l) => l.trend.score)}${two('r_tables', 'tb', (l) => l.trend.tables)}${row('r_close', b.trend.close_at, a.trend.close_at)}
    </tbody></table>
    ${charHtml(a, lang, true)}
    <p class="tsum">${esc(T('sum'))}</p>
    <p class="foot">${esc(T('rule', { g: R.w.guest, b: R.w.neighbor, p: R.w.promise, a: R.good, t: R.tables, m: R.minutes, k: R.keep }))} ${esc(T('base', { n: a.tables, c: a.close_at }))}${a.trend.provisional && a.trend.need ? ' ' + esc(T('need', { n: a.trend.need })) : ''}</p>
    <a class="btn wide" href="/ops/">${esc(T('ops'))}</a><p class="foot tight">${esc(T('opsn'))}</p>
    <a class="btn wide ghost" href="/">${esc(T('map'))}</a>
    <p class="foot">${esc(T('others'))} ${esc(T('same3'))}</p>
    <p class="foot tight"><button type="button" class="undo" data-do="again">${esc(T('again'))}</button></p>`;
  }
};
function render() {
  document.documentElement.lang = lang; document.title = T('doc');
  $('#main').innerHTML = `
    <header class="ttop"><p class="kicker"><b>밤테이블</b> ${esc(T('kick'))}</p><select class="tlang" id="tlang" aria-label="${esc(T('lang'))}">${LANGS.map(([k, n]) => `<option value="${k}" ${k === lang ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></header>
    <p class="tmode">${esc(T('mode'))}</p>
    <ol class="tsteps">${I18N[lang].who.map((w, i) => `<li class="${i + 1 < s.step ? 'past' : i + 1 === s.step ? 'cur' : ''}" ${i + 1 === s.step ? 'aria-current="step"' : ''}><i class="num">${i + 1}</i>${esc(w)}</li>`).join('')}</ol>
    <p class="tpos num">${esc(T('pos', { n: s.step }))}</p>
    <h1 id="th" tabindex="-1">${esc(T('h' + s.step))}</h1>
    ${s.step < 5 ? `<p>${esc(T('p' + s.step))}</p>` : ''}
    <div aria-live="polite">${VIEW[s.step]()}${err ? `<p class="msg no" role="alert">${esc(err)}</p>` : ''}</div>
    ${s.step < 5 ? `<p class="foot"><a class="backlink" href="/">${esc(T('quit'))}</a></p>` : ''}`;
}
document.addEventListener('click', (e) => {
  const r = e.target.closest('[data-rt]'); if (!r || r.disabled || busy) return;
  if (r.dataset.rt === 'send') return run('rate');
  rateTap(mine, r.dataset.rt); render();
});
document.addEventListener('click', (e) => { const b = e.target.closest('[data-do]'); if (b && !b.disabled) run(b.dataset.do); });
document.addEventListener('input', (e) => { if (e.target.id === 'tcode') typed = e.target.value.trim(); });
document.addEventListener('submit', (e) => { e.preventDefault(); run('check'); });
document.addEventListener('change', (e) => { if (e.target.id === 'tlang') { lang = e.target.value; ls.set('lang', lang); history.replaceState(null, '', '/tour/'); err = ''; render(); $('#tlang').focus(); } });
if (s.step > 1) run('retry'); else render();
