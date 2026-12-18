// 손님이 자기 말로 한 요청을 태그로 바꾼다.
// 1순위: Claude (ANTHROPIC_API_KEY). 2순위: Workers AI LLM (AI_INTENT_MODEL, 무료 한도). 3순위: 다국어 키워드 규칙 (+번역).
// LLM은 태그만 고른다. 가게는 판정 규칙이 확인된 사실로만 고른다.
// 어느 쪽이든 원문은 저장하지 않고 태그만 돌려준다.
import { BASE_KEYS, CATS, DRINKS } from './judge.js';
import { VIBES, detectVibes, vibeReq } from './vibes.js';
import { detectLang, toEnglish, RULE_LANGS } from './lang.js';
export { detectLang };

const RULES = [
  { key: 'english_menu', re: /english|영어|英語|英语|英文/i },
  { key: 'serves_alcohol', re: /wine|whisk|beer|cocktail|soju|makgeolli|drink|\bbar\b|pub|술|와인|맥주|위스키|소주|칵테일|막걸리|酒|ワイン|ビール|啤酒|葡萄酒/i },
  { key: 'vegetarian', re: /vegan|vegetarian|veggie|채식|비건|ベジ|菜食|素食/i },
  { key: 'outdoor_seat', re: /outdoor|outside|terrace|patio|야외|테라스|屋外|テラス|户外|戶外/i },
  { key: 'price_shown', re: /price list|prices shown|see the price|menu with prices|가격 보이|가격표|値段が分かる|明码标价|價格/i },
  { key: 'private_hire', re: /private (room|space|party)|rent (the|a) (place|space|bar)|buy ?out|exclusive|대관|통째|단독|貸切|包场|包場/i }
];

// 카테고리: 같은 요청에 여러 개가 나오면 그중 하나만 맞아도 된다(OR)
const CAT_RULES = [
  ['kbbq', /korean bbq|k-?bbq|barbecue|bbq|samgyeopsal|grill(ed)? meat|고기|삼겹|갈비|焼肉|烤肉/i],
  ['pocha', /korean pub|soju bar|pocha|pojangmacha|izakaya|포차|포장마차|이자카야|술집|居酒屋|大排档/i],
  ['chimaek', /chimaek|fried chicken|\bchicken\b|치맥|치킨|フライドチキン|炸鸡|炸雞/i],
  ['bar', /wine bar|cocktail bar|whisk(e)?y bar|speakeasy|\bbar\b|바(?![가-힣])|와인바|칵테일바|バー|酒吧/i],
  ['beer', /\bpub\b|brew(ery|pub)|craft beer|tap ?room|펍|브루어리|수제맥주|クラフトビール|精酿|精釀/i],
  ['live', /live music|live band|\bjazz\b|\bdj\b|vinyl|라이브|재즈|ライブ|ジャズ|现场|現場音樂/i],
  ['kmeal', /korean food|korean meal|stew|soup|noodle|bibimbap|gukbap|한식|국밥|찌개|국수|韓国料理|韩国菜|韓國菜/i],
  ['seafood', /seafood|raw fish|sashimi|\bhoe\b|해산물|생선회|횟집|海鮮|海鲜/i],
  ['japanese', /japanese|sushi|ramen|udon|katsu|yakitori|일식|스시|초밥|라멘|和食|寿司|ラーメン|日料|日本菜/i],
  ['chinese', /chinese|dim ?sum|mala|hot ?pot|중식|마라|훠궈|中華|中华|中餐|火锅|火鍋/i],
  ['western', /pizza|burger|pasta|steak|brunch|western|피자|버거|파스타|스테이크|ピザ|バーガー|披萨|汉堡|漢堡/i],
  ['world', /thai|vietnam|\bpho\b|indian|curry|mexican|taco|halal|태국|베트남|인도|타코|할랄|タイ料理|ベトナム|泰国|越南|清真/i],
  ['snack', /street food|tteokbokki|kimbap|gimbap|snack|분식|떡볶이|김밥|屋台|小吃|トッポッキ/i],
  ['cafe', /cafe|café|coffee|dessert|bakery|cake|tea\b|카페|커피|디저트|빵|カフェ|コーヒー|咖啡|甜点|甜點/i],
  ['conv', /convenience store|konbini|편의점|コンビニ|便利店|便利商店/i]
];
const KOREAN_ANY = ['kbbq', 'pocha', 'kmeal', 'seafood', 'chimaek', 'snack'];

const DRINK_RULES = [
  ['wine', /wine|와인|ワイン|葡萄酒|红酒|紅酒/i],
  ['cocktail', /cocktail|highball|칵테일|하이볼|カクテル|鸡尾酒|雞尾酒|调酒|調酒/i],
  ['whisky', /whisk(e)?y|bourbon|scotch|위스키|ウイスキー|威士忌/i],
  ['beer', /beer|lager|ipa\b|맥주|ビール|啤酒/i],
  ['soju', /soju|makgeolli|sake|소주|막걸리|전통주|焼酎|マッコリ|烧酒|燒酒|米酒/i]
];

const NUM_WORDS = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30 };
export function parseParty(text) {
  const t = text.toLowerCase();
  if (/\balone\b|solo|just me|by myself|혼자|一人|ひとり|一个人|一個人/.test(t)) return 1;
  const CJK = { 两: 2, 兩: 2, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  const cj = t.match(/([两兩二三四五六七八九十])\s*(个人|個人|人|名|位)/);
  if (cj) return CJK[cj[1]];
  let m = t.match(/(\d{1,3})\s*(people|persons|pax|of us|guests|friends|명|인|人|名|位)/) || t.match(/(?:group|party|table|we are|we're|there are|team) of\s*(\d{1,3})/) || t.match(/(?:we are|we're)\s*(\d{1,3})/);
  if (m) return Math.min(+m[1], 200);
  m = t.match(new RegExp('\\b(' + Object.keys(NUM_WORDS).join('|') + ')\\s*(people|of us|persons|friends|guests)'));
  if (m) return NUM_WORDS[m[1]];
  if (/couple|two of us|date/.test(t)) return 2;
  if (/big group|large group|our team|whole team|crew|after.?party|뒷풀이|뒤풀이|단체|打ち上げ|团体|團體/.test(t)) return 10; // 인원을 안 말한 단체는 10명으로 보고, 화면에서 인원을 다시 묻는다
  return 2;
}


// 결과를 판정 입력 모양으로 만든다. 분위기는 관찰 칸 조건(hard·any)과 순위 신호(soft)로 풀린다.
export function toReq(tags) {
  const v = vibeReq(tags.vibes || []);
  const anyOf = [...v.anyOf];
  if (tags.cats.length) anyOf.push(tags.cats.map((c) => 'cat_' + c));
  if (tags.drinks.length) anyOf.push(tags.drinks.map((d) => 'drink_' + d));
  return { need: [...new Set([...tags.need, ...v.need])], anyOf, party: tags.party, soft: v.soft };
}
const moodOf = (vibes) => (vibes.includes('lively') ? 'lively' : vibes.some((v) => v === 'cozy' || v === 'romantic') ? 'quiet' : 'any');

// 'not a bar', '바 말고', 'バーじゃなく', '不要酒吧' 처럼 부정된 낱말은 건너뛴다
const NEG_BEFORE = /(?:\bnot|\bno|\bdon'?t want|\bwithout|\banything but|\bexcept|\bavoid|不要|不想|不是|别|別)\s*(?:a |an |the |any |to )?$/i;
const NEG_AFTER = /^\s*(?:말고|빼고|은 싫|는 싫|이 아닌|가 아닌|じゃな|ではな|以外|は嫌|はいや|はなし)/;
function hit(re, text) {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  for (const m of text.matchAll(g)) {
    const before = text.slice(Math.max(0, m.index - 20), m.index);
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 6);
    if (!NEG_BEFORE.test(before) && !NEG_AFTER.test(after)) return true;
  }
  return false;
}

export function ruleIntent(text) {
  const need = new Set(['open_after_22', 'foreign_card']); // 외국인 밤 손님 기본 조건
  for (const r of RULES) if (hit(r.re, text)) need.add(r.key);
  const vibes = detectVibes(text);
  const mood = moodOf(vibes);
  let cats = CAT_RULES.filter(([, re]) => hit(re, text)).map(([c]) => c);
  if (cats.includes('kmeal') && /korean food|한식|韓国料理|韩国菜|韓國菜/i.test(text)) cats = [...new Set([...cats, ...KOREAN_ANY])];
  const drinks = DRINK_RULES.filter(([, re]) => hit(re, text)).map(([d]) => d);
  // 와인바·위스키바처럼 술 종류가 바를 정하면, 바 대신 그 술을 내는 아무 가게나 된다 (와인 파는 비스트로도 맞음)
  if (drinks.length && cats.length === 1 && cats[0] === 'bar') cats = [];
  const party = parseParty(text);
  return { need: [...need], cats, drinks, vibes, party, mood, lang: detectLang(text), how: 'rules' };
}

const PROMPT = `You turn a tourist's wish for tonight in Seongsu, Seoul into JSON tags. The wish may be in any language. Reply with JSON only:
{"need":[...],"vibes":[...],"cats":[...],"drinks":[...],"party":N}
Most tourists describe a mood, not a dish. Put the mood in vibes, choosing only from: ${Object.entries(VIBES).map(([k, v]) => k + ' (' + v.en + ')').join(', ')}.
need keys: ${BASE_KEYS.filter((k) => !['quiet', 'solo_ok'].includes(k)).join(', ')}, private_hire. Always include open_after_22 and foreign_card. Add a key only if the wish asks for it or plainly implies it.
cats (any one may match): ${CATS.join(', ')}. kbbq=Korean BBQ, pocha=Korean pub/izakaya, chimaek=fried chicken and beer, bar=wine/cocktail/whisky bar, beer=pub/brewery, live=live music, kmeal=Korean meal, conv=convenience store. Leave empty if the wish does not name a kind of place.
drinks (any one may match): ${DRINKS.join(', ')} (soju includes makgeolli and sake). Leave empty if no drink is named.
party: number of people, 2 if not said, 1 if alone, 10 if a group without a number.
Never invent shops.`;

// LLM 답을 우리 태그로만 걸러 낸다. 목록에 없는 값은 버린다 (AI가 조건을 지어내지 못하게)
export function cleanTags(p, text) {
  const allowed = new Set([...BASE_KEYS, 'private_hire']);
  const arr = (x) => (Array.isArray(x) ? x : []);
  const vibes = [...new Set(arr(p.vibes).filter((v) => v in VIBES))];
  const need = [...new Set(['open_after_22', 'foreign_card', ...arr(p.need).filter((k) => allowed.has(k))])];
  const cats = [...new Set(arr(p.cats).filter((c) => CATS.includes(c)))];
  const drinks = [...new Set(arr(p.drinks).filter((d) => DRINKS.includes(d)))];
  const party = Number.isFinite(+p.party) && +p.party >= 1 ? Math.min(Math.round(+p.party), 200) : parseParty(text);
  return { need, cats, drinks, vibes, party, mood: moodOf(vibes) };
}

export function jsonFrom(raw) {
  if (raw && typeof raw === 'object') return raw;
  const t = String(raw || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1));
}

export async function llmIntent(env, text) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: env.INTENT_MODEL || 'claude-haiku-5-5', max_tokens: 250, system: PROMPT, messages: [{ role: 'user', content: text.slice(0, 500) }] })
  });
  if (!res.ok) throw new Error('llm ' + res.status);
  const j = await res.json();
  const raw = (j.content || []).map((c) => c.text || '').join('');
  return { ...cleanTags(jsonFrom(raw), text), lang: detectLang(text), how: 'llm' };
}

// Cloudflare Workers AI의 LLM (무료 한도 안에서). 모델은 wrangler.toml의 AI_INTENT_MODEL
export async function wfIntent(env, text, model = env.AI_INTENT_MODEL) {
  const user = text.slice(0, 500) + (/qwen3/.test(model) ? ' /no_think' : '');
  const r = await env.AI.run(model, { messages: [{ role: 'system', content: PROMPT }, { role: 'user', content: user }], max_tokens: 800, temperature: 0 });
  const msg = r && r.choices && r.choices[0] && r.choices[0].message;
  const raw = r && (r.response ?? (msg && msg.content) ?? r.output_text);
  if (raw == null || raw === '' || (typeof raw === 'string' && raw.indexOf('{') < 0)) {
    // 빈 답: 원인을 볼 수 있게 응답 모양만 남긴다 (12/16 glm·gemma가 빈 답)
    const shape = { keys: Object.keys(r || {}), msgKeys: msg ? Object.keys(msg) : null, finish: r && r.choices && r.choices[0] && r.choices[0].finish_reason, usage: r && r.usage, head: String(raw ?? (msg && msg.reasoning_content) ?? '').slice(0, 80) };
    throw new Error('empty ' + JSON.stringify(shape).slice(0, 300));
  }
  return { ...cleanTags(jsonFrom(raw), text), lang: detectLang(text), how: 'workers-ai', usage: r && r.usage };
}

// 부정 표현. 키워드 규칙은 '바 말고'에서 '바'를 집어 버리므로 이런 문장은 AI가 읽는다
export const NEG = /\b(not|no|don'?t|doesn'?t|isn'?t|aren'?t|without|avoid|anything but|except|never|nothing)\b|말고|빼고|싫|아닌|없는 곳|안 시끄|じゃな|ではな|以外|嫌|苦手|なしで|うるさくない|不要|不想|别|別|除了|不是|不喜欢|不喜歡/i;
export function needsLLM(text, lang) { return !RULE_LANGS.has(lang) || NEG.test(text); }

export async function intent(env, text) {
  const lang = detectLang(text);
  if (env && env.ANTHROPIC_API_KEY) {
    try { return { ...(await llmIntent(env, text)), lang }; } catch (e) { /* 키 오류나 장애면 아래로 내려간다 */ }
  }
  // AI_ROUTE=all 이면 모든 문장을 AI가, 아니면(기본) 부정문과 규칙이 모르는 언어만 AI가 읽는다
  if (env && env.AI && env.AI_INTENT_MODEL && (env.AI_ROUTE === 'all' || needsLLM(text, lang))) {
    try { const r = await wfIntent(env, text); delete r.usage; return { ...r, lang }; } catch (e) { /* 모델 오류, 한도 초과, JSON 깨짐이면 규칙으로 */ }
  }
  // 규칙이 모르는 언어면 영어로 번역해서 같은 규칙을 쓴다. 번역문도 저장하지 않는다
  const en = await toEnglish(env, text, lang);
  const it = ruleIntent(en ? en + ' \n ' + text : text);
  return { ...it, lang, how: en ? 'rules+translate' : 'rules', translated: !!en };
}
