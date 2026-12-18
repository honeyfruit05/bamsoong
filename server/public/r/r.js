import { loopHtml } from '/loop.js';
import { introOnce, openIntro, INTRO } from '/intro.js';
// 주민 입구 QR: /r/?a=<골목>. 12/19부터 '시끄러워요' 소음 신고만, 하루 한 번. 이웃 점수 기본은 S-DoT 소음으로 자동
// 위치를 허락하면 함께 보낸다. 약속 가게에서 30m 안이면 서버가 세지 않는다 (가게가 스스로 누르는 것을 막는다)
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get: (k) => { try { return localStorage.getItem('bt_' + k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem('bt_' + k, v); } catch { /* */ } } };
const GID = (() => { let g = ls.get('gid'); if (!/^[0-9a-f]{16}$/.test(g || '')) { g = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join(''); ls.set('gid', g); } return g; })();
const alley = new URLSearchParams(location.search).get('a') || 'DEMO';
const ICON = {
  quiet: '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M23 6a11 11 0 1 0 5 16A12 12 0 0 1 23 6z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>',
  noisy: '<svg viewBox="0 0 34 34" aria-hidden="true"><path d="M5 13h5l7-6v20l-7-6H5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M22 12c2 2.5 2 7.5 0 10M26 8c4 5 4 13 0 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>'
};
let d = null, err = '';
const kst = (iso) => new Date(Date.parse(iso) + 9 * 3600e3).toISOString().slice(5, 16).replace('-', '/').replace('T', ' ');
// 위치는 3초까지만 기다린다. 거절하거나 늦으면 위치 없이 보낸다
const where = () => new Promise((ok) => { if (!navigator.geolocation) return ok(null); navigator.geolocation.getCurrentPosition((p) => ok({ lat: p.coords.latitude, lng: p.coords.longitude }), () => ok(null), { timeout: 3000, maximumAge: 0 }); });
async function load(v) {
  try {
    const pos = v === 'noisy' ? await where() : null;
    const r = await fetch(v ? '/api/vote' : `/api/vote?alley=${encodeURIComponent(alley)}&g=${GID}`, v ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ alley, v, g: GID, ...(pos || {}) }) } : undefined);
    const j = await r.json(); if (!r.ok) throw new Error(j.error); d = j; err = '';
  } catch (e) { err = String(e.message || e); }
  render();
}
function render() {
  if (!d) { $('#main').innerHTML = `<p class="kicker"><b>밤테이블</b> 소음 신고</p><p>${esc(err || '…')}</p>`; return; }
  const t = d.today && d.today.startsWith('noisy') ? 'noisy' : d.today, venue = !!d.alley.entrance, s = d.sdot;
  const wk = d.alley.since ? `본선 시작 뒤 (${kst(d.alley.since)}부터)` : '이번 주';
  $('#main').innerHTML = `
    <p class="kicker"><b>밤테이블</b> 소음 신고${venue ? `, ${esc(d.alley.entrance)}` : ''}</p>
    <h1>${esc(d.alley.name)}</h1>
    ${venue
      ? '<p>오늘 밤 이 골목의 주민은 밤새 개발하는 참가자예요. 야장 테이블 때문에 집중이 어렵다면 눌러 주세요. 괜찮으면 누르지 않아도 돼요.</p>'
      : '<p>야장 소리 때문에 불편하면 눌러 주세요. 하루 한 번, 괜찮으면 누르지 않아도 돼요.</p>'}
    <div class="votes" role="group" aria-label="오늘 밤 골목">
      <button class="noisy one" type="button" data-v="noisy" aria-pressed="${t === 'noisy'}" ${t ? 'disabled' : ''}>${ICON.noisy}시끄러워요</button>
    </div>
    ${t ? `<p class="done">오늘 신고를 남겼어요. 내일 다시 누를 수 있어요. <button type="button" class="undo" data-v="undo">잘못 눌렀어요, 취소</button></p>` : ''}
    <h2 class="lh">신고가 가는 곳</h2>
    ${loopHtml(d.loop, { mark: 'neighbor' })}
    <p class="foot" style="margin-top:6px">이웃 점수(35점)는 S-DoT 밤 소음으로 매일 자동으로 매겨요. 신고 1건마다 ${d.pts || 2}점이 깎이고, 신고가 없으면 깎이지 않아요. 골목 점수가 ${d.loop?.rules.keep || 60}점 밑으로 가면 다음 주 테이블과 마감 시각이 줄어요.</p>
    <dl class="rows">
      <div><dt>${wk} 소음 신고</dt><dd>${d.week.noisy}건</dd></div>
      ${s ? `<div><dt>${esc(d.alley.dong)} 주거지역 소음 (22~01시)</dt><dd>평균 ${s.mean}dB</dd></div><div><dt>50dB 주의선을 넘은 시간</dt><dd>${Math.round(s.over50 * 1000) / 10}%</dd></div>` : ''}
    </dl>
    <p class="foot">${venue ? '본선 대회장 시연 기록이에요. 실제 성수 골목의 평가가 아니에요. ' : ''}${s ? `소음은 서울시 S-DoT 센서 ${s ? s.sensors + '개의' : ''} 동 단위 참고값이에요 (${esc(d.sdot_period || '')}). 골목 하나의 소리가 아니고, 법정 측정값도 아니에요. ` : ''}개인 정보는 받지 않고, 이 기기에서 하루 한 번만 셉니다. 약속 가게에서 ${d.near_m || 30}m 안에서 보낸 신고는 세지 않아요. 본사업에서는 동 주민센터 QR 같은 본인 확인을 붙일 계획이에요.</p>
    <p class="foot"><button type="button" class="xhelp" data-help>이 화면 안내 다시 보기</button></p>
    ${err ? `<p class="foot">${esc(err)}</p>` : ''}`;
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-help]')) return openIntro('resident', INTRO.resident); const b = e.target.closest('[data-v]'); if (b && !b.disabled) load(b.dataset.v); });
load();
introOnce('resident', INTRO.resident);
setInterval(() => load(), 30000);
