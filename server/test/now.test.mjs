// 공연 끝나고 지금 갈 곳: 골목 야장 단위. 활기 = QR(0.6)·도시데이터(0.25)·S-DoT(0.15), 잔여석 = 배정 − 최근 90분 QR 테이블, 사장님 버튼으로 보정
// PIN 시드 없이 돈다: 시험용 가게를 직접 넣는다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { nowOrder, actOf, seatLevel, openAt, typeOf, contribOf, demoGlow } from '../src/bamtable.js';

// 계산만
assert.equal(actOf({ qr: 0.5, city: null, sdot: null }), 0.5, '있는 자료만으로 비중을 다시 나눈다');
assert.equal(actOf({ qr: 1, city: 0, sdot: 0 }), 0.6);
assert.equal(actOf({ qr: 0, city: 1, sdot: 1 }), 0.4);
assert.equal(actOf({}), 0);
assert.deepEqual(contribOf({ qr: 1, city: 1, sdot: 1 }), { qr: 60, city: 25, sdot: 15 });
assert.deepEqual(contribOf({ qr: 0.5, city: null, sdot: null }), { qr: 50, city: null, sdot: null }, '없는 자료는 빼고 나눈다');
assert.equal(seatLevel(6, 6), 'free'); assert.equal(seatLevel(2, 6), 'some'); assert.equal(seatLevel(1, 6), 'few'); assert.equal(seatLevel(0, 6), 'full');
assert.equal(seatLevel(0, 6, ['free', 'free', 'full']), 'free', '사장님 버튼 다수결이 QR 추정보다 앞선다');
assert.equal(seatLevel(6, 6, ['free', 'full']), 'full', '같으면 더 붐비는 쪽');
const r = (id, seat, act, free, walk_m) => ({ id, seat, act, free, walk_m });
assert.deepEqual(nowOrder([r('a', 'full', 0.9, 0, 10), r('b', 'few', 0.5, 1, 300), r('c', 'some', 0.5, 3, 500), r('d', 'free', 0, 6, 50), r('e', 'free', 0, 6, 20)]).map((x) => x.id),
  ['c', 'b', 'e', 'd', 'a'], '만석은 맨 뒤, 활기 같으면 남은 자리, 그다음 거리');
assert.deepEqual(nowOrder([{ ...r('x', 'free', 0.9, 6, 10), open: false }, { ...r('y', 'full', 0.1, 0, 10), open: true }, { ...r('z', 'few', 0.2, 1, 10), open: true }]).map((x) => x.id),
  ['z', 'y', 'x'], '영업이 끝난 야장은 활기가 높아도 만석보다 뒤');

// 영업 시간 (서울 시각)
const kst = (h, m) => Date.UTC(2026, 11, 18, h - 9, m);
assert.equal(openAt('19:00', '23:00', kst(22, 0)), true);
assert.equal(openAt('19:00', '23:00', kst(23, 30)), false);
assert.equal(openAt('19:00', '02:00', kst(25, 30)), true, '자정 넘는 마감');
assert.equal(openAt('19:00', '02:00', kst(18, 0)), false);

// 골목 유형: 세 축을 고른 평가만, 3개부터
const A = (s_, c, g) => ({ axes: JSON.stringify({ s: s_, c, g }) });
assert.deepEqual(typeOf([]), { an: 0, axes: null, type: null });
assert.equal(typeOf([A('loud', 'group', 'local'), A('loud', 'group', 'local')]).type, null, '2개로는 유형이 없다');
const t3 = typeOf([A('loud', 'group', 'local'), A('loud', 'solo', 'tourist'), A('quiet', 'group', 'tourist'), { axes: null }, { axes: '{"s":"x"}' }]);
assert.equal(t3.an, 3, '축이 없거나 틀린 평가는 세지 않는다');
assert.equal(t3.type, 'loud-group-tourist');
assert.deepEqual(t3.axes, { s: 0.67, c: 0.67, g: 0.33 });
assert.equal(typeOf([A('loud', 'group', 'local'), A('quiet', 'solo', 'tourist'), A('loud', 'solo', 'local'), A('quiet', 'group', 'tourist')]).type, 'loud-group-local', '반반이면 앞쪽 글자');

// API
const DB = makeD1();
DB.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
DB.exec(fs.readFileSync(new URL('../seed/bamtable.sql', import.meta.url), 'utf8'));
DB.exec(fs.readFileSync(new URL('../seed/seoul.sql', import.meta.url), 'utf8'));
const now = new Date(), ago = (m) => new Date(now.getTime() - m * 60000).toISOString();
DB.exec(`UPDATE alleys SET tables=6 WHERE id='DEMO'; UPDATE alleys SET open_at='00:00', close_at='00:00';
  INSERT INTO sittings (id, alley_id, table_no, code, at) VALUES ('s1','DEMO',1,'1111','${ago(10)}'), ('s2','DEMO',1,'2222','${ago(20)}'), ('s3','DEMO',2,'3333','${ago(80)}'), ('s4','DEMO',3,'4444','${ago(100)}');
  INSERT INTO live (place, at, congest) VALUES ('성수카페거리', '${ago(5)}', 'Crowded');`);
const res = await worker.fetch(new Request('https://x/api/now'), { DB, OPS_TOKEN: 'x' });
assert.equal(res.status, 200);
const j = await res.json();
const d = j.alleys.find((a) => a.id === 'DEMO');
assert.equal(d.seated, 2, '같은 테이블 번호는 한 번, 90분 넘은 앉기는 빼고');
assert.equal(d.free, 4);
assert.equal(d.seat, 'free', '6개 중 4개 남으면 여유');
assert.equal(d.parts.city, 1, '성수 골목은 도시데이터 혼잡도를 쓴다');
assert.ok(d.act > 0 && d.act <= 1);
assert.equal(j.alleys[0].id, 'DEMO', '활기가 있는 골목이 먼저');
assert.deepEqual(d.char, { tags: [], n: 0, need: 3, type: null, axes: null, an: 0 }, '평가 3개 전에는 캐릭터가 없다');
assert.equal(d.open, true); assert.ok(Array.isArray(d.names));
// 서울시 실시간 도시데이터(영문)가 실제로 보내는 글자 그대로, 40분 늦은 기록도 활기에 들어간다
for (const [lv, v] of [['Comfortable', 0], ['Moderate', 0.33], ['Slightly crowded', 0.67], ['Crowded', 1]]) {
  DB.exec(`DELETE FROM live; INSERT INTO live (place, at, congest) VALUES ('성수카페거리', '${ago(40)}', '${lv}');`);
  const x = await (await worker.fetch(new Request('https://x/api/now'), { DB, OPS_TOKEN: 'x' })).json();
  assert.equal(x.alleys.find((y) => y.id === 'DEMO').parts.city, v, lv);
}
// 손님 지도는 달빛야장·제안 골목도 싣는다. 시연 밝기(kv demo_glow)는 실제 활기보다 클 때만, demo 표시와 함께
assert.deepEqual(demoGlow({ v: '{"A":0.5,"B":2,"C":"x"}' }), { A: 0.5 }, '0~1 숫자만');
assert.deepEqual(demoGlow(null), {}); assert.deepEqual(demoGlow({ v: 'not json' }), {});
assert.ok(j.alleys.some((a) => a.id.startsWith('D')) && j.alleys.some((a) => a.id.startsWith('P')), '달빛야장과 제안 골목도 있다');
DB.exec(`INSERT INTO kv (k, v) VALUES ('demo_glow', '{"D3110902":0.9,"DEMO":0.01}')`);
const g = await (await worker.fetch(new Request('https://x/api/now'), { DB, OPS_TOKEN: 'x' })).json();
assert.equal(g.alleys.find((a) => a.id === 'D3110902').act, 0.9); assert.equal(g.alleys.find((a) => a.id === 'D3110902').demo, true);
assert.equal(g.alleys.find((a) => a.id === 'DEMO').demo, undefined, '실제 활기가 더 크면 시연 값은 쓰지 않는다');
console.log('now ok');
