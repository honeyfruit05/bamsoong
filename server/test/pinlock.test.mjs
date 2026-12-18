// 가게 PIN 잠금: 15분에 10번 틀리면 맞는 PIN도 429. 다른 가게는 영향 없음. 15분이 지나면 풀린다. PIN 시드 없이 돈다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker, { PIN_LOCK } from '../src/index.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/bamtable.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
DB.exec(`INSERT INTO shops (id, name, lat, lng, shop_pin) VALUES ('S90701', '(예시) 잠금 포차', 37.5414, 127.0582, 'pin-l'), ('S90702', '(예시) 옆 포차', 37.5414, 127.0582, 'pin-m');
  INSERT INTO alley_shops VALUES ('DEMO','S90701'), ('DEMO','S90702');`);
const env = { DB, OPS_TOKEN: 'x' };
const home = async (id, pin) => (await worker.fetch(new Request(`https://x/api/bshop/${id}/home`, { headers: { 'x-shop-pin': pin } }), env)).status;

assert.equal(await home('S90701', 'pin-l'), 200);
for (let i = 0; i < PIN_LOCK.fails; i++) assert.equal(await home('S90701', 'wrong' + i), 401);
assert.equal(await home('S90701', 'pin-l'), 429);      // 맞는 PIN도 잠김
assert.equal(await home('S90702', 'pin-m'), 200);      // 다른 가게는 그대로
assert.equal(await home('S99999', 'x'), 401);          // 없는 가게는 기록도 안 남긴다
assert.equal((await DB.prepare("SELECT COUNT(*) n FROM kv WHERE k LIKE 'pinfail:%'").first()).n, 1);
// 15분이 지나면 풀린다
DB.exec(`UPDATE kv SET v='{"n":${PIN_LOCK.fails},"t":${Date.now() - PIN_LOCK.min * 60000 - 1000}}' WHERE k='pinfail:S90701'`);
assert.equal(await home('S90701', 'pin-l'), 200);
// 3분 체험 가게는 PIN 없이 여는 길이 그대로
assert.notEqual(await home('S99901', ''), 429);
console.log('pinlock ok');
