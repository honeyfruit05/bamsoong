// 공연 끝나고 지금 갈 곳: 골목 야장 단위. 활기 = QR(0.6)·도시데이터(0.25)·S-DoT(0.15), 잔여석 = 배정 − 최근 90분 QR 테이블, 사장님 버튼으로 보정
// PIN 시드 없이 돈다: 시험용 가게를 직접 넣는다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { nowOrder, actOf, seatLevel } from '../src/bamtable.js';

// 계산만
assert.equal(actOf({ qr: 0.5, city: null, sdot: null }), 0.5, '있는 자료만으로 비중을 다시 나눈다');
assert.equal(actOf({ qr: 1, city: 0, sdot: 0 }), 0.6);
assert.equal(actOf({ qr: 0, city: 1, sdot: 1 }), 0.4);
assert.equal(actOf({}), 0);
assert.equal(seatLevel(6, 6), 'free'); assert.equal(seatLevel(2, 6), 'some'); assert.equal(seatLevel(1, 6), 'few'); assert.equal(seatLevel(0, 6), 'full');
assert.equal(seatLevel(0, 6, ['free', 'free', 'full']), 'free', '사장님 버튼 다수결이 QR 추정보다 앞선다');
assert.equal(seatLevel(6, 6, ['free', 'full']), 'full', '같으면 더 붐비는 쪽');
const r = (id, seat, act, free, walk_m) => ({ id, seat, act, free, walk_m });
assert.deepEqual(nowOrder([r('a', 'full', 0.9, 0, 10), r('b', 'few', 0.5, 1, 300), r('c', 'some', 0.5, 3, 500), r('d', 'free', 0, 6, 50), r('e', 'free', 0, 6, 20)]).map((x) => x.id),
  ['c', 'b', 'e', 'd', 'a'], '만석은 맨 뒤, 활기 같으면 남은 자리, 그다음 거리');

// API
const DB = makeD1();
DB.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
DB.exec(fs.readFileSync(new URL('../seed/bamtable.sql', import.meta.url), 'utf8'));
const now = new Date(), ago = (m) => new Date(now.getTime() - m * 60000).toISOString();
DB.exec(`UPDATE alleys SET tables=6 WHERE id='DEMO';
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
assert.deepEqual(d.char, { tags: [], n: 0, need: 3 }, '평가 3개 전에는 캐릭터가 없다');
// 서울시 실시간 도시데이터(영문)가 실제로 보내는 글자 그대로, 40분 늦은 기록도 활기에 들어간다
for (const [lv, v] of [['Comfortable', 0], ['Moderate', 0.33], ['Slightly crowded', 0.67], ['Crowded', 1]]) {
  DB.exec(`DELETE FROM live; INSERT INTO live (place, at, congest) VALUES ('성수카페거리', '${ago(40)}', '${lv}');`);
  const x = await (await worker.fetch(new Request('https://x/api/now'), { DB, OPS_TOKEN: 'x' })).json();
  assert.equal(x.alleys.find((y) => y.id === 'DEMO').parts.city, v, lv);
}
console.log('now ok');
