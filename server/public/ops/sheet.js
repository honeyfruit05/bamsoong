// 가게 확인 명단 읽기: 영업시간 글, 분위기 이름, 거르기 규칙. 브라우저(/ops/paste)와 tools/sheet_to_sql.mjs가 함께 쓴다.
// 사람이 지도를 보고 옮겨 적은 명단만 넣는다 (자동 수집 금지). "확인한 사람"이 빈 줄은 넣지 않는다.
// 명단의 분위기 이름 → 서버 분위기 키 (src/vibes.js VIBES)
export const VIBE_KO = {
  '북적북적': 'lively', '조용하고 아늑': 'cozy', '데이트': 'romantic', '힙하고 사진 잘 나옴': 'trendy', '현지인이 가는 곳': 'local',
  '한국다운 경험': 'korean', '가볍고 저렴': 'casual', '특별한 날': 'fancy', '혼자 가기 편함': 'solo', '늦은 야식': 'snack'
};
const CLASH = [['lively', 'cozy'], ['casual', 'fancy']];   // 명단 작성 방법: 함께 고르지 않는 짝

// ---- 영업시간 글 → 일~토 7칸 [여는 분, 닫는 분] 또는 null(휴무) ----
// 네이버 지도 "펼쳐보기"를 복사한 글, "월~목 17:00 - 01:00" 같은 줄, 요일 없는 한 줄(매일로 봄)을 읽는다.
// 휴게시간과 라스트오더는 무시하고 여는 시각과 닫는 시각만 쓴다.
const DAY = { '일': 0, '월': 1, '화': 2, '수': 3, '목': 4, '금': 5, '토': 6 };
const DAYSPEC = /^(매일|평일|주말|[월화수목금토일](?:요일)?(?:\s*[~\-–,·/]\s*[월화수목금토일](?:요일)?)*)(?=\s|$|\d|\()/;
function daysOf(spec) {
  if (spec === '매일') return [0, 1, 2, 3, 4, 5, 6];
  if (spec === '평일') return [1, 2, 3, 4, 5];
  if (spec === '주말') return [0, 6];
  const out = new Set(), parts = spec.replace(/요일/g, '').split(/\s*[,·/]\s*/);
  for (const part of parts) {
    const [a, b] = part.split(/\s*[~\-–]\s*/).map((x) => DAY[x]);
    if (b == null) { out.add(a); continue; }
    for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }   // 금~일처럼 주를 넘어가도 된다
  }
  return [...out];
}
const RANGE = /(\d{1,2})\s*[:시]\s*(\d{2})\s*분?\s*[-~–—]\s*(?:다음\s*날|익일)?\s*(\d{1,2})\s*[:시]\s*(\d{2})/;
const SKIP = /라스트\s*오더|L\.?\s*O\b|브레이크|휴게|쉬는\s*시간/i;
export function parseHours(text) {
  const week = [undefined, undefined, undefined, undefined, undefined, undefined, undefined], notes = [];
  let cur = null, noDay = false;
  for (let line of String(text || '').split(/\r?\n/)) {
    line = line.trim();
    if (!line) continue;
    const ds = DAYSPEC.exec(line);
    if (ds) { cur = daysOf(ds[1]); line = line.slice(ds[0].length).trim(); }
    const off = /휴무|휴일|쉼|쉽니다|닫음/.test(line) && !RANGE.test(line);
    if (off) {
      const named = [...line.matchAll(/매주\s*([월화수목금토일])/g)].map((m) => DAY[m[1]]);
      for (const d of named.length ? named : cur || []) week[d] = null;
      continue;
    }
    const main = line.replace(/\([^)]*\)/g, ' ');
    const m = RANGE.exec(main);
    if (!m) continue;
    const k = main.search(SKIP);
    if (k !== -1 && k < m.index) continue;   // "15:00 - 17:00 브레이크타임" 앞뒤 어느 쪽이든 휴게 줄은 건너뜀
    if (k !== -1 && !ds && cur && cur.every((d) => week[d])) continue;
    const o = +m[1] * 60 + +m[2], c = +m[3] * 60 + +m[4];
    if (+m[2] > 59 || +m[4] > 59 || o > 1440 || c > 1440) return { error: `시각이 이상해요: ${m[0]}` };
    let days = cur;
    if (!days) { days = [0, 1, 2, 3, 4, 5, 6]; noDay = true; }
    for (const d of days) if (week[d] === undefined) week[d] = [o === 1440 ? 0 : o, c];
  }
  const said = week.filter((d) => d !== undefined).length;
  if (!week.some((d) => Array.isArray(d))) return { error: '영업시간을 읽지 못했어요' };
  if (noDay) notes.push('요일 없이 적혀 있어 매일 같은 시간으로 넣음');
  if (said < 7) notes.push(`적히지 않은 요일 ${7 - said}일은 휴무로 넣음`);
  return { week: week.map((d) => d ?? null), notes };
}

// 밤 21시 이후까지 여는 날이 하루라도 있어야 추천에 나온다 (bamtable.js lateShop과 같은 기준)
export const late = (w) => w.some((x) => x && (x[1] <= x[0] || x[1] >= 1260));

// ---- 명단 줄 → 넣을 것 ----
export function sheetRows(rows, label = (n) => `${n}행`) {
  const h = rows.findIndex((r) => r && r.includes('가게 ID'));
  if (h < 0) throw new Error('"가게 ID" 칸이 있는 머리줄을 찾지 못했어요');
  const head = rows[h].map((x) => String(x ?? '').trim());
  const col = (n) => head.indexOf(n), need = ['가게 ID', '가게 이름', '상태', '영업시간', '한 줄 소개', '확인한 사람'];
  for (const n of need) if (col(n) < 0) throw new Error(`"${n}" 칸이 없어요`);
  const vcols = head.map((x, i) => /^분위기\s*\d+$/.test(x) ? i : -1).filter((i) => i >= 0);
  const out = { ok: [], gone: [], skip: [], bad: [] };
  rows.slice(h + 1).forEach((r, i) => {
    if (!r) return;
    const g = (n) => String(r[col(n)] ?? '').trim(), at = label(h + i + 2);
    const id = g('가게 ID'), name = g('가게 이름'), who = g('확인한 사람'), state = g('상태');
    if (!/^S\d{5}$/.test(id)) { if (id || name) out.skip.push({ at, id, name, why: '가게 ID가 S00000 꼴이 아님 (예시 줄 등)' }); return; }
    if (/^S980\d\d$|^S999\d\d$/.test(id)) { out.bad.push({ at, id, name, why: '가짜·예시 가게 번호는 넣지 않음' }); return; }
    if (!who) { if (state) out.skip.push({ at, id, name, why: '확인한 사람이 비어 있음' }); return; }
    if (state === '폐업') { out.gone.push({ at, id, name, who }); return; }
    if (state !== '영업 중') { out.skip.push({ at, id, name, why: `상태 "${state || '빈칸'}"` }); return; }
    const hrs = parseHours(g('영업시간'));
    if (hrs.error) { out.bad.push({ at, id, name, why: hrs.error }); return; }
    const labels = vcols.map((c) => String(r[c] ?? '').trim()).filter(Boolean);
    const unknown = labels.filter((l) => !VIBE_KO[l]);
    if (unknown.length) { out.bad.push({ at, id, name, why: `모르는 분위기: ${unknown.join(', ')}` }); return; }
    const vibes = [...new Set(labels.map((l) => VIBE_KO[l]))];
    const clash = CLASH.find(([a, b]) => vibes.includes(a) && vibes.includes(b));
    if (clash) { out.bad.push({ at, id, name, why: `함께 고르지 않는 분위기: ${labels.join(', ')}` }); return; }
    const line = g('한 줄 소개').replace(/\s+/g, ' ');
    if ([...line].length > 60) { out.bad.push({ at, id, name, why: `한 줄 소개가 60자를 넘음 (${[...line].length}자)` }); return; }
    const notes = [...hrs.notes];
    if (!late(hrs.week)) notes.push('21시 전에 닫아 AI 추천에는 안 나옴');
    out.ok.push({ at, id, name, who, week: hrs.week, vibes, line, notes });
  });
  const dup = new Map();
  for (const x of [...out.ok, ...out.gone]) dup.set(x.id, (dup.get(x.id) || 0) + 1);
  for (const [id, n] of dup) if (n > 1) {
    out.bad.push({ at: '-', id, name: '', why: `같은 가게 ID가 ${n}줄. 모두 뺌` });
    out.ok = out.ok.filter((x) => x.id !== id); out.gone = out.gone.filter((x) => x.id !== id);
  }
  return out;
}


// ---- 엑셀·구글 시트에서 복사한 칸 (탭으로 나뉜 글) ----
// 줄바꿈이 든 칸은 큰따옴표로 감싸져 오고, 안의 큰따옴표는 두 번 적혀 온다
export function parseTsv(text) {
  const rows = [], s = String(text || '').replace(/\r\n?/g, '\n');
  let row = [], cell = '', i = 0, quoted = false;
  while (i < s.length) {
    const ch = s[i];
    if (quoted) {
      if (ch === '"' && s[i + 1] === '"') { cell += '"'; i += 2; continue; }
      if (ch === '"') { quoted = false; i++; continue; }
      cell += ch; i++; continue;
    }
    if (ch === '"' && cell === '') { quoted = true; i++; continue; }
    if (ch === '\t') { row.push(cell); cell = ''; i++; continue; }
    if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; i++; continue; }
    cell += ch; i++;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim()));
}
// 명단 시트의 칸 순서 (A열부터). 머리줄 없이 붙여 넣으면 이 순서로 본다
export const HEAD = ['순서', '가게 ID', '가게 이름', '업종', '위치(상권)', '층', '네이버 지도', '상태', '영업시간', '분위기 1', '분위기 2', '분위기 3', '한 줄 소개', '확인한 사람', '메모'];
// 붙여 넣은 글 → sheetRows 결과. 머리줄이 있으면 그 이름으로, 없으면 가게 ID 칸을 찾아 명단 순서에 맞춘다
export function pastedRows(text) {
  const rows = parseTsv(text);
  if (!rows.length) throw new Error('붙여 넣은 칸이 없어요');
  if (rows.some((r) => r.map((x) => x.trim()).includes('가게 ID'))) return sheetRows(rows, (n) => `${n}번째 줄`);
  const width = Math.max(...rows.map((r) => r.length));
  let idCol = -1, best = 0;
  for (let c = 0; c < width; c++) { const n = rows.filter((r) => /^S\d{5}$/.test(String(r[c] || '').trim())).length; if (n > best) { best = n; idCol = c; } }
  if (idCol < 0) throw new Error('가게 ID(S00000) 칸을 찾지 못했어요. 머리줄까지 같이 복사해 주세요');
  const off = idCol - HEAD.indexOf('가게 ID');
  const head = Array.from({ length: Math.max(width, HEAD.length + off) }, (_, c) => HEAD[c - off] ?? '');
  return sheetRows([head, ...rows], (n) => `${n - 1}번째 줄`);
}
// 일주일 표 → 짧은 글. 예: "월~목 17:00~01:00, 금~토 17:00~02:00, 일 휴무"
const DN = ['일', '월', '화', '수', '목', '금', '토'];
const hm = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const same = (a, b) => (a === null && b === null) || (!!a && !!b && a[0] === b[0] && a[1] === b[1]);
export function weekText(w) {
  const on = w.filter(Boolean);
  if (on.length === 7 && on.every((d) => same(d, on[0]))) return `매일 ${hm(on[0][0])}~${hm(on[0][1])}`;
  const order = [1, 2, 3, 4, 5, 6, 0], out = [];
  for (let i = 0; i < 7;) {
    let j = i; while (j + 1 < 7 && same(w[order[j + 1]], w[order[i]])) j++;
    const d = w[order[i]];
    out.push(`${i === j ? DN[order[i]] : DN[order[i]] + '~' + DN[order[j]]} ${d ? hm(d[0]) + '~' + hm(d[1]) : '휴무'}`); i = j + 1;
  }
  return out.join(', ');
}
