// 가게 참여 (공급자 플랫폼): 골목 테이블 정보, 요금제 신청(결제 없음, 단가는 서버 PLANS), 내 신청 상태
import { towerTabs } from '/tower.js';
import { nightHtml, rateHtml, nextHtml } from '/s/mine.js';
// 로그인 없이 낸다. 승인 전 신청은 손님 화면에 나오지 않는다. 연락처는 받지 않는다
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ls = { get: (k) => { try { return localStorage.getItem('bt_' + k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem('bt_' + k) : localStorage.setItem('bt_' + k, v); } catch { /* */ } } };
const st = { tower: null, tsel: 'all', data: null, dsel: null, info: null, mine: null, shop: null, found: [], q: '', p: {}, msg: '', ok: true, busy: false, editing: false };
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
  const note = { pending: '담당자가 보고 있어요. 승인되면 이 화면이 가게 관리 화면으로 바로 바뀌어요.', approved: '승인됐어요. 이제 가게 관리 화면을 쓸 수 있어요. 담당자가 가게에 들러 약속을 확인하면 배지가 켜져요.', checked: '현장 확인을 마쳤어요. 약속 가게 배지가 켜지고 손님 테이블 화면에 메뉴가 올라가요.', held: '실제 가게 신청은 사장님 본인인지 확인한 뒤 처리해요. 이번 시연에서는 여기서 멈춰요.', rejected: '이번 신청은 반려됐어요. 약속을 고쳐 다시 낼 수 있어요.' }[m.status];
  const steps = m.status === 'held' || m.status === 'rejected' ? '' : `<ol class="steps">${STEP.map(([, t], i) => `<li class="${i < at ? 'done' : i === at ? 'now' : ''}"><i>${i < at ? '✓' : i + 1}</i>${t}</li>`).join('')}</ol>`;
  return `<section class="sec"><h2>내 신청 <small>${esc(m.name)}${m.alley ? ', ' + esc(m.alley) : ''}</small></h2>${steps}<p class="foot" style="margin-top:6px">${esc(note)}</p>
    ${m.status === 'approved' || m.status === 'checked' ? '<p><a class="btn" href="/s/?mine=1" style="display:inline-flex;align-items:center;text-decoration:none">가게 관리 화면 열기</a></p>' : ''}
    <p><button class="btn sm ghost" type="button" id="refresh">상태 다시 보기</button> ${m.status === 'rejected' || m.status === 'checked' ? '<button class="btn sm ghost" type="button" id="again">새로 신청하기</button>' : ''}</p></section>`;
}
// 참여 신청 (시안 6): 가게, 들어갈 달빛야장, 내놓을 테이블, 야장 마감, 참여하면 하는 일. 메뉴와 약속은 승인 뒤 가게 화면에서
const AGREE = { confirm: '손님 번호를 보고 확인 버튼 누르기', seats: '자리가 다 차면 잔여석 버튼으로 알리기', score: '주민과 손님 평가로 다음 주 테이블 수가 바뀌는 데 동의' };
function form() {
  const I = st.info;
  if (st.mine && !st.editing && st.mine.status !== 'rejected') return '';
  st.alley ||= I.alleys[0]?.id; st.tables ??= 3; st.close ||= '23:30'; st.agree ||= new Set();
  return `<form class="jf2" id="jf" autocomplete="off">
      <label class="lb" for="q">가게 이름</label>
      ${st.shop ? `<div class="picked"><span>${esc(st.shop.name)}</span><button type="button" class="x" id="unpick">다시 찾기</button></div>`
        : `<input type="search" id="q" placeholder="가게 이름으로 찾기" value="${esc(st.q)}">
           <ul class="found">${st.found.map((s) => `<li><button type="button" data-shop="${esc(s.id)}" data-name="${esc(s.name)}">${esc(s.name)}<small>${esc([s.zone, s.floor].filter(Boolean).join(', '))}</small></button></li>`).join('')}</ul>
           ${st.q && !st.found.length ? '<p class="foot">찾는 가게가 없어요. 성수 인허가 자료에 있는 가게만 나와요.</p>' : ''}`}
      <p class="lb">들어갈 달빛야장</p>
      <div class="alc" role="radiogroup" aria-label="들어갈 달빛야장">${I.alleys.map((a) => `<button type="button" role="radio" data-al="${esc(a.id)}" aria-checked="${a.id === st.alley}">${((n) => (n.length >= 6 ? esc(n.slice(0, 3)) + '<br>' + esc(n.slice(3)) : esc(n)))(a.name.replace(/ 야장$/, ''))}${a.role === 'demo' ? '<br>(예시)' : ''}</button>`).join('')}</div>
      <div class="two">
        <div><p class="lb">내놓을 테이블</p><div class="stp"><button type="button" data-tb="-1" aria-label="하나 줄이기"${st.tables <= I.tables[0] ? ' disabled' : ''}>−</button><b class="num" aria-live="polite">${st.tables}</b><button type="button" data-tb="1" aria-label="하나 늘리기"${st.tables >= I.tables[1] ? ' disabled' : ''}>+</button></div></div>
        <div><label class="lb" for="close">야장 마감</label><select id="close" class="num">${I.close.map((c) => `<option${c === st.close ? ' selected' : ''}>${c}</option>`).join('')}</select></div>
      </div>
      <p class="lb">요금제 <small class="lbs">서울시 공식 앱에 우리 가게가 실려요</small></p>
      <div class="plans" role="radiogroup" aria-label="요금제">${Object.entries(I.plans || {}).map(([k, x]) => `<button type="button" role="radio" data-plan="${k}" aria-checked="${k === (st.plan || 'basic')}"><b>${esc(x.ko)}</b><span class="num">${esc(x.label || '')}</span><small>${x.has.map((h) => `<span class="pi">${esc(h)}</span>`).join('')}</small></button>`).join('')}</div>
      <p class="lb">참여하면 하는 일</p>
      <ul class="agr">${I.agree.map((k) => `<li><label><input type="checkbox" data-ag="${k}"${st.agree.has(k) ? ' checked' : ''}><span>${esc(AGREE[k])}</span></label></li>`).join('')}</ul>
      <p class="pinnote">승인되면 이 기기에서 가게 관리 화면이 바로 열려요. 결제는 담당자 확인 뒤 따로 안내해요</p>
      <button class="btn go"${st.busy ? ' disabled' : ''}>신청하기</button>
      ${st.msg ? `<p class="msg ${st.ok ? 'ok' : 'no'}">${esc(st.msg)}</p>` : ''}
    </form>`;
}
function render() {
  const I = st.info;
  if (!I) { $('#main').innerHTML = `<p class="kicker"><b>밤테이블</b> 사장님</p><h1>골목 테이블, 우리 가게도</h1><p>${st.msg ? esc(st.msg) : '불러오는 중'}</p>`; return; }
  const foot = `<p class="foot">이미 참여 중이면 <a class="backlink" href="/s/">가게 화면</a>, 둘러보기만 하려면 <a class="backlink" href="/s/?demo=1">예시 가게 화면</a></p>`;
  if (APPLY) {
    $('#main').innerHTML = `
    <p class="kicker jtop"><span><b>밤테이블</b> 사장님</span><a class="backlink" href="/s/join/">미리 보기</a></p>
    <h1 class="aph">달빛야장 참여 신청</h1><p class="apsub">월 0원부터예요. 담당자가 확인하면 다음 주부터 서울시 공식 앱에 실려요.</p>
    ${mine()}${form()}${foot}`;
    return;
  }
  // 사장님 둘러보기: 서울시 비교표 대신, 야장 하나를 골라 가입하면 보게 될 화면 그대로 (12/19 나눔)
  const t = st.tower, a = t ? (t.alleys.find((x) => x.id === st.tsel) || t.alleys.find((x) => x.id === t.rank[0]?.id) || t.alleys[0]) : null;
  $('#main').innerHTML = `
    <p class="kicker jtop"><span><b>밤테이블</b> 사장님</span><a class="backlink" href="/s/apply/">참여 신청</a></p>
    <h1 class="aph">우리 야장 미리 보기</h1><p class="apsub">가입하면 이 숫자에 우리 가게 숫자가 더해져요</p>
    ${t ? `${towerTabs({ alleys: t.alleys.filter((x) => x.id) }, a.id).replace(/<button type="button" data-tw="all"[^>]*>[^<]*<\/button>/, '')}
      ${nightHtml(a, t.rank.find((x) => x.id === a.id), t.alleys.length)}
      ${rateHtml({ char: a.char, charMin: t.char_min, quiet: a.quiet, noisy: a.noisy })}
      ${nextHtml({ tables: a.tables, next: a.next_tables, close: a.close_at, nextClose: a.next_close, parts: a.parts, score: a.score, hold: a.hold, rules: t.rules })}`
      : `<p class="empty">${st.msg ? esc(st.msg) : '불러오는 중'}</p>`}
    <section class="sec"><h2>가입 가게만 <small>우리 가게 숫자</small></h2>
      <dl class="stats num locked">${['이번 주 이용 팀', '골목 안 몫', '외국어 손님', '좋았어요:아쉬워요', '넘긴 손님', '골목 안 손님 화면 순서'].map((x) => `<div><dt>${x}</dt><dd aria-label="가입하면 보여요">🔒</dd></div>`).join('')}</dl>
      <p class="jacts" style="margin-top:14px"><a class="btn" href="/s/apply/">참여 신청</a> <a class="btn ghost" href="/s/?demo=1">예시 가게로 보기</a></p>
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
async function loadTower() {
  st.tower = await api('/api/tower').catch(() => st.tower);
  if (!APPLY) render();
}
async function loadData(id) {
  st.dsel = id; st.data = null; rerender();
  st.data = await api('/api/data?alley=' + encodeURIComponent(id)).catch(() => null);
  rerender();
}
document.addEventListener('click', async (e) => {
  const tw = e.target.closest('[data-tw]');
  if (tw) { st.tsel = tw.dataset.tw; return render(); }
  const da = e.target.closest('[data-dalley]');
  if (da) return loadData(da.dataset.dalley);
  const sh = e.target.closest('[data-shop]');
  if (sh) { st.shop = { id: sh.dataset.shop, name: sh.dataset.name }; st.found = []; return rerender(); }
  if (e.target.id === 'unpick') { st.shop = null; return rerender(); }
  const al = e.target.closest('[data-al]');
  if (al) { st.alley = al.dataset.al; return rerender(); }
  const pl = e.target.closest('[data-plan]');
  if (pl) { st.plan = pl.dataset.plan; return rerender(); }
  const tb = e.target.closest('[data-tb]');
  if (tb) { st.tables = Math.max(st.info.tables[0], Math.min(st.info.tables[1], st.tables + +tb.dataset.tb)); return rerender(); }
  const ag = e.target.closest('[data-ag]');
  if (ag) { ag.checked ? st.agree.add(ag.dataset.ag) : st.agree.delete(ag.dataset.ag); return; }
  const t = e.target.closest('[data-p]');
  if (t) { st.p[t.dataset.p] = t.dataset.v; return rerender(); }
  if (e.target.id === 'refresh') return loadMine();
  if (e.target.id === 'again') { st.editing = true; st.shop = null; st.p = {}; st.msg = ''; return render(); }
});
document.addEventListener('change', (e) => { if (e.target.id === 'close') st.close = e.target.value; });
document.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!st.shop) { st.ok = false; st.msg = '가게를 먼저 찾아서 골라 주세요'; return rerender(); }
  if (st.agree.size < st.info.agree.length) { st.ok = false; st.msg = '참여하면 하는 일 세 가지에 모두 동의해 주세요'; return rerender(); }
  const body = { shop: st.shop.id, alley: st.alley, tables: st.tables, close: $('#close').value, agree: [...st.agree], plan: st.plan || 'basic' };
  st.busy = true; rerender();
  try { const r = await api('/api/join', body); ls.set('join', r.id); ls.set('joinkey', r.key || null); st.editing = false; st.msg = ''; st.busy = false; await loadMine(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  catch (err) { st.busy = false; st.ok = false; st.msg = err.message; rerender(); }
});
async function loadMine() {
  const id = ls.get('join');
  st.mine = id ? await api('/api/join/' + encodeURIComponent(id)).catch((e) => { if (e.status === 404) ls.set('join', null); return null; }) : null;
  render();
}
// 검토를 기다리는 동안 4초마다 보고, 승인되는 순간 가게 관리 화면으로 넘어간다
setInterval(async () => {
  if (!APPLY || document.hidden || st.mine?.status !== 'pending') return;
  const m = await api('/api/join/' + encodeURIComponent(ls.get('join'))).catch(() => null);
  if (!m || m.status === 'pending') return;
  if (m.status === 'approved' || m.status === 'checked') { location.href = '/s/?mine=1'; return; }
  st.mine = m; render();
}, 4000);
(async () => {
  render();
  try { st.info = await api('/api/join/info'); } catch (e) { st.msg = '불러오지 못했어요. 잠시 뒤 다시 열어 주세요.'; return render(); }
  if (APPLY) return loadMine();
  await loadTower(); setInterval(loadTower, 60000);
})();
