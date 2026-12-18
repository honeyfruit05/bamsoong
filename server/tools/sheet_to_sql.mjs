// 가게 확인 명단(xlsx)을 운영 DB에 넣을 SQL로 바꾼다. 사람이 지도를 보고 옮겨 적은 명단만 넣는다 (자동 수집 금지).
//   node tools/sheet_to_sql.mjs <명단.xlsx> [나올 파일.sql]
// 넣는 줄: "가게 ID"가 S00000 꼴이고 "확인한 사람"이 적혀 있고 "상태"가 영업 중(영업시간, 분위기, 한 줄 소개) 또는 폐업(지도에서 숨김)인 줄.
// 문제가 있는 줄은 넣지 않고 이유를 찍는다. 운영 DB에는 아무것도 하지 않는다. 실행은 사람이 wrangler로 한다.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

// 명단의 분위기 이름 → 서버 분위기 키 (src/vibes.js VIBES)
export const VIBE_KO = {
  '북적북적': 'lively', '조용하고 아늑': 'cozy', '데이트': 'romantic', '힙하고 사진 잘 나옴': 'trendy', '현지인이 가는 곳': 'local',
  '한국다운 경험': 'korean', '가볍고 저렴': 'casual', '특별한 날': 'fancy', '혼자 가기 편함': 'solo', '늦은 야식': 'snack'
};
const CLASH = [['lively', 'cozy'], ['casual', 'fancy']];   // 명단 작성 방법: 함께 고르지 않는 짝

// ---- xlsx 읽기 (zip + XML). 라이브러리 없이 필요한 만큼만 ----
function unzip(buf) {
  let e = buf.length - 22;
  while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('xlsx 파일이 아니에요 (zip 끝 표시가 없음)');
  const n = buf.readUInt16LE(e + 10), files = {};
  let p = buf.readUInt32LE(e + 16);
  for (let i = 0; i < n; i++) {
    const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), off = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl);
    const start = off + 30 + buf.readUInt16LE(off + 26) + buf.readUInt16LE(off + 28), raw = buf.subarray(start, start + csize);
    files[name] = () => (method === 0 ? raw : zlib.inflateRawSync(raw)).toString('utf8');
    p += 46 + nl + xl + cl;
  }
  return files;
}
const unxml = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, c) => c[0] === '#' ? String.fromCodePoint(c[1].toLowerCase() === 'x' ? parseInt(c.slice(2), 16) : +c.slice(1)) : { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[c.toLowerCase()]);
const textOf = (xml) => unxml([...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
const colNo = (ref) => [...ref.replace(/\d+/g, '')].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;

// 시트 하나를 줄 배열로. name이 없으면 첫 시트
export function readSheet(buf, name) {
  const z = unzip(buf);
  const wb = z['xl/workbook.xml']();
  const sheets = [...wb.matchAll(/<sheet\b[^>]*>/g)].map((m) => ({ name: unxml(/name="([^"]*)"/.exec(m[0])[1]), rid: /r:id="([^"]*)"/.exec(m[0])[1] }));
  const sh = sheets.find((s) => s.name === name) || sheets[0];
  const rels = z['xl/_rels/workbook.xml.rels']();
  const target = new RegExp(`<Relationship\\b[^>]*Id="${sh.rid}"[^>]*>`).exec(rels)[0].match(/Target="([^"]*)"/)[1];
  const path = target.startsWith('/') ? target.slice(1) : 'xl/' + target;
  const shared = z['xl/sharedStrings.xml'] ? [...z['xl/sharedStrings.xml']().matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textOf(m[1])) : [];
  const rows = [];
  for (const r of z[path]().matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const row = [];
    for (const c of r[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attr = c[1], body = c[2] || '', ref = /r="([A-Z]+\d+)"/.exec(attr)?.[1], t = /t="([^"]*)"/.exec(attr)?.[1];
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1];
      row[ref ? colNo(ref) : row.length] = t === 's' ? shared[+v] : t === 'inlineStr' ? textOf(body) : v == null ? null : unxml(v);
    }
    rows.push(row);
  }
  return rows;
}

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
const late = (w) => w.some((x) => x && (x[1] <= x[0] || x[1] >= 1260));

// ---- 명단 줄 → 넣을 것 ----
export function sheetRows(rows) {
  const h = rows.findIndex((r) => r && r.includes('가게 ID'));
  if (h < 0) throw new Error('"가게 ID" 칸이 있는 머리줄을 찾지 못했어요');
  const head = rows[h].map((x) => String(x ?? '').trim());
  const col = (n) => head.indexOf(n), need = ['가게 ID', '가게 이름', '상태', '영업시간', '한 줄 소개', '확인한 사람'];
  for (const n of need) if (col(n) < 0) throw new Error(`"${n}" 칸이 없어요`);
  const vcols = head.map((x, i) => /^분위기\s*\d+$/.test(x) ? i : -1).filter((i) => i >= 0);
  const out = { ok: [], gone: [], skip: [], bad: [] };
  rows.slice(h + 1).forEach((r, i) => {
    if (!r) return;
    const g = (n) => String(r[col(n)] ?? '').trim(), at = `${h + i + 2}행`;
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

const q = (s) => s == null ? 'NULL' : `'${String(s).replace(/'/g, "''")}'`;
export function toSql(res, at = new Date().toISOString()) {
  const L = ['-- 가게 확인 명단에서 만든 영업시간과 분위기. tools/sheet_to_sql.mjs가 만듦. 같은 가게는 덮어쓴다'];
  for (const x of res.ok) {
    const by = [...x.who].slice(0, 20).join('');
    L.push(`INSERT OR REPLACE INTO hours (shop_id, week, by_who, at) VALUES (${q(x.id)}, ${q(JSON.stringify(x.week))}, ${q(by)}, ${q(at)});`);
    // 분위기와 소개가 모두 비었으면 팀이 입력 도구로 넣어 둔 값을 지우지 않게 건너뛴다
    if (x.vibes.length || x.line) L.push(`INSERT OR REPLACE INTO shop_vibes (shop_id, vibes, line, by_who, at) VALUES (${q(x.id)}, ${q(JSON.stringify(x.vibes))}, ${q(x.line || null)}, ${q(by)}, ${q(at)});`);
  }
  for (const x of res.gone) L.push(`INSERT OR REPLACE INTO hours (shop_id, week, by_who, at) VALUES (${q(x.id)}, '"gone"', ${q([...x.who].slice(0, 20).join(''))}, ${q(at)});`);
  return L.join('\n') + '\n';
}
// 넣은 뒤 확인: 운영 DB의 가게 목록에 없는 번호를 찾는다 (있으면 그 줄은 추천에 안 나온다)
export function checkSql(res) {
  const ids = [...res.ok, ...res.gone].map((x) => `(${q(x.id)})`);
  if (!ids.length) return "SELECT 'nothing to check' AS note;\n";
  return `WITH ids(id) AS (VALUES ${ids.join(',')}) SELECT (SELECT COUNT(*) FROM ids) AS in_file, (SELECT COUNT(*) FROM ids WHERE id IN (SELECT id FROM shops)) AS found_in_shops, (SELECT group_concat(id) FROM ids WHERE id NOT IN (SELECT id FROM shops)) AS missing;\n`;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === fs.realpathSync(process.argv[1])) {
  const [src, dst = 'seed/real_shops.sql'] = process.argv.slice(2);
  if (!src) { console.error('사용법: node tools/sheet_to_sql.mjs <명단.xlsx> [나올 파일.sql]'); process.exit(2); }
  const res = sheetRows(readSheet(fs.readFileSync(src), '가게 명단'));
  fs.writeFileSync(dst, toSql(res));
  fs.writeFileSync(dst.replace(/\.sql$/, '') + '_check.sql', checkSql(res));
  console.log(`넣을 가게 ${res.ok.length}곳 (AI 추천에 나올 곳 ${res.ok.filter((x) => late(x.week)).length}곳), 폐업 표시 ${res.gone.length}곳, 건너뜀 ${res.skip.length}줄, 문제 ${res.bad.length}줄`);
  for (const x of res.ok) if (x.notes.length) console.log(`  참고 ${x.at} ${x.id} ${x.name}: ${x.notes.join(' / ')}`);
  for (const x of res.bad) console.log(`  문제 ${x.at} ${x.id} ${x.name}: ${x.why}`);
  console.log(`만든 파일: ${dst}, ${dst.replace(/\.sql$/, '')}_check.sql`);
}
