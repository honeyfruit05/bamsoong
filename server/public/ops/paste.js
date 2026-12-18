// 명단 붙여넣기: /ops/paste. 엑셀·구글 시트에서 복사한 명단 → 미리 보기 → /api/ops/hours, /api/ops/vibes로 저장
// 읽기와 거르기 규칙은 tools/sheet_to_sql.mjs와 같은 sheet.js를 쓴다
import { pastedRows, weekText, VIBE_KO } from '/ops/sheet.js';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KO = Object.fromEntries(Object.entries(VIBE_KO).map(([ko, k]) => [k, ko]));
const ss = { get: (k) => { try { return sessionStorage.getItem('bt_' + k) || ''; } catch { return ''; } }, set: (k, v) => { try { sessionStorage.setItem('bt_' + k, v); } catch { /* */ } } };
const st = { res: null, known: null, saved: new Map(), busy: false };
$('#tok').value = ss.get('opstok');
$('#tok').addEventListener('input', (e) => ss.set('opstok', e.target.value));
// 확인 목록(/api/hours/todo)에 있는 가게 번호. 없는 번호는 막지 않고 알려만 준다
fetch('/api/hours/todo?n=1100').then((r) => r.json()).then((j) => { st.known = new Set(j.rows.map((r) => r.id)); render(); }).catch(() => {});

function li(x, extra) {
  return `<li><span class="nm">${esc(x.name || x.id)}<small>${esc(x.id)} · ${esc(x.at)}</small></span>${extra}</li>`;
}
function render() {
  const r = st.res;
  $('#act').hidden = true;
  if (!r) { $('#view').innerHTML = ''; return; }
  if (r.error) { $('#sumr').innerHTML = `<span class="err">${esc(r.error)}</span>`; $('#view').innerHTML = ''; return; }
  const n = r.ok.length + r.gone.length, done = [...st.saved.values()].filter((v) => v === true).length;
  $('#sumr').innerHTML = `저장할 가게 <b>${r.ok.length}곳</b>, 폐업 표시 <b>${r.gone.length}곳</b>. 문제 ${r.bad.length}줄, 건너뛴 줄 ${r.skip.length}줄.${done ? ` 저장 완료 ${done}곳.` : ''}`;
  const unknown = (id) => st.known && !st.known.has(id) ? '<span class="nt">확인 목록에 없는 가게 번호예요. 번호를 다시 봐 주세요.</span>' : '';
  const mark = (id) => { const v = st.saved.get(id); return v === true ? '<span class="ok">저장했어요</span>' : v ? `<span class="nt">저장 못 함: ${esc(v)}</span>` : ''; };
  let h = '';
  if (r.ok.length) h += `<p class="grp">저장할 가게</p><ul class="lst">${r.ok.map((x) => li(x, `<span>${esc(weekText(x.week))}</span><span>${x.vibes.length ? esc(x.vibes.map((k) => KO[k]).join(', ')) : '분위기 없음'}${x.line ? ' · ' + esc(x.line) : ''} · ${esc(x.who)}</span>${x.notes.map((t) => `<span class="nt">${esc(t)}</span>`).join('')}${unknown(x.id)}${mark(x.id)}`)).join('')}</ul>`;
  if (r.gone.length) h += `<p class="grp">폐업 (지도에서 뺌)</p><ul class="lst">${r.gone.map((x) => li(x, `<span>${esc(x.who)}</span>${unknown(x.id)}${mark(x.id)}`)).join('')}</ul>`;
  if (r.bad.length) h += `<p class="grp bad">문제가 있어 저장하지 않는 줄</p><ul class="lst">${r.bad.map((x) => li(x, `<span class="nt">${esc(x.why)}</span>`)).join('')}</ul>`;
  if (r.skip.length) h += `<p class="grp dim">건너뛴 줄 ${r.skip.length}줄</p><ul class="lst">${r.skip.map((x) => li(x, `<span>${esc(x.why)}</span>`)).join('')}</ul>`;
  $('#view').innerHTML = h;
  if (n) { $('#act').hidden = false; $('#save').disabled = st.busy; $('#save').textContent = st.busy ? '저장하는 중' : `${n}곳 저장하기`; }
}
$('#src').addEventListener('input', () => {
  st.saved.clear();
  const t = $('#src').value;
  if (!t.trim()) { st.res = null; $('#sumr').textContent = ''; return render(); }
  try { st.res = pastedRows(t); } catch (e) { st.res = { error: e.message }; }
  render();
});
async function post(path, body) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json', 'x-ops-token': $('#tok').value }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error === 'forbidden' ? '운영 토큰이 맞지 않아요' : j.error || '오류 ' + r.status);
}
$('#save').addEventListener('click', async () => {
  const r = st.res; if (!r || r.error || st.busy) return;
  if (!$('#tok').value) { $('#sumr').innerHTML = '<span class="err">위에 운영 토큰을 먼저 적어 주세요. 토큰은 팀원에게 말로 받으세요.</span>'; return; }
  st.busy = true; render();
  for (const x of r.ok) {
    try {
      await post('/api/ops/hours', { shop: x.id, week: x.week, by: x.who });
      // 분위기와 소개가 모두 비었으면 먼저 넣어 둔 값을 지우지 않게 보내지 않는다
      if (x.vibes.length || x.line) await post('/api/ops/vibes', { shop: x.id, vibes: x.vibes, line: x.line, by: x.who });
      st.saved.set(x.id, true);
    } catch (e) { st.saved.set(x.id, e.message); if (/토큰/.test(e.message)) break; }
    render();
  }
  for (const x of r.gone) {
    try { await post('/api/ops/hours', { shop: x.id, week: 'gone', by: x.who }); st.saved.set(x.id, true); } catch (e) { st.saved.set(x.id, e.message); if (/토큰/.test(e.message)) break; }
    render();
  }
  st.busy = false; render();
});
