// 로컬 화면 확인용 기록 (배포 DB에는 넣지 않는다): 시연 가게 서약·메뉴, 테이블 QR 몇 번, 가게 확인, 개발장 평가
const B = 'http://localhost:8787';
const pinOf = async (id) => (await fetch(B + '/__dev/pin/' + id)).text();
const post = (p, b, h = {}) => fetch(B + p, { method: 'POST', headers: { 'content-type': 'application/json', ...h }, body: JSON.stringify(b) }).then((r) => r.json());
const ALL = { card: 'yes', menu_en: 'yes', solo: 'yes', price: 'yes', quiet: 'yes', trash: 'yes', close: 'yes' };
const demo = { 'x-shop-pin': await pinOf('S99901') };
await post('/api/bshop/S99901/pledge', ALL, demo);
for (const [ko, en, price, solo] of [['김치전', 'Kimchi pancake', 9000, 1], ['골뱅이무침', 'Spicy sea snail salad', 18000, 0], ['오뎅탕', 'Fish cake soup', 12000, 0], ['막걸리 한 병', 'Makgeolli, one bottle', 5000, 1]]) await post('/api/bshop/S99901/menu', { ko, en, price, solo }, demo);
const G = (i) => i.toString(16).padStart(16, 'b');
const sits = [];
for (const [i, t, lang] of [[1, 7, 'ja'], [2, 23, 'en'], [3, 3, 'ko'], [4, 12, 'zh-TW'], [5, 25, 'en'], [6, 9, 'en']]) sits.push(await post('/api/visit', { alley: 'DEMO', table: t, g: G(i), lang }));
for (const s of sits.slice(0, 4)) await post('/api/confirm', { shop: 'S99901', code: s.code }, demo);
for (const [i, v] of [[20, 'quiet'], [21, 'quiet'], [22, 'noisy'], [23, 'quiet']]) await post('/api/vote', { alley: 'DEMO', v, g: G(i) });
console.log('ok', sits.map((s) => s.code).join(' '));
