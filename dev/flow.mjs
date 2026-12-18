// 로컬 확인용 실제 흐름: 다른 테스트 기기 2대가 쿠폰을 쓰고 별점을 남긴다, 운영자가 동네 가게 2곳 지정
const B = 'http://localhost:8787';
const post = (p, b, h = {}) => fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) }).then((r) => r.json());
const get = (p, h = {}) => fetch(B + p, { headers: h }).then((r) => r.json());
const visit = async (g, text, idx, stars) => {
  const r = await post('/api/guest/ask', { text, party: 2 });
  const s = r.shops[idx];
  const c = await post('/api/guest/coupon', { request: r.request, shop: s.id, g });
  await fetch(B + '/__dev/redeem/' + c.coupon);
  if (stars) await post('/api/guest/rate', { coupon: c.coupon, stars });
  return s.name;
};
for (const [g, st] of [['aaaaaaaaaaaaaaaa', [4, 5, 4]], ['bbbbbbbbbbbbbbbb', [5, 4, 5]], ['cccccccccccccccc', [4, 4, 5]]]) {
  await visit(g, 'korean bbq and soju', 0, st[0]);
  await visit(g, 'korean bbq and soju', 1, st[1]);
  await visit(g, 'a lively place where locals go', 0, st[2]);
}
const ops = { 'x-ops-token': 'dev' };
const c = await get('/api/ops/picks', ops);
const model = c.candidates.filter((x) => x.official.includes('model_restaurant') && x.visits === 0).slice(0, 2);
for (const m of model) await post('/api/ops/pick', { shop: m.id }, ops);
console.log('picked', model.map((m) => m.name));
