// 모든 언어 받기: 언어를 알아내고, 규칙이 모르는 언어면 영어로 번역해서 같은 규칙을 쓴다.
//   - LLM 키가 있으면 LLM이 어떤 언어든 바로 읽는다(번역 없이).
//   - 없으면 Cloudflare Workers AI 번역 모델(@cf/meta/m2m100-1.2b)로 영어로 바꾼다. wrangler.toml의 [ai] binding = "AI"
//   - 둘 다 없으면 키워드 규칙이 아는 4개 언어(en, ko, ja, zh)만 알아듣는다.
// 화면 문구와 응답 라벨도 같은 모델로 손님 언어로 바꾸고 D1에 저장해 둔다(우리 문구라 저장해도 된다).

import { FIXED, normLang } from './fixed_i18n.js';

export const RULE_LANGS = new Set(['en', 'ko', 'ja', 'zh']);
export const TRANSLATE_MODEL = '@cf/meta/m2m100-1.2b';

// 글자 체계로 바로 알 수 있는 언어
const SCRIPTS = [
  ['ko', /[가-힯ᄀ-ᇿ]/], ['ja', /[぀-ヿ]/], ['th', /[฀-๿]/], ['he', /[֐-׿]/],
  ['hi', /[ऀ-ॿ]/], ['bn', /[ঀ-৿]/], ['ta', /[஀-௿]/], ['el', /[Ͱ-Ͽ]/], ['ka', /[Ⴀ-ჿ]/],
  ['hy', /[԰-֏]/], ['km', /[ក-៿]/], ['lo', /[຀-໿]/], ['my', /[က-႟]/], ['si', /[඀-෿]/],
  ['am', /[ሀ-፿]/]
];
// 라틴 글자 언어는 자주 쓰는 짧은 낱말로 가린다
const WORDS = {
  en: 'the and to for with a an i want we looking place where some is are of in on at bar food night',
  es: 'el la los las un una y que con para donde quiero queremos lugar algo de en es por muy bar comida noche barato tranquilo',
  fr: 'le la les un une et que avec pour où je veux nous cherche endroit des du en est pas très bar soir pas cher calme',
  de: 'der die das ein eine und mit für wo ich will wir suche ort nicht ist zu sehr bar abend günstig ruhig etwas',
  pt: 'o a os as um uma e que com para onde quero queremos lugar de em é não muito bar comida noite barato tranquilo algum',
  it: 'il lo la gli le un una e che con per dove voglio vogliamo posto di in è non molto bar cibo sera economico tranquillo',
  nl: 'de het een en met voor waar ik wil wij zoek plek niet is te heel bar eten avond goedkoop rustig',
  id: 'yang dan untuk dengan di tempat mau saya kami cari ingin makan murah tenang ramai malam ini itu ada',
  tr: 've ile için nerede istiyorum bir yer çok ucuz sakin bar yemek gece bu da mi',
  pl: 'i w z na do gdzie chcę szukam miejsce bar jedzenie tanie spokojne wieczór jest nie',
  tl: 'ang ng mga sa na at gusto ko namin lugar saan mura tahimik masaya inuman kain',
  vi: 'tôi muốn một quán chỗ ở và với cho rẻ yên tĩnh đông vui đi ăn uống bia đêm'
};
const WORDSETS = Object.fromEntries(Object.entries(WORDS).map(([k, v]) => [k, new Set(v.split(' '))]));

export function detectLang(text) {
  const t = String(text || '');
  for (const [code, re] of SCRIPTS) if (re.test(t)) return code;
  if (/[一-鿿]/.test(t)) return 'zh';
  if (/[Ѐ-ӿ]/.test(t)) return /[іїєґ]/i.test(t) ? 'uk' : 'ru';
  if (/[؀-ۿ]/.test(t)) return /[پچژگ]/.test(t) ? 'fa' : 'ar';
  if (/[ơưđạảấầẩẫậắằẳẵặẹẻẽếềểễệịỉọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(t)) return 'vi';
  const words = t.toLowerCase().normalize('NFC').split(/[^\p{L}]+/u).filter(Boolean);
  if (!words.length) return 'en';
  let best = 'en', bestScore = 0;
  for (const [code, set] of Object.entries(WORDSETS)) {
    let s = words.filter((w) => set.has(w)).length;
    if (code === 'de' && /[ßäöü]/i.test(t)) s += 2;
    if (code === 'tr' && /[ğşı]/i.test(t)) s += 3;
    if (code === 'pl' && /[łśżźćń]/i.test(t)) s += 3;
    if (code === 'es' && /[ñ¿¡]/i.test(t)) s += 2;
    if (code === 'pt' && /[ãõç]/i.test(t)) s += 2;
    if (code === 'fr' && /[àâçèêëîïôûœ]/i.test(t)) s += 1;
    if (s > bestScore) { best = code; bestScore = s; }
  }
  return bestScore ? best : 'en';
}

// 손님 문장을 영어로. 번역할 수 없으면 null
export async function toEnglish(env, text, lang) {
  if (RULE_LANGS.has(lang) || !env || !env.AI) return null;
  try {
    const r = await env.AI.run(TRANSLATE_MODEL, { text: String(text).slice(0, 500), source_lang: lang, target_lang: 'en' });
    return r && r.translated_text ? r.translated_text : null;
  } catch (e) { return null; }
}

// 우리 문구(라벨, 화면 글)를 손님 언어로. 사람이 다듬은 문구(fixed_i18n.js)를 먼저 쓰고,
// 없는 것만 기계 번역한다. D1에 한 번 번역한 건 다시 쓴다
export async function localize(env, strings, langIn, opt = {}) {
  const lang = normLang(langIn);
  const out = Object.fromEntries(strings.map((s) => [s, s]));
  if (!lang || lang === 'en' || !strings.length) return out;
  const fixed = FIXED[lang] || {};
  for (const s of strings) if (fixed[s]) out[s] = fixed[s];
  const uniq = [...new Set(strings)].filter((s) => !fixed[s]);
  // opt.mt === false: 다듬은 번역이 없으면 영어 그대로 (짧은 라벨용)
  if (!uniq.length || !env || !env.AI || opt.mt === false) return out;
  let cached = [];
  if (env.DB) {
    cached = (await env.DB.prepare(`SELECT src, text FROM i18n WHERE lang=? AND src IN (${uniq.map(() => '?').join(',')})`).bind(lang, ...uniq).all()).results;
  }
  for (const c of cached) out[c.src] = c.text;
  const miss = uniq.filter((s) => !cached.some((c) => c.src === s));
  const target = lang.startsWith('zh') ? 'zh' : lang; // 번역 모델은 중국어를 하나로만 받는다
  for (const s of miss) {
    try {
      const r = await env.AI.run(TRANSLATE_MODEL, { text: s, source_lang: 'en', target_lang: target });
      if (r && r.translated_text) {
        out[s] = r.translated_text;
        if (env.DB) await env.DB.prepare('INSERT OR REPLACE INTO i18n (lang, src, text) VALUES (?,?,?)').bind(lang, s, r.translated_text).run();
      }
    } catch (e) { /* 번역이 안 되면 영어 그대로 */ }
  }
  return out;
}

// 손님 화면 고정 문구 (프론트가 /api/guest/ui?lang= 로 받아 쓴다)
export const UI_STRINGS = [
  'What kind of night are you in the mood for?',
  'Tell me in your own words. Any language is fine.',
  'How many people?',
  'Show places',
  'Here are places that fit tonight',
  'Nothing nearby fits that right now. We have noted it so the neighborhood can fix it.',
  'Get coupon',
  'Show this code at the counter',
  'Directions',
  'Ask if they can take our group',
  'Waiting for the shop to reply',
  'The shop said yes. Here is your coupon.',
  'The shop cannot take your group tonight.',
  'Getting back to your hotel',
  'Leave now',
  'After the last train',
  'Was it lively?',
  'Was it quiet?',
  'Were most guests locals?',
  'Yes',
  'No',
  // 앱 화면 (2026-12-16 추가)
  'Lively, with locals',
  'A quiet drink',
  'Cheap late bite',
  'BBQ and soju',
  'Craft beer',
  'We heard',
  'Checked by our team',
  'Not checked in person yet',
  '{n} min walk',
  'You are here',
  'Back',
  'Valid until {t}',
  'Last train',
  'Last train {t}',
  'Leave by {t}',
  '{n} min left',
  'Night bus',
  'Every {n} min until {t}',
  'Stops near you',
  'Pubs and grills',
  'Bars and beer',
  'Dining',
  'Cafes',
  'Ask again',
  'Seats for {n}',
  'Stamps',
  'Seongsu night stamps',
  '{n} of {m}',
  'Collect {n} stamps to open Seongsu local picks, places the Seongdong district team has checked in person.',
  'Local picks are open. These are places the Seongdong district team has checked in person.',
  'See local picks',
  'Local picks',
  'Local pick',
  'Get a coupon anywhere and show it at the counter. The shop stamps it here.',
  'Stamped',
  'How was it?',
  'Thanks. Your rating helps the next traveller.',
  'Visited',
  'Waiting for the shop to stamp',
  'Rated by guests who used a coupon'
];
