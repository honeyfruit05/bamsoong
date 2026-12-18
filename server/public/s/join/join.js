// 가게 참여 (공급자 플랫폼): 골목 테이블 정보, 무료 등록 신청, 유료 도움 관심, 내 신청 상태
import { dataHtml } from '/datapanel.js';
// 로그인 없이 낸다. 승인 전 신청은 손님 화면에 나오지 않는다. 연락처는 받지 않는다
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get: (k) => { try { return localStorage.getItem('bt_' + k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem('bt_' + k) : localStorage.setItem('bt_' + k, v); } catch { /* */ } } };
const st = { data: null, dsel: null, info: null, mine: null, shop: null, found: [], q: '', p: {}, msg: '', ok: true, busy: false, editing: false };
async function api(p, body) {
  const r = await fetch(p, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(j.error || '오류 ' + r.status); e.status = r.status; throw e; }
  return j;
}
// 같은 파일이 두 화면을 그린다: /s/join/ 은 골목 데이터만, /s/apply/ 는 참여 신청만
const APPLY = location.pathname.startsWith('/s/apply');
const STEP = [['pending', '신청'], ['review', '담당자 검토'], ['approved', '현장 확인'], ['checked', '약속 배지']];
function mine() {
  const m = st.mine;
  if (!m) return '';
  const at = { pending: 1, approved: 2, checked: 4 }[m.status] ?? 1;
  const note = { pending: '담당자가 약속과 메뉴를 보고 있어요.', approved: '승인됐어요. 담당자가 가게에 들러 약속을 확인하면 배지가 켜져요.', checked: '현장 확인을 마쳤어요. 약속 가게 배지가 켜지고 손님 테이블 화면에 메뉴가 올라가요.', held: '실제 가게 신청은 사장님 본인인지 확인한 뒤 처리해요. 이번 시연에서는 여기서 멈춰요.', rejected: '이번 신청은 반려됐어요. 약속을 고쳐 다시 낼 수 있어요.' }[m.status];
  const steps = m.status === 'held' || m.status === 'rejected' ? '' : `<ol class="steps">${STEP.map(([, t], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><i>${i < at ? '✓' : i + 1}</i>${t}</li>`).join('')}</ol>`;
  return `<section class="sec"><h2>내 신청 <small>${esc(m.name)}${m.alley ? ', ' + esc(m.alley) : ''}</small></h2>${steps}<p class="foot" style="margin-top:6px">${esc(note)}</p>
    <p><button class="btn sm ghost" type="button" id="refresh">상태 다시 보기</button> ${m.status === 'rejected' || m.status === 'checked' ? '<button class="btn sm ghost" type="button" id="again">새로 신청하기</button>' : ''}</p></section>`;
}
function form() {
  const I = st.info;
  if (st.mine && !st.editing && st.mine.status !== 'rejected') return '';
  const P = (side) => I.promises.filter((p) => p.side === side).map((p) => `<li><span>${esc(p.ko)}</span><span class="tg" role="group" aria-label="${esc(p.ko)}"><button type="button" data-p="${p.k}" data-v="yes" aria-pressed="${st.p[p.k] === 'yes'}">지켜요</button><button type="button" data-p="${p.k}" data-v="no" aria-pressed="${st.p[p.k] !== 'yes'}">아직</button></span></li>`).join('');
  const kept = Object.values(st.p).filter((v) => v === 'yes').length;
  return `<section class="sec"><h2>참여 신청 <small>무료, 연락처는 받지 않아요</small></h2>
    <form class="jf" id="jf" autocomplete="off">
      <h3>가게</h3>
      ${st.shop ? `<div class="picked"><span>${esc(st.shop.name)}</span><button type="button" class="x" id="unpick">다시 찾기</button></div>`
        : `<input type="search" id="q" placeholder="가게 이름" aria-label="가게 이름으로 찾기" value="${esc(st.q)}">
           <ul class="found">${st.found.map((s) => `<li><button type="button" data-shop="${esc(s.id)}" data-name="${esc(s.name)}">${esc(s.name)}<small>${esc([s.zone, s.floor].filter(Boolean).join(', '))}</small></button></li>`).join('')}</ul>
           ${st.q && !st.found.length ? '<p class="foot" style="margin-top:6px">찾는 가게가 없어요. 성수 인허가 자료에 있는 가게만 나와요.</p>' : ''}`}
      <h3>참여할 달빛야장</h3>
      <div class="chips">${I.alleys.map((a, i) => `<label><input type="radio" name="alley" value="${esc(a.id)}"${i === 0 ? ' checked' : ''}>${esc(a.name)}</label>`).join('')}</div>
      <h3>일곱 가지 약속 <span class="foot" style="font-weight:400">${kept}/7</span></h3>
      <ul class="plist">${P('guest')}${P('neighbor')}</ul>
      <h3>대표 메뉴</h3>
      ${[0, 1, 2].map((i) => `<div class="mrow"><input type="text" name="m${i}" placeholder="${i ? '메뉴 (선택)' : '메뉴 이름'}" aria-label="메뉴 ${i + 1} 이름" maxlength="30"><input inputmode="numeric" name="p${i}" placeholder="가격 (원)" aria-label="메뉴 ${i + 1} 가격"></div>`).join('')}
      <h3>운영 시간</h3>
      <input type="text" name="hours" placeholder="예: 18:00~01:00, 월요일 쉼" aria-label="운영 시간" maxlength="40">
      <h3>한 줄 소개 <span class="foot" style="font-weight:400">선택</span></h3>
      <input type="text" name="line" placeholder="예: 연탄불 고갈비, 혼자 와도 반 마리" aria-label="한 줄 소개" maxlength="60">
      <h3>관심 있는 유료 도움 <span class="foot" style="font-weight:400">선택, 지금은 돈을 받지 않아요</span></h3>
      <div class="chips">${Object.entries(I.helps).map(([k, h]) => `<label><input type="checkbox" name="wants" value="${k}">${esc(h.ko)}</label>`).join('')}</div>
      <button class="btn go"${st.busy ? ' disabled' : ''}>무료로 신청하기</button>
      ${st.msg ? `<p class="msg ${st.ok ? 'ok' : 'no'}">${esc(st.msg)}</p>` : ''}
    </form></section>`;
}
function render() {
  const I = st.info;
  if (!I) { $('#main').innerHTML = `<p class="kicker"><b>밤테이블</b> 사장님</p><h1>골목 테이블, 우리 가게도</h1><p>${st.msg ? esc(st.msg) : '불러오는 중'}</p>`; return; }
  const offers = `<section class="pn offers"><h3>무료 <small>유료 도움은 시범 뒤 요금 결정</small></h3>
      <p class="chipsr"><span>약속 배지</span><span>손님 확인</span><span>넘김 주소</span><span>잔여석 추천 반영</span>${Object.values(I.helps).map((h) => `<span class="paid">${esc(h.ko)}</span>`).join('')}</p>
    </section>`;
  const foot = `<p class="foot">이미 참여 중이면 <a class="backlink" href="/s/">가게 화면</a>, 둘러보기만 하려면 <a class="backlink" href="/s/?demo=1">예시 가게 화면</a></p>`;
  if (APPLY) {
    $('#main').innerHTML = `
    <p class="kicker jtop"><span><b>밤테이블</b> 가게 참여 신청</span><a class="backlink" href="/s/join/">골목 데이터</a></p>
    ${mine()}${offers}${form()}${foot}`;
    return;
  }
  $('#main').innerHTML = `
    <p class="kicker jtop"><span><b>밤테이블</b> 공급자 플랫폼</span><a class="backlink" href="/s/apply/">참여 신청</a></p>
    <div class="dalleys" role="group" aria-label="골목">${I.alleys.map((a) => `<button type="button" data-dalley="${esc(a.id)}" aria-pressed="${a.id === st.dsel}">${esc(a.name)}</button>`).join('')}</div>
    ${st.data ? dataHtml(st.data) : '<p class="empty">불러오는 중</p>'}
    <section class="pn lockp"><h3>가입 가게만 <small>우리 가게 숫자</small></h3>
      <div class="tiles locked">${['우리 가게 이용', '골목 안 몫', '이용 순위', '외국어 손님', '좋았어요:아쉬워요', '넘긴 손님'].map((t) => `<div class="tile"><b class="num">🔒</b><span>${t}</span></div>`).join('')}</div>
      <p class="jacts"><a class="btn" href="/s/apply/">무료 가입</a> <a class="btn ghost" href="/s/?demo=1">예시 가게로 보기</a></p>
    </section>
    ${foot}`;
}
let qTimer;
document.addEventListener('input', (e) => {
  if (e.target.id !== 'q') return;
  st.q = e.target.value.trim();
  clearTimeout(qTimer);
  qTimer = setTimeout(async () => {
    st.found = st.q ? (await api('/api/join/shops?q=' + encodeURIComponent(st.q)).catch(() => ({ rows: [] }))).rows : [];
    const pos = e.target.selectionStart;
    render(); const q = $('#q'); if (q) { q.focus(); q.setSelectionRange(pos, pos); }
  }, 250);
});
// 다시 그릴 때 적던 값이 사라지지 않게
const keep = () => { const f = $('#jf'); return f ? Object.fromEntries([...f.elements].filter((x) => x.name && x.name !== 'wants' && x.type !== 'radio').map((x) => [x.name, x.value])) : {}; };
const keepSel = () => { const f = $('#jf'); return f ? { alley: f.alley?.value, wants: [...f.querySelectorAll('[name=wants]:checked')].map((x) => x.value) } : {}; };
function rerender() {
  const v = keep(), s = keepSel(); render(); const f = $('#jf'); if (!f) return;
  for (const [k, x] of Object.entries(v)) if (f.elements[k]) f.elements[k].value = x;
  if (s.alley) f.querySelector(`[name=alley][value="${CSS.escape(s.alley)}"]`)?.click();
  for (const w of s.wants || []) { const c = f.querySelector(`[name=wants][value="${CSS.escape(w)}"]`); if (c) c.checked = true; }
}
async function loadData(id) {
  st.dsel = id; st.data = null; rerender();
  st.data = await api('/api/data?alley=' + encodeURIComponent(id)).catch(() => null);
  rerender();
}
document.addEventListener('click', async (e) => {
  const da = e.target.closest('[data-dalley]');
  if (da) return loadData(da.dataset.dalley);
  const sh = e.target.closest('[data-shop]');
  if (sh) { st.shop = { id: sh.dataset.shop, name: sh.dataset.name }; st.found = []; return rerender(); }
  if (e.target.id === 'unpick') { st.shop = null; return rerender(); }
  const t = e.target.closest('[data-p]');
  if (t) { st.p[t.dataset.p] = t.dataset.v; return rerender(); }
  if (e.target.id === 'refresh') return loadMine();
  if (e.target.id === 'again') { st.editing = true; st.shop = null; st.p = {}; st.msg = ''; return render(); }
});
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, fd = new FormData(f);
  if (!st.shop) { st.ok = false; st.msg = '가게를 먼저 찾아서 골라 주세요'; return rerender(); }
  const body = { shop: st.shop.id, alley: fd.get('alley'), promises: st.p, menu: [0, 1, 2].map((i) => ({ ko: fd.get('m' + i), price: fd.get('p' + i) })), hours: fd.get('hours'), line: fd.get('line'), wants: fd.getAll('wants') };
  st.busy = true; rerender();
  try { const r = await api('/api/join', body); ls.set('join', r.id); st.editing = false; st.msg = ''; st.busy = false; await loadMine(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  catch (err) { st.busy = false; st.ok = false; st.msg = err.message; rerender(); }
});
async function loadMine() {
  const id = ls.get('join');
  st.mine = id ? await api('/api/join/' + encodeURIComponent(id)).catch((e) => { if (e.status === 404) ls.set('join', null); return null; }) : null;
  render();
}
(async () => {
  render();
  try { st.info = await api('/api/join/info'); } catch (e) { st.msg = '불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'; return render(); }
  if (APPLY) return loadMine();
  if (st.info.alleys[0]) loadData(st.info.alleys[0].id);
})();
