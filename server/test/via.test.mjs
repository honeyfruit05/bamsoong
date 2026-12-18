// 손님이 들어온 길: 직접, 넘김, AI 안내 뒤, 체험을 따로 세고 점수에는 넣지 않는다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/seed.sql', '../seed/bamtable.sql', '../seed/seoul.sql', '../seed/demo_shop_PRIVATE.sql', '../seed/example_shops_PRIVATE.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
await DB.prepare("INSERT OR REPLACE INTO kv (k, v) VALUES ('venue_since', '2099-01-01T00:00:00.000Z')").run();
const env = { DB, OPS_TOKEN: 'ops-test' };
const call = async (method, path, body) => {
  const res = await worker.fetch(new Request('https://x' + path, { method, headers: { 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined }), env);
  return { status: res.status, json: await res.json() };
};
let n = 0;
const sit = async (body, g = (++n).toString(16).padStart(16, 'e')) => (await call('POST', '/api/visit', { alley: 'DEMO', table: 1, g, lang: 'ko', ...body })).json;
const alley = async (id = 'DEMO') => (await call('GET', '/api/scorecard')).json.alleys.find((a) => a.id === id);
const ways = async (id) => { const { shops, ...w } = (await alley(id)).ways; return w; };

assert.deepEqual(await ways(), { direct: 0, from: 0, ask: 0, tour: 0 });
await sit({});
await sit({ from: 'S99902' });
await sit({ ask: true });
await sit({ tour: true });
await sit({ tour: true, from: 'S99902', ask: true });   // 체험은 다른 길에 섞지 않는다
await sit({ from: 'S99902', ask: true });               // 넘김이 AI 안내보다 먼저
assert.deepEqual(await ways(), { direct: 1, from: 2, ask: 1, tour: 2 });

// 틀린 가게 번호와 기기 번호가 없는 손님은 조용히 직접으로 센다
for (const from of ['S00000', 'nope', "S99902' OR 1=1", ['S99902'], { a: 1 }, 5]) assert.ok((await sit({ from })).sitting, String(from));
await sit({ from: 'S99902' }, 'no-device');
assert.deepEqual(await ways(), { direct: 8, from: 2, ask: 1, tour: 2 });

// 같은 손님이 같은 날 같은 가게의 넘김으로 다른 골목에 또 앉아도 실적은 1건, 다른 가게의 넘김은 따로
const g = 'f'.repeat(16);
await sit({ from: 'S99902' }, g);
await sit({ from: 'S99902' }, g);   // 3시간 안: 같은 자리
await sit({ from: 'S99902', alley: 'A3110131' }, g);
assert.equal((await ways()).from, 3); assert.deepEqual(await ways('A3110131'), { direct: 1, from: 0, ask: 0, tour: 0 });
await sit({ from: 'S99903', alley: 'A3130070' }, g);
assert.equal((await ways('A3130070')).from, 1);
// 다음 날에는 다시 1건
await DB.prepare('UPDATE sittings SET at=? WHERE guest=?').bind(new Date(Date.now() - 25 * 3600e3).toISOString(), g).run();
await sit({ from: 'S99902' }, g);
assert.equal((await DB.prepare("SELECT COUNT(*) n FROM sit_via v JOIN sittings t ON t.id=v.sitting_id WHERE v.shop_id='S99902' AND t.guest=?").bind(g).first()).n, 2);

// 넘긴 가게는 성적표에만 나온다. 앉은 손님, 지도, 메뉴 응답에는 없다
const d = await alley();
assert.equal(d.ways.shops[0].id, 'S99902'); assert.ok(d.ways.shops[0].name);
assert.ok(!('via' in await sit({ from: 'S99902' })));
const menu = (await call('GET', '/api/menu?alley=DEMO')).json;
assert.ok(!/"ways"|"via"/.test(JSON.stringify(menu) + JSON.stringify((await call('GET', '/api/map')).json)));

// 점수와 배정은 들어온 길과 상관없다
const score = async () => { const a = await alley(); return [a.trend, a.next, a.score]; };
const s0 = await score();
await DB.prepare('DELETE FROM sit_via').run();
assert.deepEqual(await score(), s0);

// 넘김 링크로 온 손님에게 먼저 보여 줄 골목
assert.deepEqual((await call('GET', '/api/near?from=S99902')).json, { alley: 'DEMO' });
for (const x of ['', '?from=S00000', '?from=x']) assert.equal((await call('GET', '/api/near' + x)).status, 404);

// 표를 만들기 전에 코드가 먼저 배포돼도 손님은 앉을 수 있다
DB.exec('DROP TABLE sit_via');
for (const b of [{ from: 'S99902' }, { tour: true }, { ask: true }]) assert.ok((await sit(b)).code);
assert.equal((await ways()).from, 0);
console.log('via ok');
