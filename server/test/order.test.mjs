// 테이블 주문 (/api/order): 앉은 손님만, 그 골목 약속 가게 메뉴만, 수량 1~20, 결제·개인 정보 없음. 가게 화면에 보인다. PIN 시드 없이 돈다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { ORDER } from '../src/bamtable.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/bamtable.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
DB.exec(`INSERT INTO shops (id, name, lat, lng, shop_pin) VALUES ('S90601', '(예시) 주문 포차', 37.5414, 127.0582, 'pin-o'), ('S90602', '(예시) 다른 골목', 37.5, 127.0, 'pin-p'), ('S90603', '(예시) 약속 전', 37.5414, 127.0582, 'pin-q');
  INSERT INTO alley_shops VALUES ('DEMO','S90601'), ('A3110131','S90602'), ('DEMO','S90603');
  INSERT INTO badges (shop_id, state) VALUES ('S90601','on'), ('S90602','on');
  INSERT INTO menu_items (id, shop_id, name_ko, price, at) VALUES ('M1','S90601','어묵탕',12000,'x'), ('M2','S90601','맥주',5000,'x'), ('M9','S90602','남의 메뉴',1000,'x'), ('M3','S90603','약속 전 메뉴',1000,'x');`);
const env = { DB, OPS_TOKEN: 'x' };
const call = async (method, path, body, pin) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json', ...(pin ? { 'x-shop-pin': pin } : {}) }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};
const sit = (await call('POST', '/api/visit', { alley: 'DEMO', table: 4, g: 'a'.repeat(16), lang: 'en' })).json;
const send = (o) => call('POST', '/api/order', { sitting: sit.sitting, shop: 'S90601', items: [{ id: 'M1', n: 2 }, { id: 'M2', n: 3 }], ...o });

const ok = await send();
assert.equal(ok.status, 200);
assert.equal(ok.json.total, 2 * 12000 + 3 * 5000);
assert.equal(ok.json.code, sit.code);
assert.equal(ok.json.table, 4);
for (const [o, code] of [
  [{ sitting: 'T-nope' }, 404],                       // 앉은 기록 없음
  [{ shop: 'S90602', items: [{ id: 'M9', n: 1 }] }, 400], // 다른 골목 가게
  [{ shop: 'S90603', items: [{ id: 'M3', n: 1 }] }, 400], // 약속 전 가게
  [{ items: [{ id: 'M9', n: 1 }] }, 400],             // 다른 가게 메뉴
  [{ items: [] }, 400], [{ items: [{ id: 'M1', n: 0 }] }, 400], [{ items: [{ id: 'M1', n: 21 }] }, 400], [{ items: [{ id: 'M1', n: 1.5 }] }, 400],
  [{ items: [{ id: 'M1', n: 1 }, { id: 'M1', n: 1 }] }, 400]
]) assert.equal((await send(o)).status, code, JSON.stringify(o));

// 가게 화면에 주문이 번호, 테이블과 함께 보인다
const home = (await call('GET', '/api/bshop/S90601/home', null, 'pin-o')).json;
assert.equal(home.orders.length, 1);
assert.deepEqual(home.orders[0].items.map((x) => [x.ko, x.n]), [['어묵탕', 2], ['맥주', 3]]);
assert.equal(home.orders[0].code, sit.code);
assert.equal(home.orders[0].table_no, 4);
assert.ok(!('guest' in home.orders[0]), '기기 표시는 가게에 보내지 않는다');

// 한 자리 주문 수 한도
for (let i = 1; i < ORDER.per_sitting; i++) assert.equal((await send()).status, 200);
assert.equal((await send()).status, 429);
console.log('order ok');
