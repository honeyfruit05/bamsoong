// 시연용 골목 캐릭터 시드: 세 달빛야장에 서로 다른 유형이 뜨고, 지우는 SQL은 시드만 지운다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';

const DB = makeD1();
for (const f of ['../schema.sql', '../seed/bamtable.sql']) DB.exec(fs.readFileSync(new URL(f, import.meta.url), 'utf8'));
try { DB.exec(fs.readFileSync(new URL('../migrations/0010_rating_axes.sql', import.meta.url), 'utf8')); } catch { /* schema.sql 에 이미 있으면 */ }
DB.exec(`INSERT OR REPLACE INTO kv (k, v) VALUES ('venue_since', '2000-01-01T00:00:00.000Z');
  INSERT INTO alley_ratings (sitting_id, alley_id, again, vibes, shops, lang, at) VALUES ('Treal', 'DEMO', 1, '[]', '{}', 'ko', '${new Date().toISOString()}');`);
DB.exec(fs.readFileSync(new URL('../seed/demo_char_seed.sql', import.meta.url), 'utf8'));
const env = { DB };
const now = async () => (await (await worker.fetch(new Request('https://x/api/now'), env)).json()).alleys;
const type = Object.fromEntries((await now()).map((a) => [a.id, a.char.type]));
assert.deepEqual(type, { A3110131: 'loud-group-tourist', A3130070: 'loud-group-local', DEMO: 'quiet-group-tourist' });
DB.exec(fs.readFileSync(new URL('../seed/demo_char_remove.sql', import.meta.url), 'utf8'));
assert.deepEqual((await DB.prepare('SELECT sitting_id FROM alley_ratings').all()).results.map((r) => r.sitting_id), ['Treal'], '실제 평가는 남는다');
assert.ok((await now()).every((a) => a.char.type == null));
console.log('demo char ok');
