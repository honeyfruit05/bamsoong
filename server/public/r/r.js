import { loopHtml } from '/loop.js';
import { introOnce, openIntro, INTRO } from '/intro.js';
// 주민 입구 QR: /r/?a=<골목>. 하루 한 번 조용해요 또는 시끄러워요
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
async function load(v) {
  try {
    const r = await fetch(v ? '/api/vote' : `/api/vote?alley=${encodeURIComponent(alley)}&g=${GID}`, v ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ alley, v, g: GID }) } : undefined);
    const j = await r.json(); if (!r.ok) throw new Error(j.error); d = j; err = '';
  } catch (e) { err = String(e.message || e); }
  render();
}
function render() {
  if (!d) { $('#main').innerHTML = `<p class="kicker"><b>밤테이블</b> 주민 평가</p><p>${esc(err || '…')}</p>`; return; }
  const t = d.today, venue = !!d.alley.entrance, s = d.sdot;
  const wk = d.alley.since ? `본선 시작 뒤 (${kst(d.alley.since)}부터)` : '이번 주';
  $('#main').innerHTML = `
    <p class="kicker"><b>밤테이블</b> 주민 평가${venue ? `, ${esc(d.alley.entrance)}` : ''}</p>
    <h1>${esc(d.alley.name)}</h1>
    ${venue
      ? '<p>오늘 밤 이 골목의 주민은 밤새 개발하는 참가자예요. 라운지와 커넥트홀의 야장 테이블 때문에 집중이 어렵다면 시끄러워요, 괜찮다면 조용해요를 눌러 주세요. 평가는 바로 골목 성적표에 들어가고, 새벽 주간 마감 때 다음 테이블 수와 마감 시각을 정해요.</p>'
      : '<p>오늘 밤 골목 테이블은 어땠나요? 하루 한 번 누를 수 있고, 이번 주 평가가 다음 주 테이블 수와 운영 시간에 들어가요.</p>'}
    <div class="votes" role="group" aria-label="오늘 밤 골목">
      <button class="quiet" type="button" data-v="quiet" aria-pressed="${t === 'quiet'}" ${t ? 'disabled' : ''}>${ICON.quiet}조용해요</button>
      <button class="noisy" type="button" data-v="noisy" aria-pressed="${t === 'noisy'}" ${t ? 'disabled' : ''}>${ICON.noisy}시끄러워요</button>
    </div>
    ${t ? `<p class="done">오늘 평가를 남겼어요. 내일 다시 누를 수 있어요. <button type="button" class="undo" data-v="undo">잘못 눌렀어요, 취소</button></p>` : ''}
    <h2 class="lh">내 평가가 가는 곳</h2>
    ${loopHtml(d.loop, { mark: 'neighbor' })}
    <p class="foot" style="margin-top:6px">조용해요가 ${Math.round((d.loop?.rules.quiet_ok || 0.7) * 100)}% 아래로 내려가면 이웃 점수가 깎이고, 골목 점수가 ${d.loop?.rules.keep || 60}점 밑으로 가면 다음 주 테이블과 마감 시각이 줄어요.</p>
    <dl class="rows">
      <div><dt>${wk} 조용해요</dt><dd>${d.week.quiet}명</dd></div>
      <div><dt>${wk} 시끄러워요</dt><dd>${d.week.noisy}명</dd></div>
      ${s ? `<div><dt>${esc(d.alley.dong)} 주거지역 소음 (22~01시)</dt><dd>평균 ${s.mean}dB</dd></div><div><dt>50dB 주의선을 넘은 시간</dt><dd>${Math.round(s.over50 * 1000) / 10}%</dd></div>` : ''}
    </dl>
    <p class="foot">${venue ? '본선 대회장 시연 기록이에요. 실제 성수 골목의 평가가 아니에요. ' : ''}${s ? `소음은 서울시 S-DoT 센서 ${s ? s.sensors + '개의' : ''} 동 단위 참고값이에요 (${esc(d.sdot_period || '')}). 골목 하나의 소리가 아니고, 법정 측정값도 아니에요. ` : ''}개인 정보는 받지 않고, 이 기기에서 하루 한 번만 셉니다.</p>
    <p class="foot"><button type="button" class="xhelp" data-help>이 화면 안내 다시 보기</button></p>
    ${err ? `<p class="foot">${esc(err)}</p>` : ''}`;
}
document.addEventListener('click', (e) => { if (e.target.closest('[data-help]')) return openIntro('resident', INTRO.resident); const b = e.target.closest('[data-v]'); if (b && !b.disabled) load(b.dataset.v); });
load();
introOnce('resident', INTRO.resident);
setInterval(() => load(), 30000);
