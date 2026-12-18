// 평점, 한 줄 설명, 도장(스탬프), 운영자가 검증한 동네 가게
// 원칙: 평점은 쿠폰을 실제로 쓴 손님 것만 센다. 지도 앱 평점은 가져오지 않는다.
//       한 줄 설명은 출처가 있는 것만: 가게 주인 > 운영자 메모 > 착한가격업소 > 모범음식점 > 인허가 세부 업종
import { romanize } from './romanize.js';
import { normLang } from './fixed_i18n.js';

export const RATING_MIN = 3;      // 별점이 3개 이상 모여야 보여 준다
export const STAMPS_TO_UNLOCK = 3; // 도장 3개를 모으면 동네 가게 목록이 열린다

// 인허가 세부 업종을 손님 말로. 일본어·중국어는 사람이 쓴 번역
const SUB = {
  '백반/한정식': ['Home-style Korean set meals', '韓国の家庭料理定食', '韩式家常套餐', '韓式家常套餐'],
  '일식 회/초밥': ['Sashimi and sushi', '刺身と寿司', '生鱼片和寿司', '生魚片和壽司'],
  '빵/도넛': ['Bakery', 'ベーカリー', '面包店', '麵包店'],
  '요리 주점': ['Korean gastropub, food with drinks', '料理と酒の韓国居酒屋', '韩式小酒馆，下酒菜为主', '韓式小酒館，下酒菜為主'],
  '돼지고기 구이/찜': ['Grilled pork', '豚焼肉', '烤猪肉', '烤豬肉'],
  '김밥/만두/분식': ['Gimbap, dumplings and snacks', 'キンパ、餃子、軽食', '紫菜包饭、饺子和小吃', '飯捲、餃子和小吃'],
  '호프/통닭': ['Beer and fried chicken', 'ビールとフライドチキン', '啤酒和炸鸡', '啤酒和炸雞'],
  '피자': ['Pizza', 'ピザ', '披萨', '披薩'],
  '중국집': ['Korean-Chinese noodles and dishes', '韓国式中華料理', '韩式中华料理', '韓式中華料理'],
  '국/탕/찌개류': ['Korean soups and stews', '韓国のスープと鍋', '韩式汤和炖锅', '韓式湯和燉鍋'],
  '치킨': ['Fried chicken', 'フライドチキン', '炸鸡', '炸雞'],
  '통닭(치킨)': ['Fried chicken', 'フライドチキン', '炸鸡', '炸雞'],
  '외국음식전문점(인도,태국등)': ['Indian, Thai and other world food', 'インド・タイなどの各国料理', '印度、泰国等异国料理', '印度、泰國等異國料理'],
  '국수/칼국수': ['Noodles and knife-cut noodle soup', '麺とカルグクス', '面条和刀削面', '麵條和刀削麵'],
  '베트남식 전문': ['Vietnamese', 'ベトナム料理', '越南菜', '越南菜'],
  '횟집': ['Raw fish and seafood', '刺身と海鮮', '生鱼片和海鲜', '生魚片和海鮮'],
  '식육(숯불구이)': ['Charcoal-grilled meat', '炭火焼肉', '炭火烤肉', '炭火烤肉'],
  '생맥주 전문': ['Draft beer', '生ビール', '生啤酒', '生啤酒'],
  '해산물 구이/찜': ['Grilled and braised seafood', '海鮮の焼き物と蒸し物', '烤海鲜和炖海鲜', '烤海鮮和燉海鮮'],
  '버거': ['Burgers', 'ハンバーガー', '汉堡', '漢堡'],
  '족발/보쌈': ['Braised pork trotters and bossam', '豚足とポッサム', '猪脚和菜包肉', '豬腳和菜包肉'],
  '닭/오리고기 구이/찜': ['Chicken and duck dishes', '鶏と鴨の料理', '鸡肉和鸭肉料理', '雞肉和鴨肉料理'],
  '토스트/샌드위치/샐러드': ['Toast, sandwiches and salads', 'トースト、サンドイッチ、サラダ', '吐司、三明治和沙拉', '吐司、三明治和沙拉'],
  '일식 카레/돈가스/덮밥': ['Japanese curry, katsu and rice bowls', 'カレー、とんかつ、丼', '日式咖喱、炸猪排和盖饭', '日式咖哩、炸豬排和蓋飯'],
  '곱창 전골/구이': ['Grilled tripe and gopchang hot pot', 'ホルモン焼きと鍋', '烤肥肠和肥肠火锅', '烤肥腸和肥腸火鍋'],
  '파스타/스테이크': ['Pasta and steak', 'パスタとステーキ', '意面和牛排', '義大利麵和牛排'],
  '일식 면 요리': ['Japanese noodles', '日本の麺料理', '日式面食', '日式麵食'],
  '냉면/밀면': ['Cold noodles', '冷麺', '冷面', '冷麵'],
  '마라탕/훠궈': ['Malatang and hot pot', '麻辣湯と火鍋', '麻辣烫和火锅', '麻辣燙和火鍋'],
  '소고기 구이/찜': ['Korean beef barbecue', '韓国の牛焼肉', '韩式烤牛肉', '韓式烤牛肉'],
  '정종/대포집/소주방': ['Old-style soju bar', '昔ながらの焼酎酒場', '老式烧酒馆', '老式燒酒館'],
  '감성주점': ['Mood pub with music', '音楽のある雰囲気酒場', '有音乐的氛围酒吧', '有音樂的氛圍酒吧'],
  '전/부침개': ['Korean pancakes', 'チヂミ', '韩式煎饼', '韓式煎餅'],
  '라이브카페': ['Live music cafe', 'ライブカフェ', '现场音乐咖啡馆', '現場音樂咖啡館'],
  '아이스크림/빙수': ['Ice cream and bingsu', 'アイスとかき氷', '冰淇淋和刨冰', '冰淇淋和刨冰'],
  '아이스크림': ['Ice cream', 'アイスクリーム', '冰淇淋', '冰淇淋'],
  '떡카페': ['Rice cake cafe', '餅カフェ', '年糕咖啡馆', '年糕咖啡館'],
  '떡/한과': ['Rice cakes and Korean sweets', '餅と韓菓', '年糕和韩式点心', '年糕和韓式點心']
};
const COL = { en: 0, ja: 1, 'zh-CN': 2, 'zh-TW': 3 };
const T = {
  known: ['Known for {m}', '{m}が名物', '招牌菜是{m}', '招牌菜是{m}'],
  fair: ['{m} ₩{p}', '{m} ₩{p}', '{m} ₩{p}', '{m} ₩{p}'],
  src_owner: ['From the owner', 'お店より', '店主介绍', '店主介紹'],
  src_pick: ['Seongdong district team', '城東区の担当者より', '城东区工作人员', '城東區工作人員'],
  src_fair: ['Seoul fair-price list', 'ソウル市 良心価格店', '首尔市平价店名单', '首爾市平價店名單'],
  src_model: ['Seongdong certified restaurant', '城東区 模範飲食店', '城东区模范餐厅', '城東區模範餐廳'],
  src_licence: ['Business licence type', '営業許可の業種', '营业执照类别', '營業執照類別']
};
const pickCol = (lang) => COL[normLang(lang)] ?? 0;
const tr = (row, lang, v = {}) => row[pickCol(lang)].replace(/\{(\w)\}/g, (_, k) => v[k] ?? '');

// 한국어 문장(가게 주인 소개, 운영자 메모)을 손님 언어로. 번역을 못 하면 원문 그대로
export async function trKo(env, text, lang) {
  const l = normLang(lang);
  if (!text || l === 'ko') return text;
  const key = 'ko:' + text;
  try {
    const hit = env.DB && await env.DB.prepare('SELECT text FROM i18n WHERE lang=? AND src=?').bind(l, key).first();
    if (hit) return hit.text;
    if (!env.AI) return text;
    const r = await env.AI.run('@cf/meta/m2m100-1.2b', { text, source_lang: 'ko', target_lang: l.startsWith('zh') ? 'zh' : l });
    const out = r && r.translated_text ? r.translated_text : text;
    if (env.DB && out !== text) await env.DB.prepare('INSERT OR REPLACE INTO i18n (lang, src, text) VALUES (?,?,?)').bind(l, key, out).run();
    return out;
  } catch { return text; }
}

const inList = (ids) => ids.map(() => '?').join(',');
export async function loadExtras(env, ids) {
  const u = [...new Set(ids)];
  if (!u.length) return { facts: {}, lines: {}, picks: {}, ratings: {} };
  const q = async (sql) => (await env.DB.prepare(sql.replace('$IN', inList(u))).bind(...u).all()).results;
  const [f, l, p, r] = await Promise.all([
    q('SELECT * FROM facts WHERE shop_id IN ($IN)'),
    q('SELECT * FROM shop_lines WHERE hidden=0 AND shop_id IN ($IN)'),
    q('SELECT * FROM picks WHERE shop_id IN ($IN)'),
    q('SELECT shop_id, AVG(stars) avg, COUNT(*) n FROM ratings WHERE shop_id IN ($IN) GROUP BY shop_id')
  ]);
  const by = (rows) => Object.fromEntries(rows.map((x) => [x.shop_id, x]));
  return { facts: by(f), lines: by(l), picks: by(p), ratings: by(r) };
}

export function ratingOf(x, id) {
  const r = x.ratings[id];
  return r && r.n >= RATING_MIN ? { avg: Math.round(r.avg * 10) / 10, n: r.n } : null;
}

// 한 줄 설명과 그 출처
export async function lineOf(env, x, id, lang) {
  const own = x.lines[id], pick = x.picks[id], f = x.facts[id];
  if (own) return { text: await trKo(env, own.text_ko, lang), src: tr(T.src_owner, lang), ko: own.text_ko };
  if (pick && pick.note_ko) return { text: await trKo(env, pick.note_ko, lang), src: tr(T.src_pick, lang), ko: pick.note_ko };
  const dish = (m) => { const r = romanize(m); return normLang(lang) === 'en' && r ? `${m} (${r.toLowerCase()})` : m; };
  if (f && f.menu_ko && f.menu_src === 'fair') return { text: tr(T.fair, lang, { m: dish(f.menu_ko), p: (+f.price).toLocaleString('en-US') }), src: tr(T.src_fair, lang) };
  if (f && f.menu_ko) return { text: tr(T.known, lang, { m: dish(f.menu_ko) }), src: tr(T.src_model, lang) };
  if (f && f.sub && SUB[f.sub]) return { text: SUB[f.sub][pickCol(lang)], src: tr(T.src_licence, lang) };
  return null;
}

// 체인점은 '동네 가게' 후보에서 뺀다 (지점 표시가 이름에 있는 곳)
export const isChain = (name) => { const n = String(name || '').trim(); return /\(\S*점\)|지점|직영/.test(n) || (/[\s]\S*점$/.test(n) && !/[\s](주점|상점)$/.test(n)); };
