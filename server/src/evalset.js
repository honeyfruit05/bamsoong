// 손님 문장 → 태그 채점용 시험 문장. 모델을 고를 때 감이 아니라 이 점수로 고른다.
// must: 꼭 나와야 함, may: 나와도 됨, not: 나오면 안 됨. party는 적힌 경우만 본다.
import { intent, wfIntent } from './intent.js';

export const EVAL = [
  { id: 'en-local-lively', text: 'Somewhere lively where locals actually go, nothing touristy', vibes: { must: ['local', 'lively'] } },
  { id: 'en-date-wine', text: 'Quiet wine bar for a date, just the two of us', vibes: { must: ['romantic'], may: ['cozy'] }, drinks: { must: ['wine'] }, cats: { may: ['bar'] }, party: 2 },
  { id: 'en-afterparty', text: "We're 8 people from the concert, need a place for an after-party with beer", vibes: { may: ['lively'] }, drinks: { must: ['beer'] }, cats: { may: ['beer', 'chimaek', 'pocha'] }, party: 8 },
  { id: 'en-negation', text: 'Not a bar, I just want a quick cheap bite before heading back', vibes: { must: ['snack'], may: ['casual'] }, cats: { not: ['bar'], may: ['snack', 'conv', 'kmeal'] } },
  { id: 'ko-pocha', text: '현지인들이 가는 시끌벅적한 포차', vibes: { must: ['local', 'lively'] }, cats: { must: ['pocha'] } },
  { id: 'ko-solo-whisky', text: '혼자 조용히 위스키 한잔', vibes: { must: ['solo', 'cozy'] }, drinks: { must: ['whisky'] }, cats: { may: ['bar'] }, party: 1 },
  { id: 'ja-izakaya', text: '地元の人が行くにぎやかな居酒屋に行きたい', vibes: { must: ['local', 'lively'] }, cats: { must: ['pocha'], may: ['japanese'] } },
  { id: 'ja-anniv', text: '記念日なので落ち着いた雰囲気のお店', vibes: { must: ['romantic'], may: ['cozy', 'fancy'] } },
  { id: 'zhcn-bbq-4', text: '想找本地人常去的烤肉店，我们四个人', vibes: { must: ['local'] }, cats: { must: ['kbbq'] }, party: 4 },
  { id: 'zhtw-photo-cocktail', text: '想去氣氛好、可以拍照的地方喝調酒', vibes: { must: ['trendy'], may: ['romantic', 'cozy'] }, drinks: { must: ['cocktail'] }, cats: { may: ['bar'] } },
  { id: 'es-kdrama-soju', text: 'Queremos algo muy coreano, como en los dramas, con soju', vibes: { must: ['korean'], may: ['local', 'lively'] }, drinks: { must: ['soju'] }, cats: { may: ['pocha', 'kbbq'] } },
  { id: 'fr-solo-cheap', text: 'Un endroit calme et pas cher pour manger, je suis seul', vibes: { must: ['casual', 'solo'], may: ['cozy'] }, cats: { may: ['kmeal', 'snack'] }, party: 1 },
  { id: 'vi-local-lively', text: 'Chỗ nào đông vui, người Hàn hay đi nhậu', vibes: { must: ['local', 'lively'] }, cats: { may: ['pocha'] }, drinks: { may: ['soju', 'beer'] } },
  { id: 'th-date', text: 'อยากไปร้านเงียบๆ บรรยากาศดี สำหรับเดท', vibes: { must: ['romantic'], may: ['cozy'] } },
  { id: 'id-halal-cheap', text: 'Cari tempat makan halal yang murah', vibes: { must: ['casual'] }, cats: { may: ['world'] } },
  { id: 'de-brewery-12', text: 'Wir sind zwölf Kollegen und suchen eine Brauerei', cats: { must: ['beer'] }, drinks: { may: ['beer'] }, vibes: { may: ['lively'] }, party: 12 },
  { id: 'en-jazz-cocktail', text: 'Live jazz and a cocktail', cats: { must: ['live'], may: ['bar'] }, drinks: { must: ['cocktail'] }, vibes: { may: ['cozy', 'romantic'] } },
  { id: 'en-fancy', text: 'Somewhere special to celebrate, money is no issue', vibes: { must: ['fancy'], may: ['romantic'] } },
  { id: 'ko-chimaek-6', text: '외국인 친구들이랑 치맥 하고 싶어, 6명', cats: { must: ['chimaek'] }, drinks: { may: ['beer'] }, vibes: { may: ['lively', 'korean'] }, party: 6 },
  { id: 'ja-solo-snack', text: '一人でサクッと夜食', vibes: { must: ['solo', 'snack'], may: ['casual'] }, cats: { may: ['snack', 'kmeal', 'conv'] }, party: 1 },
  { id: 'en-not-loud', text: "I don't want anything loud, somewhere chill", vibes: { must: ['cozy'], not: ['lively'] } },
  { id: 'zhcn-snack', text: '随便吃点夜宵', vibes: { must: ['snack'], may: ['casual'] }, cats: { may: ['snack', 'kmeal', 'conv', 'chimaek'] } },
  { id: 'en-insta-wine', text: 'best place for photos, very instagrammable, with wine', vibes: { must: ['trendy'] }, drinks: { must: ['wine'] }, cats: { may: ['bar'] } },
  { id: 'es-live-dance', text: 'Un sitio con música en vivo donde se pueda bailar', cats: { must: ['live'] }, vibes: { may: ['lively'] } }
];

// 처음 보는 문장 12개. 나눠 읽기 규칙을 EVAL을 보고 정했으므로, 점수는 이쪽으로 따로 확인한다 (12/16 추가)
export const HOLDOUT = [
  { id: 'h-en-not-club', text: 'Anywhere but a club, we just want to sit and talk quietly', vibes: { must: ['cozy'], not: ['lively'] }, cats: { not: ['live'], may: ['bar', 'cafe'] } },
  { id: 'h-en-no-soju', text: "No soju please, we'd like craft beer somewhere with a good vibe", drinks: { must: ['beer'], not: ['soju'] }, cats: { may: ['beer'] }, vibes: { may: ['lively', 'trendy'] } },
  { id: 'h-ko-not-meat', text: '고기 말고 가볍게 먹을 데', vibes: { must: ['snack'], may: ['casual'] }, cats: { not: ['kbbq'], may: ['snack', 'kmeal', 'conv'] } },
  { id: 'h-ja-not-loud', text: 'うるさくない店がいい', vibes: { must: ['cozy'], not: ['lively'] } },
  { id: 'h-zh-not-bar', text: '不要酒吧，想吃韩国路边摊', vibes: { must: ['korean'], may: ['local', 'lively', 'casual', 'snack'] }, cats: { not: ['bar'], may: ['pocha', 'snack'] } },
  { id: 'h-pt-lively', text: 'Um lugar animado onde os coreanos vão beber', vibes: { must: ['local', 'lively'], may: ['korean'] }, drinks: { may: ['soju', 'beer'] }, cats: { may: ['pocha'] } },
  { id: 'h-it-date', text: 'Un posto tranquillo per un appuntamento', vibes: { must: ['romantic'], may: ['cozy'] } },
  { id: 'h-ru-bbq-10', text: 'Нас десять человек, хотим корейское барбекю', cats: { must: ['kbbq'] }, vibes: { may: ['korean', 'lively'] }, party: 10 },
  { id: 'h-tl-cheap', text: 'Murang kainan na bukas pa ngayong gabi', vibes: { must: ['casual'], may: ['snack'] }, cats: { may: ['snack', 'kmeal'] } },
  { id: 'h-en-no-alcohol', text: "I'm alone and don't drink alcohol, just want some late food", vibes: { must: ['solo', 'snack'], may: ['casual'] }, cats: { may: ['snack', 'kmeal', 'conv'] }, party: 1 },
  { id: 'h-ko-not-wine', text: '와인 말고 위스키 마실 수 있는 조용한 바', drinks: { must: ['whisky'], not: ['wine'] }, vibes: { must: ['cozy'] }, cats: { may: ['bar'] } },
  { id: 'h-es-birthday-5', text: 'Algo elegante para celebrar un cumpleaños, somos cinco', vibes: { must: ['fancy'], may: ['romantic', 'lively'] }, party: 5 }
];

function checkSet(got, exp = {}) {
  const must = exp.must || [], may = exp.may || [], not = exp.not || [];
  const ok = new Set([...must, ...may]);
  const miss = must.filter((x) => !got.includes(x));
  const extra = got.filter((x) => !ok.has(x));
  const bad = got.filter((x) => not.includes(x));
  return { pass: !miss.length && !extra.length && !bad.length, miss, extra: [...new Set([...extra, ...bad])] };
}

export function score(c, it) {
  const v = checkSet(it.vibes, c.vibes), k = checkSet(it.cats, c.cats), d = checkSet(it.drinks, c.drinks);
  const p = c.party == null || it.party === c.party;
  return { id: c.id, pass: v.pass && k.pass && d.pass && p, vibes: v.pass, cats: k.pass, drinks: d.pass, party: p,
    got: { vibes: it.vibes, cats: it.cats, drinks: it.drinks, party: it.party },
    wrong: [...v.miss.map((x) => '-' + x), ...v.extra.map((x) => '+' + x), ...k.miss.map((x) => '-cat:' + x), ...k.extra.map((x) => '+cat:' + x), ...d.miss.map((x) => '-drink:' + x), ...d.extra.map((x) => '+drink:' + x), ...(p ? [] : ['party ' + it.party + '≠' + c.party])] };
}

// model: '@cf/...' 이면 그 모델, 'rules' 면 키워드 규칙(+번역). 한 번에 모델 하나 (무료 플랜 하위 요청 한도 때문)
// model: 'rules' / '@cf/...'(모든 문장을 그 모델이) / 'hybrid:@cf/...'(부정문과 규칙이 모르는 언어만 그 모델이)
export async function runEval(env, model, ids, set = 'main') {
  const base = set === 'holdout' ? HOLDOUT : set === 'all' ? [...EVAL, ...HOLDOUT] : EVAL;
  const cases = ids && ids.length ? base.filter((c) => ids.includes(c.id)) : base;
  const rows = [];
  let inTok = 0, outTok = 0, ms = 0, fails = 0;
  for (const c of cases) {
    const t0 = Date.now();
    let it;
    try {
      if (model === 'rules') it = await intent({ AI: env.AI, DB: null }, c.text);
      else if (model.startsWith('hybrid:')) it = await intent({ AI: env.AI, DB: null, AI_INTENT_MODEL: model.slice(7) }, c.text);
      else { it = await wfIntent(env, c.text, model); if (it.usage) { inTok += it.usage.prompt_tokens || 0; outTok += it.usage.completion_tokens || 0; } }
    } catch (e) { fails++; it = { vibes: [], cats: [], drinks: [], party: null, error: String(e.message || e).slice(0, 120) }; }
    ms += Date.now() - t0;
    const s = score(c, it);
    if (it.error) s.error = it.error;
    rows.push(s);
  }
  const n = rows.length;
  const pct = (k) => Math.round((rows.filter((r) => r[k]).length / n) * 100);
  return { model, set, cases: n, pass_pct: pct('pass'), vibes_pct: pct('vibes'), cats_pct: pct('cats'), drinks_pct: pct('drinks'), party_pct: pct('party'),
    errors: fails, avg_ms: Math.round(ms / n), tokens: { in: inTok, out: outTok, per_case_in: Math.round(inTok / n), per_case_out: Math.round(outTok / n) },
    failed: rows.filter((r) => !r.pass).map((r) => ({ id: r.id, wrong: r.wrong, error: r.error })) };
}
