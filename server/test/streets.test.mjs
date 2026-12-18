// 골목을 길 선과 테이블 자리로 그리는 자료: 자리 수가 테이블 수를 따라가고, 달빛야장에는 점이 없다
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { RULES } from '../src/bamtable.js';

const read = (f) => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
// 지도 라이브러리는 브라우저에서만 뜨므로 빈 값으로 바꿔 불러온다
const src = read('../public/map/bammap.js').replace(/^import .*maplibre-gl\.mjs';/m, 'const MLMap = 0, Marker = 0, AttributionControl = 0, LngLatBounds = 0;');
const { alleyFeatures } = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const AL = JSON.parse(read('../public/data/alleys.json'));
AL.streets = JSON.parse(read('../public/data/streets.json')).alleys;

const draw = (a, al = AL) => alleyFeatures(al, [a], () => ({ fo: 0.2, lo: 0.5 })).features;
const of = (fs2, type) => fs2.filter((f) => f.geometry.type === type);
const pilot = { id: 'A3110131', role: 'pilot' }, S = AL.streets.A3110131;
for (const n of [0, 4, 6]) assert.deepEqual(of(draw({ ...pilot, tables: n }), 'Point').map((f) => f.geometry.coordinates), S.spots.slice(0, n));
const [area] = draw({ ...pilot, tables: 6 });
assert.ok(area.properties.fo <= 0.03 && area.properties.lo === 0);
assert.deepEqual(of(draw({ ...pilot, tables: 6 }), 'LineString')[0].geometry.coordinates, S.line);
for (const a of AL.alleys.filter((x) => x.role === 'dalbit' || x.role === 'proposed')) {
  const f = draw({ ...a, tables: 6 });
  assert.equal(of(f, 'LineString').length, 1, a.name); assert.equal(of(f, 'Point').length, 0, a.name);
}
// 길 자료가 없는 대회장과, 길 파일을 못 받은 경우는 예전처럼 구역만
assert.equal(draw({ id: 'DEMO', role: 'demo', tables: 6, lng: 127, lat: 37.5 }).length, 1);
assert.equal(draw({ ...pilot, tables: 6 }, { alleys: AL.alleys })[0].properties.lo, 0.5);
// 배정이 줄 수 있는 가장 많은 테이블도 자리 후보 안에 들어간다
for (const [id, s] of Object.entries(AL.streets)) assert.ok(s.spots.length >= RULES.bounds.tables[1], id);
console.log('streets ok');
