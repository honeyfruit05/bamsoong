// 팀 영업시간 입력 도구: /ops/hours.html  (사람이 확인해서 적는다. 지도 사이트를 자동으로 읽지 않는다)
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const ss = { get: (k) => { try { return sessionStorage.getItem('bt_' + k) || ''; } catch { return ''; } }, set: (k, v) => { try { sessionStorage.setItem('bt_' + k, v); } catch { /* */ } } };
const st = { rows: [], open: null, draft: null, vibes: {}, dv: [], dl: '' };
// 분위기 이름 (팀이 가게를 확인하고 고른다. 손님 추천은 이 값만 쓴다)
const VKO = { local: '현지인이 가는 곳', lively: '북적북적', cozy: '조용하고 아늑', romantic: '데이트', trendy: '힙하고 사진 잘 나옴', korean: '한국다운 경험', casual: '가볍고 저렴', fancy: '특별한 날', solo: '혼자 가기 편함', snack: '늦은 야식' };
$('#tok').value = ss.get('opstok'); $('#who').value = ss.get('who');
$('#tok').addEventListener('input', (e) => ss.set('opstok', e.target.value));
$('#who').addEventListener('input', (e) => ss.set('who', e.target.value));
$('#todo').addEventListener('change', render);
$('#all').addEventListener('change', render);
const hhmm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const mins = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? (+m[1] % 24) * 60 + +m[2] : null; };
const sum = (w) => w === 'gone' ? '지도에서 뺐어요 (없거나 음식점이 아님)' : w.map((d, i) => `${DAYS[i]} ${d ? hhmm(d[0]) + '~' + hhmm(d[1]) : '휴무'}`).join(', ');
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
async function load() {
  const r = await fetch('/api/hours/todo?n=1100').then((x) => x.json());
  st.rows = r.rows; st.vibes = r.vibes || {}; render();
}
function editor(r) {
  const w = st.draft;
  return `<div class="ed">
    <textarea data-paste placeholder="네이버 지도의 영업시간을 복사해 여기에 붙이면 아래 칸이 채워져요. 예: 매일 11:00 - 22:00"></textarea>
    <div class="days">${DAYS.map((d, i) => `<div><span>${d}</span><input type="time" data-d="${i}" data-k="0" value="${w[i] ? hhmm(w[i][0]) : ''}" ${w[i] === null ? 'disabled' : ''} aria-label="${d} 여는 시각"><input type="time" data-d="${i}" data-k="1" value="${w[i] ? hhmm(w[i][1]) : ''}" ${w[i] === null ? 'disabled' : ''} aria-label="${d} 닫는 시각"><label><input type="checkbox" data-off="${i}" ${w[i] === null ? 'checked' : ''}> 휴무</label></div>`).join('')}</div>
    <div class="vb"><span class="foot">분위기 (직접 확인한 것만, 여러 개 가능)</span><div class="vbs">${Object.keys(st.vibes).map((k) => `<label><input type="checkbox" data-vb="${k}" ${st.dv.includes(k) ? 'checked' : ''}>${esc(VKO[k] || st.vibes[k])}</label>`).join('')}</div>
    <input type="text" data-line maxlength="60" value="${esc(st.dl)}" placeholder="한 줄 소개 (선택). 예: 숯불 닭갈비, 2층 창가 자리" aria-label="한 줄 소개"></div>
    <p class="foot" style="margin:0">닫는 시각이 여는 시각보다 이르면 다음 날 새벽으로 봐요 (예: 17:00, 02:00).</p>
    <div class="acts"><button class="btn sm" type="button" data-save="${r.id}">저장</button><button class="btn sm ghost" type="button" data-copy>월요일 값을 모든 요일에</button><button class="btn sm ghost" type="button" data-cancel>취소</button>${r.week ? `<button class="btn sm ghost" type="button" data-del="${r.id}">기록 지우기</button>` : ''}</div>
  </div>`;
}
function render() {
  const only = $('#todo').checked, done = st.rows.filter((r) => r.week).length;
  const all = $('#all').checked, pool = st.rows.filter((r) => all || r.grp === 0 || r.week || r.id === st.open); $('#count').textContent = all ? `전체 음식점 ${st.rows.length}곳 중 ${done}곳 확인` : `밤 장사 업종 ${st.rows.filter((r) => r.grp === 0).length}곳 중 ${st.rows.filter((r) => r.grp === 0 && r.week).length}곳 확인`;
  $('#list').innerHTML = pool.filter((r) => !only || !r.week || r.id === st.open).slice(0, 60).map((r) => `<li data-id="${r.id}">
    <div class="top"><span class="nm">${esc(r.name)}</span><span class="mt">${esc([['밤 장사 업종', '', '낮 장사로 보임 (이름 기준)'][r.grp] || '', r.zone && r.zone !== '골목 밖' ? r.zone : '', r.floor ? r.floor + '층' : '', r.id].filter(Boolean).join(', '))}</span></div>
    ${Array.isArray(r.week) && !r.week.some((d) => d && (d[1] <= d[0] || d[1] >= 1260)) ? '<div class="st" style="color:#FFB39A">어느 요일에도 21시 전에 닫아서 손님 지도에는 나오지 않아요</div>' : ''}${r.week ? `<div class="st">${esc(sum(r.week))}${r.by_who ? ' (' + esc(r.by_who) + ')' : ''}</div>` : ''}${Array.isArray(r.week) ? `<div class="st">${r.vibes && r.vibes.length ? '분위기: ' + esc(r.vibes.map((k) => VKO[k] || k).join(', ')) + (r.line ? ' / ' + esc(r.line) : '') : '<span style="color:#FFB39A">분위기 미입력 (추천에는 업종으로만 나와요)</span>'}</div>` : ''}
    ${st.open === r.id ? editor(r) : `<div class="acts"><a class="nv" target="_blank" rel="noopener" href="https://map.naver.com/p/search/${encodeURIComponent(r.name + ' 성수')}">네이버 지도에서 보기</a><button class="btn sm ghost" type="button" data-edit="${r.id}">${r.week === 'gone' ? '영업시간 적기' : r.week ? '고치기' : '적기'}</button>${r.week === 'gone' ? `<button class="btn sm ghost" type="button" data-del="${r.id}">지도에 다시 넣기</button>` : `<button class="btn sm ghost" type="button" data-gone="${r.id}">지도에서 빼기</button>`}</div>`}
  </li>`).join('') || '<li><span class="foot">모두 확인했어요.</span></li>';
}
const say = (t, ok) => { const m = $('#msg'); m.hidden = false; m.className = 'msg ' + (ok ? 'ok' : 'no'); m.textContent = t; };
async function post(body, path = '/api/ops/hours') {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ops-token': $('#tok').value }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error === 'forbidden' ? '운영 토큰이 맞지 않아요' : j.error || '오류 ' + r.status);
}
document.addEventListener('click', async (e) => {
  const t = e.target;
  if (t.dataset.edit) { const r = st.rows.find((x) => x.id === t.dataset.edit); st.open = r.id; st.dv = [...(r.vibes || [])]; st.dl = r.line || ''; st.draft = Array.isArray(r.week) ? r.week.map((d) => (d ? [...d] : null)) : Array(7).fill(undefined); return render(); }
  if (t.dataset.cancel !== undefined) { st.open = null; return render(); }
  if (t.dataset.copy !== undefined) { const m = st.draft[1]; st.draft = st.draft.map(() => (m ? [...m] : m)); return render(); }
  if (t.dataset.vb) { st.dv = t.checked ? [...new Set([...st.dv, t.dataset.vb])] : st.dv.filter((v) => v !== t.dataset.vb); return; }
  if (t.dataset.off !== undefined) { st.draft[+t.dataset.off] = t.checked ? null : undefined; return render(); }
  try {
    if (t.dataset.gone) { await post({ shop: t.dataset.gone, week: 'gone', by: $('#who').value }); const r = st.rows.find((x) => x.id === t.dataset.gone); r.week = 'gone'; say(`${r.name}: 지도에서 뺐어요. 되돌리려면 '안 한 곳만'을 끄고 '지도에 다시 넣기'를 누르세요.`, true); return render(); }
    if (t.dataset.del) { await post({ shop: t.dataset.del, week: null }); st.rows.find((x) => x.id === t.dataset.del).week = null; st.open = null; say('기록을 지웠어요. 다시 처음 상태예요.', true); return render(); }
    if (t.dataset.save) {
      if (st.draft.some((d) => d === undefined || (d && (d[0] == null || d[1] == null)))) return say('일곱 요일을 모두 채우거나 휴무로 표시해 주세요.', false);
      await post({ shop: t.dataset.save, week: st.draft, by: $('#who').value });
      const r = st.rows.find((x) => x.id === t.dataset.save); r.week = st.draft; r.by_who = $('#who').value;
      if (st.dv.length || st.dl || r.vibes) { await post({ shop: r.id, vibes: st.dv, line: st.dl, by: $('#who').value }, '/api/ops/vibes'); r.vibes = [...st.dv]; r.line = st.dl; } st.open = null; say(`${r.name} 저장했어요.`, true); return render();
    }
  } catch (err) { say(err.message, false); }
});
document.addEventListener('input', (e) => {
  const t = e.target;
  if (t.dataset.paste !== undefined) { const w = parse(t.value); let n = 0; w.forEach((d, i) => { if (d !== undefined) { st.draft[i] = d; n++; } }); if (n) { const v = t.value; render(); const ta = $('[data-paste]'); ta.value = v; ta.focus(); } return; }
  if (t.dataset.line !== undefined) { st.dl = t.value; return; }
  if (t.dataset.d !== undefined) { const i = +t.dataset.d; const cur = st.draft[i] || [null, null]; cur[+t.dataset.k] = mins(t.value); st.draft[i] = cur; }
});
load();
