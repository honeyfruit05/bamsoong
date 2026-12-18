// 가게 확인 명단(xlsx)을 운영 DB에 넣을 SQL로 바꾼다. 사람이 지도를 보고 옮겨 적은 명단만 넣는다 (자동 수집 금지).
//   node tools/sheet_to_sql.mjs <명단.xlsx> [나올 파일.sql]
// 명단 읽기와 거르기는 웹 붙여넣기 화면(/ops/paste)과 같은 public/ops/sheet.js를 쓴다.
// 운영 DB에는 아무것도 하지 않는다. 실행은 사람이 wrangler로 한다.
import fs from 'node:fs';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { sheetRows, late } from '../public/ops/sheet.js';
export { VIBE_KO, parseHours, sheetRows, parseTsv } from '../public/ops/sheet.js';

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
