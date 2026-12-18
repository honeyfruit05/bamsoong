// 로컬 미리보기용: 채점 문장으로 실제 경로를 돌려 요청을 쌓는다 (가짜 숫자를 넣지 않는다)
const { EVAL, HOLDOUT } = await import('/home/claude/server/src/evalset.js');
const B = 'http://localhost:8787';
const post = (p, b, h = {}) => fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) }).then((r) => r.json());
const extra = ['vegetarian dinner with english menu, alone', 'quiet whisky bar with english menu that takes foreign cards', 'live music and cocktails, english menu', 'private room for 12 people with bbq', 'vegan and wine, quiet', '一人で静かに飲めるバー、英語メニュー', '素食 安静 一个人', '安靜的酒吧 英文菜單 一個人', 'quiet place, outdoor seats, wine', 'craft beer, solo, english menu, prices shown', 'group of 10, soju and bbq, english menu', 'vegetarian korean food, late, solo', 'cocktail bar for 6 with english menu', 'Un bar tranquilo con menú en inglés', 'Quán yên tĩnh có thực đơn tiếng Anh', 'whisky, quiet, solo, prices shown', 'outdoor seats and craft beer for 5', 'english menu bbq for 2', 'quiet wine bar with english menu', 'a place for 8 people with soju', 'vegan food late', 'cocktail bar solo', 'whisky bar that takes foreign cards', 'live music tonight', 'seafood and soju for 6', 'cheap korean food alone'];
const texts = [...EVAL.map((e) => e.text), ...HOLDOUT.map((e) => e.text), ...extra];
let out = [];
for (const [i, t] of texts.entries()) { const r = await post('/api/guest/ask', { text: t, party: [1, 2, 2, 3, 4, 6, 1, 2][i % 8] }); out.push(r); }
let c = 0;
for (const r of out.filter((x) => x.shops?.length).slice(0, 14)) { await post('/api/guest/coupon', { request: r.request, shop: r.shops[0].id }); c++; }
console.log(texts.length, 'requests', c, 'coupons');
