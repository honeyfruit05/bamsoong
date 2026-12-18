// 골목 띠: 중심선에서 양옆 12m, 끝도 12m 둥글게. 실제 골목 18곳 모두
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { band } from '../public/map/band.js';
const { alleys } = JSON.parse(fs.readFileSync(new URL('../public/data/streets.json', import.meta.url), 'utf8'));
const KX = 88200, KY = 111000;
const dist = ([x, y], [ax, ay], [bx, by]) => {
  const px = (x - ax) * KX, py = (y - ay) * KY, dx = (bx - ax) * KX, dy = (by - ay) * KY, t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - t * dx, py - t * dy);
};
test('골목 띠는 닫힌 고리이고 가장자리가 중심선에서 12m 안팎이다', () => {
  assert.equal(Object.keys(alleys).length, 18);
  for (const [id, s] of Object.entries(alleys)) {
    const r = band(s.line);
    assert.deepEqual(r[0], r[r.length - 1]);
    for (const p of r) { const d = Math.min(...s.line.slice(1).map((b, i) => dist(p, s.line[i], b))); assert.ok(d > 10.5 && d < 12.1, `${id} ${d}`); }
  }
});
