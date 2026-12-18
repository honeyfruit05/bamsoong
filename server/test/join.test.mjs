// 가게 참여 신청(공급자 플랫폼): 검증, 덮어쓰기, 손님 화면에 안 나옴, 예시 가게만 승인과 현장 확인까지, 토큰
// PIN 시드 없이 돈다: 시험용 가게 둘을 직접 넣는다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/bamtable.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
DB.exec(`INSERT INTO shops (id, name, lat, lng, zone, exists_state) VALUES ('S90201', '(예시) 시험 포차', 37.5414, 127.0582, '성수', 'open'), ('S90202', '시험 실제 고깃집', 37.5415, 127.0583, '성수', 'open'), ('S90203', '시험 폐업집', 37.5415, 127.0583, '성수', 'closed');
  INSERT INTO alley_shops (alley_id, shop_id) VALUES ('DEMO', 'S90201');`);
const env = { DB, OPS_TOKEN: 'ops-test' };
const call = async (method, path, body, head = {}) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...head }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};
const ops = (body, t = 'ops-test') => call('POST', '/api/ops/join', body, { 'x-ops-token': t });
const ALL = { card: 'yes', menu_en: 'yes', solo: 'yes', price: 'yes', quiet: 'yes', trash: 'yes', close: 'yes' };
const form = (o = {}) => ({ shop: 'S90201', alley: 'DEMO', promises: ALL, menu: [{ ko: '김치전', price: '9,000' }], hours: '18:00~01:00, 월 휴무', line: '골목 끝 포차', wants: ['group', 'wait'], ...o });

// 정보와 가게 찾기
const info = (await call('GET', '/api/join/info')).json;
assert.deepEqual(info.alleys.map((a) => a.id).sort(), ['A3110131', 'A3130070', 'DEMO'], '테이블을 내는 골목만 (비교, 기준 골목 제외)');
assert.equal(info.promises.length, 7); assert.deepEqual(Object.keys(info.helps).sort(), ['group', 'setup', 'wait']);
const found = (await call('GET', '/api/join/shops?q=' + encodeURIComponent('시험'))).json.rows.map((r) => r.id);
assert.equal(found[0], 'S90201', '예시 가게가 먼저'); assert.ok(!found.includes('S90203'), '폐업은 안 나옴');
assert.deepEqual((await call('GET', '/api/join/shops?q=' + encodeURIComponent('%'))).json.rows, [], '% 는 글자 그대로');
assert.deepEqual((await call('GET', '/api/join/shops?q=')).json.rows, []);

// 검증
for (const [o, code] of [[{ shop: 'S00000' }, 404], [{ shop: "S90201' OR 1=1" }, 400], [{ alley: 'INSADONG' }, 400], [{ alley: 'A3110134' }, 400], [{ menu: [] }, 400], [{ menu: [{ ko: '  ' }] }, 400], [{ hours: '' }, 400]]) {
  assert.equal((await call('POST', '/api/join', form(o))).status, code, JSON.stringify(o));
}
const a = (await call('POST', '/api/join', form({ wants: ['group', 'group', 'pay', 3], menu: [{ ko: 'x'.repeat(80), price: '모름' }, { ko: '파전', price: '2000000' }, { ko: 'a' }, { ko: 'b' }] }))).json;
assert.equal(a.status, 'pending'); assert.equal(a.example, true);
let row = (await call('GET', '/api/joins')).json.rows[0];
assert.deepEqual(row.wants, ['group']); assert.equal(row.menu.length, 3); assert.equal(row.menu[0].ko.length, 30); assert.equal(row.menu[0].price, null); assert.equal(row.menu[1].price, null);

// 같은 가게의 대기 신청은 덮어쓴다
const a2 = (await call('POST', '/api/join', form({ hours: '19:00~02:00' }))).json;
assert.equal(a2.id, a.id); assert.equal(a2.again, true);
let list = (await call('GET', '/api/joins')).json;
assert.equal(list.count.pending, 1); assert.equal(list.rows[0].hours, '19:00~02:00'); assert.equal(list.wants.group, 1); assert.equal(list.wants.wait, 1); assert.equal(list.rows[0].kept, 7);

// 실제 가게 신청: 목록에 적어 낸 글이 없고, 승인해도 본인 확인 뒤 처리에서 멈춘다
const b = (await call('POST', '/api/join', form({ shop: 'S90202', line: '<script>x</script>' }))).json;
assert.equal(b.example, false);
const rb = (await call('GET', '/api/joins')).json.rows.find((r) => r.id === b.id);
assert.equal(rb.line, undefined); assert.equal(rb.menu, undefined); assert.equal(rb.hours, undefined);

// 승인 전 신청은 손님 화면에 없다
assert.ok(!JSON.stringify((await call('GET', '/api/map')).json).includes('S90202'));
assert.ok(!JSON.stringify((await call('GET', '/api/menu?a=DEMO&t=1')).json).includes('시험 실제'));

// 토큰
assert.equal((await ops({ id: a.id, act: 'approve' }, 'nope')).status, 403);
assert.equal((await ops({ id: a.id, act: 'approve' }, '')).status, 403);

// 예시 가게: 승인 → 현장 확인 → 약속 적용과 배지
assert.equal((await ops({ id: a.id, act: 'checked' })).status, 409, '승인 전에는 현장 확인 못 함');
assert.equal((await DB.prepare("SELECT COUNT(*) n FROM badges WHERE shop_id='S90201'").first()).n, 0);
assert.equal((await ops({ id: a.id, act: 'approve' })).json.status, 'approved');
assert.equal((await DB.prepare("SELECT COUNT(*) n FROM badges WHERE shop_id='S90201'").first()).n, 0, '승인만으로 배지가 켜지지 않는다');
assert.equal((await call('GET', '/api/join/' + a.id)).json.status, 'approved');
// 승인된 신청을 낸 기기만 PIN 없이 그 가게를 연다. 열쇠가 없거나 다른 가게면 막힌다
const K = { 'x-shop-key': `${a2.id}.${a2.key}` }, home = (id, h) => call('GET', `/api/bshop/${id}/home`, null, h);
assert.match(a2.key, /^[0-9a-f]{32}$/); assert.ok(!JSON.stringify((await call('GET', '/api/joins')).json).includes(a2.key));
assert.equal((await home('S90201', K)).status, 200);
assert.equal((await home('S90202', K)).status, 401);
for (const h of [{}, { 'x-shop-key': a2.id }, { 'x-shop-key': a2.id + '.' }, { 'x-shop-key': a2.id + '.null' }]) assert.equal((await home('S90201', h)).status, 401);
const c = (await ops({ id: a.id, act: 'checked' })).json;
assert.equal(c.status, 'checked'); assert.equal(c.member, true);
assert.equal((await DB.prepare("SELECT state FROM badges WHERE shop_id='S90201'").first()).state, 'on');
assert.equal((await ops({ id: a.id, act: 'approve' })).status, 409, '두 번 승인 안 됨');

// 실제 가게: 승인은 held, 현장 확인 불가, 배지 없음
assert.equal((await ops({ id: b.id, act: 'approve' })).json.status, 'held');
assert.equal((await ops({ id: b.id, act: 'checked' })).status, 409);
assert.equal((await home('S90202', { 'x-shop-key': `${b.id}.${b.key}` })).status, 401, '실제 가게는 승인을 눌러도 열리지 않는다');
assert.equal((await DB.prepare("SELECT COUNT(*) n FROM badges WHERE shop_id='S90202'").first()).n, 0);
assert.equal((await ops({ id: b.id, act: 'reject' })).json.status, 'rejected');

// 상태 조회
assert.equal((await call('GET', '/api/join/Jnope')).status, 404);
assert.equal((await call('GET', '/api/join/J000000000000')).status, 404);
list = (await call('GET', '/api/joins')).json;
assert.deepEqual([list.count.pending, list.count.checked, list.count.rejected], [0, 1, 1]);
// 짧은 신청 (시안 6): 테이블 수, 마감, 세 가지 동의. 메뉴 없이도 받고, 하나라도 빠지면 400
const short = (o = {}) => ({ shop: 'S90202', alley: 'A3110131', tables: 3, close: '23:30', agree: ['confirm', 'seats', 'score'], ...o });
for (const [o, code] of [[{ tables: 0 }, 400], [{ tables: 11 }, 400], [{ tables: 2.5 }, 400], [{ close: '03:00' }, 400], [{ agree: ['confirm', 'seats'] }, 400], [{ alley: 'NOPE' }, 400], [{ plan: 'free' }, 400]])
  assert.equal((await call('POST', '/api/join', short(o))).status, code, JSON.stringify(o));
const sh = (await call('POST', '/api/join', short())).json;
assert.equal(sh.status, 'pending');
const shRow = (await call('GET', '/api/joins')).json.rows.find((r) => r.id === sh.id);
assert.equal(shRow.alley, '성수동카페거리'); assert.deepEqual(shRow.menu || [], []);
assert.equal((await DB.prepare('SELECT hours FROM join_requests WHERE id=?').bind(sh.id).first()).hours, '테이블 3개, 마감 23:30, 요금제 기본');
// 요금제: 값은 PLANS 한 곳, 플러스로 다시 내면 덮어씀
assert.deepEqual(Object.keys(info.plans), ['basic', 'plus']);
const sh2 = (await call('POST', '/api/join', short({ plan: 'plus' }))).json;
assert.equal((await DB.prepare('SELECT hours FROM join_requests WHERE id=?').bind(sh2.id).first()).hours, '테이블 3개, 마감 23:30, 요금제 플러스');
assert.deepEqual(info.tables, [1, 10]); assert.ok(info.close.includes('23:30')); assert.deepEqual(info.agree, ['confirm', 'seats', 'score']);
console.log('join ok');
