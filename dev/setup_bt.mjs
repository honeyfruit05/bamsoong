// 로컬 확인용: 시연 가게가 약속 서약하고 메뉴를 올린다 (본선에서 팀원이 가게 화면으로 하는 일)
const B = 'http://localhost:8787';
const pin = await (await fetch(B + '/__dev/pin/S99901')).text();
const H = { 'content-type': 'application/json', 'x-shop-pin': pin };
const post = (p, b) => fetch(B + p, { method: 'POST', headers: H, body: JSON.stringify(b) }).then((r) => r.json());
console.log(await post('/api/bshop/S99901/pledge', { card: 'yes', menu_en: 'yes', solo: 'yes', price: 'yes', quiet: 'yes', trash: 'yes', close: 'yes' }));
for (const [ko, en, price, solo] of [['김치전', 'Kimchi pancake', 9000, 1], ['골뱅이무침', 'Spicy sea snail salad', 18000, 0], ['오뎅탕', 'Fish cake soup', 12000, 0], ['막걸리 한 병', 'Makgeolli, one bottle', 5000, 1]]) await post('/api/bshop/S99901/menu', { ko, en, price, solo });
console.log('ok');
