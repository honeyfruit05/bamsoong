// 길 중심선을 양옆으로 half 미터씩 넓힌 띠 (끝은 둥글게). 꺾임이 완만한 짧은 길에만 쓴다
// shortcut: 아주 날카롭게 꺾인 길에서는 안쪽이 겹칠 수 있다, 그런 길이 생기면 제대로 된 버퍼 계산으로 바꾼다
const KX = 88200, KY = 111000;   // 서울에서 경도·위도 1도의 미터
export function band(line, half = 12) {
  const p = line.map(([x, y]) => [x * KX, y * KY]);
  const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const at = ([x, y], t) => [(x + Math.cos(t) * half) / KX, (y + Math.sin(t) * half) / KY];
  const n = p.length - 1, left = [], right = [];
  p.forEach((q, i) => {
    const a = dir(p[Math.max(0, i - 1)], p[Math.max(1, i)]), b = dir(p[Math.min(n - 1, i)], p[Math.min(n, i + 1)]);
    const t = Math.atan2(Math.sin(a) + Math.sin(b), Math.cos(a) + Math.cos(b));
    left.push(at(q, t + Math.PI / 2)); right.push(at(q, t - Math.PI / 2));
  });
  const cap = (q, t) => [1, 2, 3, 4, 5, 6, 7].map((k) => at(q, t - (k / 8) * Math.PI));
  const ring = [...left, ...cap(p[n], dir(p[n - 1], p[n]) + Math.PI / 2), ...right.reverse(), ...cap(p[0], dir(p[0], p[1]) - Math.PI / 2)];
  return [...ring, ring[0]];
}
