// 가게 확인 명단 일괄 입력(tools/sheet_to_sql.mjs)과 가짜 40곳 지우기(seed/fake40_remove_all.sql)
// PIN 파일 없이 schema.sql과 시험용 가게만으로 돈다
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { parseHours, readSheet, sheetRows, toSql, checkSql } from '../tools/sheet_to_sql.mjs';
import { parseTsv, pastedRows, weekText } from '../public/ops/sheet.js';

// ---- 영업시간 글 읽기 ----
const H = (t) => parseHours(t);
// 네이버 지도 "펼쳐보기" 복사 모양
assert.deepEqual(H('월\n17:00 - 01:00\n00:30 라스트오더\n화\n17:00 - 01:00\n수\n17:00 - 01:00\n목\n17:00 - 01:00\n금\n17:00 - 02:00\n토\n17:00 - 02:00\n일\n정기휴무 (매주 일요일)').week,
  [null, [1020, 60], [1020, 60], [1020, 60], [1020, 60], [1020, 120], [1020, 120]]);
// 명단 예시 줄 모양
assert.deepEqual(H('월~목 17:00 - 01:00\n금~토 17:00 - 02:00\n일 휴무').week, [null, [1020, 60], [1020, 60], [1020, 60], [1020, 60], [1020, 120], [1020, 120]]);
// 요일 없는 초안 한 줄: 매일로 보고 알림을 남긴다. 휴게시간과 라스트오더는 무시
{
  const r = H('11:30 ~ 22:00 (휴게시간 15:00 ~ 16:30)');
  assert.deepEqual(r.week, Array(7).fill([690, 1320]));
  assert.ok(r.notes.some((n) => n.includes('요일 없이')));
}
assert.deepEqual(H('매일 18:00 - 24:00').week, Array(7).fill([1080, 1440]));
assert.deepEqual(H('매일\n11:00 - 23:00\n15:00 - 17:00 브레이크타임').week, Array(7).fill([660, 1380]));
assert.deepEqual(H('평일 18:00 ~ 02:00\n주말 16:00 ~ 03:00').week, [[960, 180], [1080, 120], [1080, 120], [1080, 120], [1080, 120], [1080, 120], [960, 180]]);
assert.deepEqual(H('금~일 19:00-02:00').week, [[1140, 120], null, null, null, null, [1140, 120], [1140, 120]]);
assert.ok(H('금~일 19:00-02:00').notes.some((n) => n.includes('휴무로')));
assert.ok(H('').error);
assert.ok(H('전화 문의').error);
assert.ok(H('월 25:00 - 26:00').error);

// ---- 웹 붙여넣기 (/ops/paste): 엑셀에서 복사한 탭 글 ----
assert.deepEqual(parseTsv('a\t"x\ny ""q"""\tb\r\nc\td\r\n'), [['a', 'x\ny "q"', 'b'], ['c', 'd']]);
{
  const line = ['1', 'S00001', '가게', '포차', '성수역', '1', '지도 열기', '영업 중', '"월~목 17:00 - 01:00\n금~토 17:00 - 02:00\n일 휴무"', '북적북적', '', '', '소개', '영훈', ''].join('\t');
  const withHead = pastedRows(['순서\t가게 ID\t가게 이름\t업종\t위치(상권)\t층\t네이버 지도\t상태\t영업시간\t분위기 1\t분위기 2\t분위기 3\t한 줄 소개\t확인한 사람\t메모', line].join('\n'));
  assert.equal(withHead.ok.length, 1);
  assert.equal(withHead.ok[0].at, '2번째 줄');
  assert.equal(weekText(withHead.ok[0].week), '월~목 17:00~01:00, 금~토 17:00~02:00, 일 휴무');
  // 머리줄 없이, A열 없이 B열(가게 ID)부터 복사해도 같은 결과
  const noHead = pastedRows(line.split('\t').slice(1).join('\t'));
  assert.deepEqual(noHead.ok.map((x) => [x.id, x.who, x.vibes, x.line, x.at]), [['S00001', '영훈', ['lively'], '소개', '1번째 줄']]);
  assert.throws(() => pastedRows('그냥 글'), /가게 ID/);
}

// ---- 시험용 xlsx 만들기 (엑셀처럼 공유 문자열 + 압축) ----
function xlsx(rows) {
  const ss = [], idx = new Map(), si = (s) => { if (!idx.has(s)) { idx.set(s, ss.length); ss.push(s); } return idx.get(s); };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\n/g, '&#10;');
  const col = (i) => String.fromCharCode(65 + i);
  const sheet = `<?xml version="1.0"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, ci) => v == null ? '' : typeof v === 'number' ? `<c r="${col(ci)}${ri + 1}"><v>${v}</v></c>` : `<c r="${col(ci)}${ri + 1}" t="s"><v>${si(v)}</v></c>`).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const files = {
    'xl/workbook.xml': '<?xml version="1.0"?><workbook xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="작성 방법" sheetId="2" r:id="rId2"/><sheet name="가게 명단" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0"?><Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': sheet,
    'xl/worksheets/sheet2.xml': '<?xml version="1.0"?><worksheet><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>작성 방법</t></is></c></row></sheetData></worksheet>',
    'xl/sharedStrings.xml': `<?xml version="1.0"?><sst>${ss.map((s) => `<si><t xml:space="preserve">${esc(s)}</t></si>`).join('')}</sst>`
  };
  const locals = [], centrals = [];
  let off = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), data = zlib.deflateRawSync(raw), nm = Buffer.from(name), crc = zlib.crc32(raw);
    const lh = Buffer.alloc(30); lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14); lh.writeUInt32LE(data.length, 18); lh.writeUInt32LE(raw.length, 22); lh.writeUInt16LE(nm.length, 26);
    const ch = Buffer.alloc(46); ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16); ch.writeUInt32LE(data.length, 20); ch.writeUInt32LE(raw.length, 24); ch.writeUInt16LE(nm.length, 28); ch.writeUInt32LE(off, 42);
    locals.push(lh, nm, data); centrals.push(ch, nm); off += 30 + nm.length + data.length;
  }
  const cd = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(centrals.length / 2, 8); end.writeUInt16LE(centrals.length / 2, 10); end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(off, 16);
  return Buffer.concat([...locals, cd, end]);
}

const HEAD = ['순서', '가게 ID', '가게 이름', '업종', '위치(상권)', '층', '네이버 지도', '상태', '영업시간', '분위기 1', '분위기 2', '분위기 3', '한 줄 소개', '확인한 사람', '메모'];
const row = (n, id, name, state, hours, v, line, who) => [n, id, name, '포차', '성수역', '1', '지도 열기', state, hours, v[0] ?? null, v[1] ?? null, v[2] ?? null, line, who, null];
const ALLDAY = '매일 00:00 - 24:00';   // 시험 시각과 상관없이 늘 열려 있게
const book = xlsx([
  HEAD,
  ['예시', '(예시)', '(예시) 달빛포차', '포차', '성수동카페거리', '1', null, '영업 중', '월~목 17:00 - 01:00', '북적북적', null, null, '예시', '영훈', null],
  row(1, 'S00001', '시험 포차', '영업 중', ALLDAY, ['북적북적', '한국다운 경험'], "골목 안쪽 포차, 바깥 자리 있음 'A'", '영훈'),
  row(2, 'S00002', '시험 바', '영업 중', ALLDAY, ['조용하고 아늑', '혼자 가기 편함'], '바 자리 8석', '승훈'),
  row(3, 'S00003', '시험 고기집', '폐업', null, [], null, '은수'),
  row(4, 'S00004', '이름 없는 줄', '영업 중', ALLDAY, ['북적북적'], null, null),            // 확인한 사람 없음 → 건너뜀
  row(5, 'S00005', '충돌', '영업 중', ALLDAY, ['북적북적', '조용하고 아늑'], null, '영훈'),   // 함께 못 고르는 짝 → 문제
  row(6, 'S00006', '시간 없음', '영업 중', '전화 문의', [], null, '영훈'),                    // 영업시간 못 읽음 → 문제
  row(7, 'S98003', '가짜', '영업 중', ALLDAY, [], null, '영훈'),                                 // 가짜 번호 → 문제
  row(8, 'S00008', '낮 식당', '영업 중', '매일 11:00 - 20:00', ['가볍고 저렴'], null, '승훈'),  // 들어가지만 추천에는 안 나옴
  row(9, 'S00009', '못 찾음', '못 찾음', null, [], null, '승훈')
]);
const res = sheetRows(readSheet(book, '가게 명단'));
assert.deepEqual(res.ok.map((x) => x.id), ['S00001', 'S00002', 'S00008']);
assert.deepEqual(res.gone.map((x) => x.id), ['S00003']);
assert.deepEqual(res.bad.map((x) => x.id).sort(), ['S00005', 'S00006', 'S98003']);
assert.deepEqual(res.ok[0].vibes, ['lively', 'korean']);
assert.ok(res.ok.find((x) => x.id === 'S00008').notes.some((n) => n.includes('추천에는 안 나옴')));
// 한 가게가 두 줄이면 둘 다 뺀다
{
  const r = sheetRows(readSheet(xlsx([HEAD, row(1, 'S00001', 'a', '영업 중', ALLDAY, [], null, 'x'), row(2, 'S00001', 'b', '영업 중', ALLDAY, [], null, 'y')]), '가게 명단'));
  assert.equal(r.ok.length, 0);
  assert.equal(r.bad.length, 1);
}

// ---- 운영 DB와 같은 모양에 넣어 보기 ----
const DB = makeD1();
for (const f of ['../schema.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const ins = (id, name, cat) => DB.raw.prepare('INSERT INTO shops (id, name, cat, lat, lng) VALUES (?,?,?,37.54,127.05)').run(id, name, cat);
['S00001', 'S00002', 'S00003', 'S00008'].forEach((id, i) => ins(id, '가게' + i, i === 0 ? 'pocha' : 'bar'));
// 가짜 40곳과 예시 가게: 영업시간, 분위기, 골목 소속, 약속, 메뉴까지 (fake40.sql이 넣었을 만한 칸 전부)
const now = new Date().toISOString();
for (let i = 1; i <= 40; i++) {
  const id = 'S98' + String(i).padStart(3, '0');
  ins(id, `(예시) 가짜 ${i}`, 'bar');
  DB.raw.prepare('INSERT INTO hours (shop_id, week, at) VALUES (?,?,?)').run(id, JSON.stringify(Array(7).fill([0, 1440])), now);
  DB.raw.prepare('INSERT INTO shop_vibes (shop_id, vibes, at) VALUES (?,?,?)').run(id, '["lively"]', now);
  DB.raw.prepare("INSERT INTO attrs (shop_id, key, v, how, at) VALUES (?, 'quiet', 'yes', 'field', ?)").run(id, now);
  DB.raw.prepare("INSERT INTO alley_shops (alley_id, shop_id) VALUES ('DEMO', ?)").run(id);
  DB.raw.prepare("INSERT INTO promises (shop_id, k, v, at) VALUES (?, 'card', 'yes', ?)").run(id, now);
  DB.raw.prepare("INSERT INTO badges (shop_id, state) VALUES (?, 'on')").run(id);
  DB.raw.prepare("INSERT INTO menu_items (id, shop_id, name_ko, at) VALUES (?, ?, '맥주', ?)").run('m' + id, id, now);
}
ins('S99901', '(예시) 밤숭이네', 'pocha');
DB.raw.prepare('INSERT INTO hours (shop_id, week, at) VALUES (?,?,?)').run('S99901', JSON.stringify(Array(7).fill([0, 1440])), now);
DB.raw.prepare("INSERT INTO alley_shops (alley_id, shop_id) VALUES ('DEMO', 'S99901')").run();

// 입력 도구로 먼저 넣어 둔 분위기는 명단의 분위기 칸이 비었으면 그대로 둔다 (S00008은 명단에 분위기가 있으니 덮어씀)
DB.raw.prepare("INSERT INTO shop_vibes (shop_id, vibes, line, at) VALUES ('S00003', '[\"local\"]', '먼저 넣은 소개', ?)").run(now);
DB.exec(toSql(res));
assert.equal(DB.raw.prepare("SELECT line FROM shop_vibes WHERE shop_id='S00003'").get().line, '먼저 넣은 소개');
assert.ok(!toSql({ ok: [{ id: 'S00010', who: 'a', week: Array(7).fill(null), vibes: [], line: '' }], gone: [] }).includes('shop_vibes'));
const env = { DB, OPS_TOKEN: 'ops-test' };
const call = async (method, path, body) => {
  const r = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: r.status, json: await r.json() };
};
const count = (sql) => Object.values(DB.raw.prepare(sql).get())[0];
assert.equal(count("SELECT COUNT(*) FROM hours WHERE shop_id IN ('S00001','S00002','S00008')"), 3);
assert.equal(DB.raw.prepare("SELECT week FROM hours WHERE shop_id='S00003'").get().week, '"gone"');
assert.equal(DB.raw.prepare("SELECT line FROM shop_vibes WHERE shop_id='S00001'").get().line, "골목 안쪽 포차, 바깥 자리 있음 'A'");
// 확인 SQL: 모두 shops에 있음
assert.deepEqual({ ...DB.raw.prepare(checkSql(res)).get() }, { in_file: 4, found_in_shops: 4, missing: null });
// 같은 파일을 두 번 넣어도 줄이 늘지 않는다
DB.exec(toSql(res));
assert.equal(count("SELECT COUNT(*) FROM hours WHERE shop_id NOT LIKE 'S98%' AND shop_id <> 'S99901'"), 4);

// ---- 가짜 40곳 지우기 ----
const before = DB.raw.prepare(fs.readFileSync(new URL('../seed/fake40_check.sql', import.meta.url), 'utf8')).all();
assert.equal(before.find((r) => r.tbl === 'shops').n, 40);
assert.equal(before.find((r) => r.tbl === 'real hours (not fake, not gone)').n, 3);
DB.exec(fs.readFileSync(new URL('../seed/fake40_remove_all.sql', import.meta.url), 'utf8'));
const after = DB.raw.prepare(fs.readFileSync(new URL('../seed/fake40_check.sql', import.meta.url), 'utf8')).all();
for (const r of after) if (!r.tbl.startsWith('real')) assert.equal(r.n, 0, r.tbl);
assert.equal(count("SELECT COUNT(*) FROM shops WHERE id='S99901'"), 1);          // 예시 가게는 남는다
assert.equal(count("SELECT COUNT(*) FROM hours WHERE shop_id='S99901'"), 1);
assert.equal(count("SELECT COUNT(*) FROM alley_shops WHERE shop_id='S99901'"), 1);

// 지운 뒤 추천: 실제 가게만 나오고 가짜는 없다. 낮 식당(20시 마감)과 폐업은 안 나온다
{
  const r = await call('POST', '/api/ask', { text: 'somewhere quiet', lang: 'en' });
  assert.equal(r.status, 200);
  const ids = r.json.shops.map((s) => s.id);
  assert.ok(ids.length > 0);
  assert.ok(ids.every((id) => ['S00001', 'S00002', 'S99901'].includes(id)), ids.join());
  assert.equal(ids[0], 'S00002');   // 조용하고 아늑 → cozy
  const lively = await call('POST', '/api/ask', { text: 'lively korean night', lang: 'en' });
  assert.equal(lively.json.shops[0].id, 'S00001');
}
// 지도용 영업시간 목록에도 가짜가 없다
{
  const r = await call('GET', '/api/hours');
  assert.equal(r.status, 200);
  assert.ok(Object.keys(r.json.rows).every((id) => !id.startsWith('S980')));
  assert.equal(r.json.rows.S00003, 'gone');
}
// 실제 가게까지 비어도 추천이 깨지지 않는다 (빈 목록)
{
  DB.exec("DELETE FROM hours; DELETE FROM shop_vibes;");
  const r = await call('POST', '/api/ask', { text: 'quiet', lang: 'en' });
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.shops, []);
}
console.log('sheet ok');
