// 활기 숫자와 구성값이 같은 자료에서 나온다 (12/19 은수 "활기 95인데 다 0"). 시연용 무작위 밝기는 쓰지 않는다. PIN 시드 없이 돈다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { actOf, NOW } from '../src/bamtable.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/bamtable.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
// 예전 시연 밝기 값이 남아 있어도 무시해야 한다
DB.exec(`INSERT OR REPLACE INTO kv (k, v) VALUES ('demo_glow', '{"DEMO":0.95,"A3130070":0.9}');`);
// 시연 시드: 최근 90분 안, 서로 다른 테이블 번호 6개 (SEED-), 같은 번호를 또 넣어도 한 번만 센다. 90분 밖은 세지 않는다
const ago = (m) => `strftime('%Y-%m-%dT%H:%M:%fZ','now','-${m} minutes')`;
DB.exec(`INSERT INTO sittings (id, alley_id, table_no, code, at) VALUES
  ('SEED-1','DEMO',1,'1001',${ago(10)}), ('SEED-2','DEMO',2,'1002',${ago(20)}), ('SEED-3','DEMO',3,'1003',${ago(30)}),
  ('SEED-4','DEMO',4,'1004',${ago(40)}), ('SEED-5','DEMO',5,'1005',${ago(50)}), ('SEED-6','DEMO',6,'1006',${ago(60)}),
  ('SEED-7','DEMO',6,'1007',${ago(5)}), ('SEED-OLD','DEMO',7,'1008',${ago(NOW.seat_min + 5)});`);
const env = { DB, OPS_TOKEN: 'x' };
const now = await (await worker.fetch(new Request('https://x/api/now'), env)).json();
for (const x of now.alleys) {
  assert.equal(x.act, actOf(x.parts), `${x.id}: 활기 = 구성값 계산`);
  const sum = Object.values(x.contrib).filter((v) => v != null).reduce((t, v) => t + v, 0);
  assert.ok(Math.abs(sum - x.act * 100) <= 2, `${x.id}: 몫의 합 ${sum} ≈ 활기 ${x.act * 100}`);
  assert.equal(x.free, Math.max(0, x.tables - x.seated), `${x.id}: 남은 테이블 = 배정 − 앉음`);
}
const demo = now.alleys.find((x) => x.id === 'DEMO');
assert.equal(demo.seated, 6, '서로 다른 번호 6개, 90분 밖은 빼고');
assert.equal(demo.parts.qr, Math.min(1, 6 / demo.tables));
assert.equal(demo.demo, true, 'SEED- 앉음이 있으면 시연 기록');
const cafe = now.alleys.find((x) => x.id === 'A3130070');
assert.equal(cafe.seated, 0); assert.notEqual(cafe.act, 0.9, '예전 무작위 0.9를 쓰지 않는다 (S-DoT 같은 실제 몫만)');
assert.equal(cafe.demo, false);
console.log('now live ok');
