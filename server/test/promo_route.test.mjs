// 홍보 표시(/api/now의 promo)와 걷는 길 대신 묻기(/api/route). PIN 시드 없이 돈다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';
import { walkRoute, promosNow } from '../src/bamtable.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/bamtable.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
const t = Date.now(), iso = (m) => new Date(t + m * 60000).toISOString();
DB.exec(`INSERT INTO shops (id, name, lat, lng, shop_pin) VALUES ('S90701', '(예시) 홍보 포차', 37.5414, 127.0582, 'pin-h'), ('S90702', '(예시) 지난 홍보', 37.5414, 127.0582, 'pin-i');
  INSERT INTO promos VALUES ('P1','S90701','DEMO','on','${iso(-60)}','${iso(60 * 24)}','${iso(-60)}'),
    ('P2','S90702','DEMO','on','${iso(-60 * 48)}','${iso(-60)}','${iso(-30)}'),
    ('P3','S90702','DEMO','off','${iso(-10)}','${iso(600)}','${iso(-5)}');`);
const env = { DB, OPS_TOKEN: 'x' };
const get = async (path) => { const r = await worker.fetch(new Request('https://x' + path), env); return { status: r.status, json: await r.json() }; };

// 기간 지난 것, 끈 것은 빼고 지금 걸린 것만
const pm = await promosNow(env);
assert.deepEqual(pm.DEMO, { shop_id: 'S90701', name: '(예시) 홍보 포차' });
const now = (await get('/api/now')).json;
const demo = now.alleys.find((x) => x.id === 'DEMO');
assert.equal(demo.promo.shop_id, 'S90701');
assert.ok(now.alleys.every((x) => x.open === true), '시연 동안 손님 화면은 모두 운영 중');
assert.ok(now.alleys.filter((x) => x.id !== 'DEMO').every((x) => x.promo === null));

// 표가 없어도 /api/now는 깨지지 않는다
const DB2 = makeD1();
DB2.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8').replace(/CREATE TABLE IF NOT EXISTS promos[^;]*;\s*CREATE INDEX IF NOT EXISTS promos_alley[^;]*;/, ''));
assert.deepEqual(await promosNow({ DB: DB2 }), {});

// 걷는 길: 좌표 검사, 좌표는 넷째 자리로 줄여 보낸다, 실패하면 route null
const U = (q) => new URL('https://x/api/route?' + q);
const body = async (r) => ({ status: r.status, json: await r.json() });
assert.equal((await body(await walkRoute(U('flng=1&flat=2&tlng=127&tlat=37.5')))).status, 400);
assert.equal((await body(await walkRoute(U('flng=127.0&flat=37.5&tlng=127.5&tlat=37.5')))).status, 400);   // 20km 넘음
let asked = '';
const fake = async (u) => { asked = u; return new Response(JSON.stringify({ routes: [{ geometry: { coordinates: [[127.0581, 37.5414], [127.0566, 37.544]] }, distance: 412.4, duration: 300.2 }] })); };
const ok = await body(await walkRoute(U('flng=127.058195123&flat=37.541421999&tlng=127.0566&tlat=37.544'), fake));
assert.equal(ok.status, 200);
assert.equal(ok.json.route.m, 412);
assert.equal(ok.json.route.coords.length, 2);
assert.ok(asked.includes('127.0582,37.5414;127.0566,37.5440'), asked);
const down = await body(await walkRoute(U('flng=127.0582&flat=37.5414&tlng=127.0566&tlat=37.544'), async () => { throw new Error('down'); }));
assert.equal(down.json.route, null);
console.log('promo route ok');
