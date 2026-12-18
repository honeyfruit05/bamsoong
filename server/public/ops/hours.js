// 팀 가게 확인 도구: /ops/hours.html
// 한 번에 한 가게씩: 네이버 지도를 사람이 열어 보고 → 영업시간 → 분위기 → 저장하면 다음 가게.
// 프로그램이 지도 사이트를 대신 읽지 않는다. 손님 추천(AI 안내)은 여기서 넣은 영업시간과 분위기만 쓴다.
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const ss = { get: (k) => { try { return sessionStorage.getItem('bt_' + k) || ''; } catch { return ''; } }, set: (k, v) => { try { sessionStorage.setItem('bt_' + k, v); } catch { /* */ } } };
// 분위기와 판단 기준. 기준을 같이 보여 줘야 사람마다 같은 뜻으로 고른다
const VIBE = [
  ['lively', '북적북적', '저녁에 자리가 대부분 차고 말소리나 음악이 큰 편'],
  ['cozy', '조용하고 아늑', '옆 사람과 보통 목소리로 대화가 되는 곳'],
  ['romantic', '데이트', '조명이 어둡고 둘이 앉기 좋은 자리가 있음'],
  ['trendy', '힙하고 사진 잘 나옴', '인테리어나 메뉴 사진이 눈에 띄는 곳'],
  ['local', '현지인이 가는 곳', '관광객보다 동네 직장인과 주민이 주로 가는 곳'],
  ['korean', '한국다운 경험', '고기 불판, 포차, 치맥처럼 한국 밤 문화가 드러남'],
  ['casual', '가볍고 저렴', '한 사람 2만원 안쪽으로 먹고 마실 수 있음'],
  ['fancy', '특별한 날', '한 사람 5만원 이상이거나 예약이 필요함'],
  ['solo', '혼자 가기 편함', '바 자리나 1인 메뉴가 있음'],
  ['snack', '늦은 야식', '23시 이후에도 식사 메뉴를 주문할 수 있음']
];
const VKO = Object.fromEntries(VIBE.map(([k, n]) => [k, n]));
const CLASH = { lively: 'cozy', cozy: 'lively', casual: 'fancy', fancy: 'casual' };   // 같이 고를 수 없는 짝
const GOAL0 = 40;
const st = { rows: [], cur: null, skip: new Set(), same: true, o: null, c: null, off: new Set(), week: Array(7).fill(undefined), dv: [], dl: '', paste: '', busy: false };
// 링크로 나눠 주기: /ops/hours?p=3/10 은 10명 중 3번째 사람 몫(목록에서 10곳마다 하나씩), #t=토큰 은 토큰 칸을 채운다 (주소창에서는 바로 지움)
const PART = (() => { const m = /^(\d+)\/(\d+)$/.exec(new URLSearchParams(location.search).get('p') || ''); return m && +m[1] >= 1 && +m[1] <= +m[2] ? { k: +m[1], n: +m[2] } : null; })();
const GOAL = PART ? Math.ceil(GOAL0 / PART.n) : GOAL0;   // 나눠 맡으면 한 사람 몫의 목표
{ const t = /(?:^#|&)t=([^&]+)/.exec(location.hash); if (t) { ss.set('opstok', decodeURIComponent(t[1])); history.replaceState(null, '', location.pathname + location.search); } }
$('#tok').value = ss.get('opstok'); $('#who').value = ss.get('who');
$('#tok').addEventListener('input', (e) => { ss.set('opstok', e.target.value); setup(); });
$('#who').addEventListener('input', (e) => { ss.set('who', e.target.value); setup(); });
$('#all').addEventListener('change', () => { st.cur = null; render(); });
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const mins = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? (+m[1] % 24) * 60 + +m[2] : null; };
const late = (w) => w.some((d) => d && (d[1] <= d[0] || d[1] >= 1260));
const sameDay = (a, b) => (a === null && b === null) || (a && b && a[0] === b[0] && a[1] === b[1]);
// 요약: 월요일부터 같은 시간이 이어지는 요일을 묶는다. 예: "월~금 11:00~21:00, 토 11:00~20:00, 일 휴무"
export function sum(w) {
  if (w === 'gone') return '지도에서 뺐어요';
  const on = w.filter(Boolean);
  if (on.length === 7 && on.every((d) => sameDay(d, on[0]))) return `매일 ${hhmm(on[0][0])}~${hhmm(on[0][1])}`;
  const order = [1, 2, 3, 4, 5, 6, 0], out = [];
  for (let i = 0; i < 7;) {
    let j = i; while (j + 1 < 7 && sameDay(w[order[j + 1]], w[order[i]])) j++;
    const d = w[order[i]], days = i === j ? DAYS[order[i]] : `${DAYS[order[i]]}~${DAYS[order[j]]}`;
    out.push(`${days} ${d ? hhmm(d[0]) + '~' + hhmm(d[1]) : '휴무'}`); i = j + 1;
  }
  return out.join(', ');
}
// 붙여 넣은 글자에서 요일과 시각을 읽는다. 예: "매일 11:00 - 22:00", "월~금 17:00-02:00", "일 정기휴무". 브레이크타임·라스트오더 줄은 건너뛴다
export function parse(text) {
  const w = Array(7).fill(undefined);
  const lines = String(text).replace(/(\d{1,2}:\d{2})\s*\n\s*(?=[-~]\s*(?:다음\s*날|익일|새벽)?\s*\d{1,2}:\d{2})/g, '$1 ').split(/\n|(?=(?:^|\s)(?:매일|평일|주말|[일월화수목금토](?:요일)?(?=[\s,~\-(]|$)))/).map((x) => x.trim()).filter(Boolean);
  let cur = null;
  for (const ln of lines) {
    if (/브레이크|라스트|주문\s*마감|휴게/.test(ln)) continue;
    let ds = null;
    if (/매일/.test(ln)) ds = [0, 1, 2, 3, 4, 5, 6];
    else if (/평일/.test(ln)) ds = [1, 2, 3, 4, 5];
    else if (/주말/.test(ln)) ds = [0, 6];
    else {
      const r = /([일월화수목금토])(?:요일)?\s*[~\-]\s*([일월화수목금토])/.exec(ln);
      if (r) { ds = []; let a = DAYS.indexOf(r[1]); const b = DAYS.indexOf(r[2]); for (;;) { ds.push(a); if (a === b) break; a = (a + 1) % 7; } }
      else { const one = ln.match(/(?:^|[\s,])([일월화수목금토])(?:요일)?(?=[\s,(]|$|\d)/g); if (one) ds = one.map((x) => DAYS.indexOf(x.replace(/[\s,]|요일/g, ''))); }
    }
    if (ds) cur = ds;
    const t = /(\d{1,2}:\d{2})\s*[-~]\s*(?:다음\s*날|익일|새벽)?\s*(\d{1,2}:\d{2})/.exec(ln);
    if (cur && /휴무|쉬는|휴일|closed/i.test(ln) && !t) { for (const d of cur) w[d] = null; continue; }
    if (cur && t) for (const d of cur) w[d] = [mins(t[1]), mins(t[2])];
  }
  return w;
}
const done = (r) => !!r.week;
const pool = () => st.rows.filter((r) => $('#all').checked || r.grp === 0).filter((r, i) => !PART || i % PART.n === PART.k - 1);
const queue = () => pool().filter((r) => !done(r) && !st.skip.has(r.id));
const current = () => st.rows.find((r) => r.id === st.cur) || queue()[0] || null;
// 지금 입력한 값으로 일주일 표를 만든다. 덜 채웠으면 null
function draftWeek() {
  if (!st.same) return st.week.some((d) => d === undefined || (d && (d[0] == null || d[1] == null))) ? null : st.week;
  if (st.o == null || st.c == null) return null;
  return DAYS.map((_, i) => (st.off.has(i) ? null : [st.o, st.c]));
}
function loadDraft(r) {
  st.cur = r ? r.id : null; st.paste = ''; st.dv = [...((r && r.vibes) || [])]; st.dl = (r && r.line) || '';
  st.same = true; st.o = null; st.c = null; st.off = new Set(); st.week = Array(7).fill(undefined);
  if (r && Array.isArray(r.week)) applyWeek(r.week);
}
// 표를 입력 칸에 싣는다. 영업일이 모두 같은 시간이면 '매일 같음', 아니면 '요일마다'
function applyWeek(w) {
  const on = w.filter(Boolean);
  if (w.every((d) => d !== undefined) && on.length && on.every((d) => sameDay(d, on[0]))) { st.same = true; st.o = on[0][0]; st.c = on[0][1]; st.off = new Set(w.map((d, i) => (d === null ? i : -1)).filter((i) => i >= 0)); }
  else { st.same = false; st.week = w.map((d) => (d ? [...d] : d)); }
}
async function load() {
  const r = await fetch('/api/hours/todo?n=1100').then((x) => x.json());
  st.rows = r.rows; loadDraft(current()); render();
}
function setup() { $('#need').hidden = !!($('#tok').value && $('#who').value.trim()); }
function hoursHtml() {
  const w = draftWeek();
  const state = !w ? '' : late(w) ? `<p class="hsum ok">${esc(sum(w))}</p>` : `<p class="hsum warn">${esc(sum(w))}<br>어느 요일에도 21시 전에 닫아요. 저장하면 손님 지도와 추천에서 빠져요.</p>`;
  const body = st.same
    ? `<div class="same"><label>여는 시각<input type="time" data-o value="${st.o != null ? hhmm(st.o) : ''}"></label><label>닫는 시각<input type="time" data-c value="${st.c != null ? hhmm(st.c) : ''}"></label></div>
       <div class="offs"><span>쉬는 요일</span>${DAYS.map((d, i) => `<button type="button" data-offd="${i}" aria-pressed="${st.off.has(i)}">${d}</button>`).join('')}</div>`
    : `<div class="days">${DAYS.map((d, i) => { const v = st.week[i]; return `<div><span>${d}</span><input type="time" data-d="${i}" data-k="0" value="${v && v[0] != null ? hhmm(v[0]) : ''}" ${v === null ? 'disabled' : ''} aria-label="${d} 여는 시각"><input type="time" data-d="${i}" data-k="1" value="${v && v[1] != null ? hhmm(v[1]) : ''}" ${v === null ? 'disabled' : ''} aria-label="${d} 닫는 시각"><label><input type="checkbox" data-off="${i}" ${v === null ? 'checked' : ''}> 휴무</label></div>`; }).join('')}</div>`;
  return `<label class="pst"><b>네이버 지도의 영업시간을 통째로 복사해 붙이기</b><textarea data-paste placeholder="네이버 지도에서 영업시간의 펼쳐보기를 누르고, 요일과 시간이 보이는 부분을 끌어서 복사해 여기에 붙이면 아래 칸이 채워져요.">${esc(st.paste)}</textarea></label>
    <div id="hstate">${state}</div>
    <p class="hint">붙인 뒤 아래 칸이 맞는지만 보고, 틀리면 직접 고쳐요.</p>
    <div class="modes" role="group" aria-label="입력 방식"><button type="button" data-mode="same" aria-pressed="${st.same}">매일 같은 시간</button><button type="button" data-mode="each" aria-pressed="${!st.same}">요일마다 다름</button></div>
    ${body}
    <p class="hint">닫는 시각이 여는 시각보다 이르면 다음 날 새벽으로 봐요 (17:00, 02:00). 24시간이면 00:00, 00:00.</p>
`;
}
function cardHtml(r, pos, total) {
  const meta = [['밤 장사 업종', '', '낮 장사로 보임 (이름 기준)'][r.grp] || '', r.zone && r.zone !== '골목 밖' ? r.zone : '', r.floor ? r.floor + '층' : ''].filter(Boolean).join(', ');
  return `<article class="fc" data-id="${r.id}">
    <p class="pos">${done(r) ? '고치는 중' : `남은 ${total}곳 중 ${pos}번째`}</p>
    <h2>${esc(r.name)}</h2><p class="mt">${esc(meta)}</p>
    <section><h3>가게 열어 보기</h3>
      <a class="nvgo" target="_blank" rel="noopener" href="https://map.naver.com/p/search/${encodeURIComponent(r.name + ' 성수')}">네이버 지도에서 열기</a>
      <p class="hint">새 탭에서 영업시간, 사진, 메뉴판, 가게 소개를 직접 보고 돌아오세요.</p></section>
    <section><h3>영업시간</h3>${hoursHtml()}</section>
    <section><h3>분위기 <small>확신이 드는 것만, 여러 개 가능</small></h3>
      <div class="vg">${VIBE.map(([k, n, why]) => `<label class="vc"><input type="checkbox" data-vb="${k}" ${st.dv.includes(k) ? 'checked' : ''}><span><b>${esc(n)}</b><em>${esc(why)}</em></span></label>`).join('')}</div></section>
    <section><h3>한 줄 소개 <small>선택</small></h3>
      <input type="text" data-line maxlength="60" value="${esc(st.dl)}" placeholder="예: 숯불 닭갈비, 2층 창가 자리" aria-label="한 줄 소개">
      <p class="hint">직접 쓴 말로 적어 주세요. 후기나 소개글 문장을 그대로 옮기지 않아요. 한국어 화면의 추천 결과에 보여요.</p></section>
    <div class="fca"><button class="btn" type="button" data-save ${st.busy ? 'disabled' : ''}>저장하고 다음 가게</button><button class="btn ghost" type="button" data-skip>${done(r) ? '고치지 않고 닫기' : '건너뛰기'}</button><button class="btn ghost" type="button" data-gone>없는 가게거나 음식점이 아님</button>${done(r) ? '<button class="btn ghost" type="button" data-del>기록 지우기</button>' : ''}</div>
    <p class="hint">Ctrl+Enter로도 저장돼요.</p>
  </article>`;
}
function render() {
  setup();
  const p = pool(), n = p.filter(done).length, mine = p.filter((r) => done(r) && r.by_who && r.by_who === $('#who').value.trim()).length;
  $('#count').textContent = PART
    ? `${PART.n}명이 나눈 ${PART.k}번째 몫: ${p.length}곳 중 ${n}곳 확인. 위에서부터 ${GOAL}곳을 먼저 채워 주세요 (팀 전체 ${GOAL0}곳이 목표).`
    : `${$('#all').checked ? '전체 음식점' : '밤 장사 업종'} ${p.length}곳 중 ${n}곳 확인${mine ? ` (내가 ${mine}곳)` : ''}. 먼저 ${GOAL}곳을 채우면 추천이 제대로 돌아가요.`;
  $('#prog').style.width = Math.min(100, Math.round((n / GOAL) * 100)) + '%';
  const q = queue(), r = current();
  $('#focus').innerHTML = r ? cardHtml(r, Math.max(1, q.findIndex((x) => x.id === r.id) + 1), q.length) : '<p class="foot">이 목록은 모두 확인했어요. "나머지 음식점도"를 켜면 이어서 나와요.</p>';
  const fin = p.filter(done).reverse();
  $('#donet').textContent = fin.length ? `확인한 가게 ${fin.length}곳` : '';
  $('#done').innerHTML = fin.slice(0, 80).map((x) => `<li><span class="nm">${esc(x.name)}</span><span class="st">${esc(sum(x.week))}${x.by_who ? ' (' + esc(x.by_who) + ')' : ''}</span><span class="vs">${x.week === 'gone' ? '' : x.vibes && x.vibes.length ? esc(x.vibes.map((k) => VKO[k] || k).join(', ')) : '<i>분위기 없음</i>'}</span><button class="btn sm ghost" type="button" data-edit="${x.id}">고치기</button></li>`).join('');
}
let sayT = 0;
const say = (t, ok) => { const m = $('#msg'); m.hidden = false; m.className = 'toastm ' + (ok ? 'ok' : 'no'); m.textContent = t; clearTimeout(sayT); sayT = setTimeout(() => { m.hidden = true; }, ok ? 3500 : 7000); };
async function post(body, path = '/api/ops/hours') {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ops-token': $('#tok').value }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error === 'forbidden' ? '운영 토큰이 맞지 않아요' : j.error || '오류 ' + r.status);
}
function next() { loadDraft(null); loadDraft(current()); render(); scrollTo({ top: $('#focus').offsetTop - 12, behavior: 'smooth' }); }
async function save() {
  const r = current(); if (!r || st.busy) return;
  if (!$('#tok').value || !$('#who').value.trim()) { $('#need').hidden = false; return say('위에 운영 토큰과 이름을 먼저 적어 주세요.', false); }
  const w = draftWeek(); if (!w) return say('영업시간을 채워 주세요. 여는 시각과 닫는 시각이 모두 있어야 해요.', false);
  st.busy = true;
  try {
    const who = $('#who').value.trim();
    await post({ shop: r.id, week: w, by: who });
    r.week = w; r.by_who = who;
    if (st.dv.length || st.dl || (r.vibes && r.vibes.length)) { await post({ shop: r.id, vibes: st.dv, line: st.dl, by: who }, '/api/ops/vibes'); r.vibes = [...st.dv]; r.line = st.dl; }
    say(`${r.name} 저장했어요.${st.dv.length ? '' : ' 분위기는 비어 있어요.'}`, true);
    st.busy = false; next();
  } catch (err) { st.busy = false; say(err.message, false); }
}
document.addEventListener('click', async (e) => {
  const t = e.target.closest('button, input[type=checkbox]'); if (!t) return;
  const r = current();
  if (t.dataset.mode) { const w = draftWeek(); st.same = t.dataset.mode === 'same'; if (!st.same && w) st.week = w.map((d) => (d ? [...d] : d)); if (st.same && w) applyWeek(w); return render(); }
  if (t.dataset.offd !== undefined) { const i = +t.dataset.offd; st.off.has(i) ? st.off.delete(i) : st.off.add(i); return render(); }
  if (t.dataset.off !== undefined) { st.week[+t.dataset.off] = t.checked ? null : undefined; return render(); }
  if (t.dataset.vb) { const k = t.dataset.vb; st.dv = t.checked ? [...st.dv.filter((v) => v !== CLASH[k]), k] : st.dv.filter((v) => v !== k); const o = CLASH[k] && document.querySelector(`[data-vb="${CLASH[k]}"]`); if (t.checked && o) o.checked = false; return; }
  if (t.dataset.edit) { loadDraft(st.rows.find((x) => x.id === t.dataset.edit)); render(); return scrollTo({ top: $('#focus').offsetTop - 12, behavior: 'smooth' }); }
  if (t.dataset.save !== undefined) return save();
  if (!r) return;
  if (t.dataset.skip !== undefined) { if (!done(r)) st.skip.add(r.id); return next(); }
  try {
    if (t.dataset.gone !== undefined) { await post({ shop: r.id, week: 'gone', by: $('#who').value.trim() }); r.week = 'gone'; say(`${r.name}: 지도에서 뺐어요. 아래 목록에서 '고치기'로 되돌릴 수 있어요.`, true); return next(); }
    if (t.dataset.del !== undefined) { await post({ shop: r.id, week: null }); r.week = null; r.vibes = null; r.line = ''; say(`${r.name}: 기록을 지웠어요. 다시 처음 상태예요.`, true); return next(); }
  } catch (err) { say(err.message, false); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.line !== undefined) { st.dl = t.value; return; }
  if (t.dataset.paste !== undefined) {
    st.paste = t.value; const w = parse(t.value);
    if (w.some((d) => d !== undefined)) { if (w.every((d) => d !== undefined)) applyWeek(w); else { st.same = false; w.forEach((d, i) => { if (d !== undefined) st.week[i] = d; }); } render(); const ta = $('[data-paste]'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    return;
  }
  if (t.dataset.o !== undefined) st.o = mins(t.value);
  else if (t.dataset.c !== undefined) st.c = mins(t.value);
  else if (t.dataset.d !== undefined) { const i = +t.dataset.d; const cur = st.week[i] || [null, null]; cur[+t.dataset.k] = mins(t.value); st.week[i] = cur; }
  else return;
  // 시각 칸은 다시 그리지 않는다 (입력 중 초점이 날아가지 않게). 아래 요약만 바꾼다
  const w = draftWeek(); $('#hstate').innerHTML = !w ? '' : late(w) ? `<p class="hsum ok">${esc(sum(w))}</p>` : `<p class="hsum warn">${esc(sum(w))}<br>어느 요일에도 21시 전에 닫아요. 저장하면 손님 지도와 추천에서 빠져요.</p>`;
});
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); save(); } });
load();
