// 골목 평가(손님)와 골목 캐릭터. 손님 화면, 3분 체험, 성적표가 같은 모양과 말을 쓴다
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 꼬리표 이름 (열쇠는 server/src/vibes.js 의 VIBES 와 같다)
export const VIBE = {
  ko: { local: '현지인이 가는 곳', lively: '북적북적', cozy: '조용하고 아늑', romantic: '데이트', trendy: '힙한 곳', korean: '한국다운 경험', casual: '가볍고 저렴', fancy: '특별한 날', solo: '혼자', snack: '늦은 야식' },
  en: { local: 'Where locals go', lively: 'Lively', cozy: 'Quiet and cozy', romantic: 'Date', trendy: 'Trendy', korean: 'Very Korean', casual: 'Casual and cheap', fancy: 'Special night', solo: 'Solo', snack: 'Late bite' },
  ja: { local: '地元の人が行く店', lively: 'にぎやか', cozy: '静かで落ち着く', romantic: 'デート', trendy: 'おしゃれ', korean: '韓国らしい体験', casual: '気軽で安い', fancy: '特別な夜', solo: 'ひとり', snack: '夜食' },
  'zh-CN': { local: '本地人常去', lively: '热闹', cozy: '安静舒适', romantic: '约会', trendy: '时髦', korean: '韩国特色体验', casual: '轻松实惠', fancy: '特别的夜晚', solo: '一个人', snack: '夜宵' },
  'zh-TW': { local: '在地人常去', lively: '熱鬧', cozy: '安靜舒適', romantic: '約會', trendy: '時髦', korean: '韓國特色體驗', casual: '輕鬆實惠', fancy: '特別的夜晚', solo: '一個人', snack: '宵夜' }
};
export const RATE = {
  ko: { t: '골목 평가', again: '이 골목에 다시 오고 싶나요?', yes: '예', no: '아니요', vibe: '골목 분위기는 어땠나요? (최대 3개)', shop: '들른 가게는 어땠나요? (건너뛰어도 돼요)', good: '좋았어요', bad: '아쉬웠어요', send: '평가 보내기', sending: '보내는 중',
    done: '골목 평가를 남겼어요. 골목의 캐릭터와 점수에 쓰여요.', err: '평가를 보내지 못했어요. 다시 눌러 주세요.',
    c: '골목 캐릭터', wait: '평가를 모으는 중', more: '손님 평가 {n}건. {m}건이 더 모이면 캐릭터가 나와요.', none: '손님 평가 {n}건. 아직 고른 분위기가 없어요.', of: '손님 평가 {n}건 중 {x}', tag: '{k} {n}건', quiet: '주민 조용해요 {p}% ({n}명 평가)', noq: '주민 평가는 아직 없음', foreign: '외국어 화면으로 평가한 손님 {p}%', demo: '시연 기록', sep: ', ', end: '. ' },
  en: { t: 'Rate this alley', again: 'Would you come back to this alley?', yes: 'Yes', no: 'No', vibe: 'What was the alley like? (up to 3)', shop: 'How were the shops you visited? (optional)', good: 'Good', bad: 'Not great', send: 'Send rating', sending: 'Sending',
    done: 'Your rating is in. It counts toward the alley’s character and score.', err: 'Your rating was not sent. Please try again.',
    c: 'Alley character', wait: 'Collecting ratings', more: 'Guest ratings: {n}. The character appears after {m} more.', none: 'Guest ratings: {n}. No mood has been picked yet.', of: 'Of {n} guest ratings, {x}', tag: '{k}: {n}', quiet: 'Residents saying quiet: {p}% (of {n})', noq: 'No resident votes yet', foreign: 'Guests rating in a language other than Korean: {p}%', demo: 'Demo records', sep: ', ', end: '. ' },
  ja: { t: '路地の評価', again: 'この路地にまた来たいですか？', yes: 'はい', no: 'いいえ', vibe: '路地の雰囲気は？（3つまで）', shop: '立ち寄った店はどうでしたか？（任意）', good: 'よかった', bad: 'いまひとつ', send: '評価を送る', sending: '送信中',
    done: '評価を受け付けました。路地のキャラクターと点数に使われます。', err: '評価を送れませんでした。もう一度押してください。',
    c: '路地のキャラクター', wait: '評価を集めています', more: 'お客さんの評価 {n}件。あと{m}件でキャラクターが決まります。', none: 'お客さんの評価 {n}件。選ばれた雰囲気はまだありません。', of: 'お客さんの評価{n}件のうち{x}', tag: '{k} {n}件', quiet: '住民の「静か」 {p}%（{n}人）', noq: '住民の評価はまだありません', foreign: '韓国語以外の画面で評価したお客さん {p}%', demo: '実演用の記録', sep: '、', end: '。' },
  'zh-CN': { t: '评价小巷', again: '还想再来这条小巷吗？', yes: '想', no: '不想', vibe: '小巷的氛围怎么样？（最多3个）', shop: '去过的店怎么样？（可跳过）', good: '满意', bad: '有点遗憾', send: '提交评价', sending: '正在提交',
    done: '已收到您的评价，将用于小巷的特色和分数。', err: '评价未能提交，请再按一次。',
    c: '小巷特色', wait: '正在收集评价', more: '客人评价{n}条。再有{m}条就会显示特色。', none: '客人评价{n}条。还没有人选择氛围。', of: '{n}条客人评价中，{x}', tag: '{k}{n}条', quiet: '居民认为安静 {p}%（{n}人）', noq: '还没有居民评价', foreign: '使用非韩语界面评价的客人 {p}%', demo: '演示记录', sep: '，', end: '。' },
  'zh-TW': { t: '評價巷弄', again: '還想再來這條巷弄嗎？', yes: '想', no: '不想', vibe: '巷弄的氛圍如何？（最多3個）', shop: '去過的店家如何？（可略過）', good: '滿意', bad: '有點可惜', send: '送出評價', sending: '正在送出',
    done: '已收到您的評價，將用於巷弄的特色和分數。', err: '評價未能送出，請再按一次。',
    c: '巷弄特色', wait: '正在收集評價', more: '客人評價{n}則。再有{m}則就會顯示特色。', none: '客人評價{n}則。還沒有人選擇氛圍。', of: '{n}則客人評價中，{x}', tag: '{k}{n}則', quiet: '居民認為安靜 {p}%（{n}人）', noq: '還沒有居民評價', foreign: '使用非韓語介面評價的客人 {p}%', demo: '示範紀錄', sep: '，', end: '。' }
};
const fill = (t, v) => t.replace(/\{(\w)\}/g, (_, k) => v[k]);

// 누르고 있는 평가. 보내기 전까지 화면에만 있다
export const newRate = () => ({ again: null, vibes: [], shops: {} });
export function rateTap(r, key) {
  const [k, a, b] = key.split(':');
  if (k === 'again') r.again = a === '1';
  if (k === 'v') r.vibes = r.vibes.includes(a) ? r.vibes.filter((x) => x !== a) : [...r.vibes, a].slice(0, 3);
  if (k === 's') { const v = b === '1'; if (r.shops[a] === v) delete r.shops[a]; else r.shops[a] = v; }
}
export function rateHtml(r, shops, lang, busy) {
  const R = RATE[lang], V = VIBE[lang];
  const b = (key, label, on, off) => `<button type="button" data-rt="${esc(key)}" aria-pressed="${on}" ${busy || off ? 'disabled' : ''}>${esc(label)}</button>`;
  return `<section class="rate" aria-label="${esc(R.t)}"><h3>${esc(R.t)}</h3>
    <p>${esc(R.again)}</p><div class="rtb two" role="group" aria-label="${esc(R.again)}">${b('again:1', R.yes, r.again === true)}${b('again:0', R.no, r.again === false)}</div>
    <p>${esc(R.vibe)}</p><div class="rtb" role="group" aria-label="${esc(R.vibe)}">${Object.keys(V).map((k) => b('v:' + k, V[k], r.vibes.includes(k), r.vibes.length >= 3 && !r.vibes.includes(k))).join('')}</div>
    ${shops.length ? `<p>${esc(R.shop)}</p>${shops.map((s) => `<div class="rts"><span>${esc(s.name)}</span><div class="rtb" role="group" aria-label="${esc(s.name)}">${b(`s:${s.id}:1`, R.good, r.shops[s.id] === true)}${b(`s:${s.id}:0`, R.bad, r.shops[s.id] === false)}</div></div>`).join('')}` : ''}
    <button type="button" class="rtgo" data-rt="send" ${busy || r.again == null ? 'disabled' : ''}>${esc(busy ? R.sending : R.send)}</button></section>`;
}
// 골목 캐릭터: 가장 많이 고른 꼬리표 이름 그대로, 근거 숫자와 함께. 기준 수 전에는 만들지 않는다
export function charHtml({ rating: c, quiet, noisy }, lang, demo) {
  if (!c) return '';
  const R = RATE[lang], V = VIBE[lang], votes = quiet + noisy, pc = (x) => Math.round(x * 100), end = R.end.trim();
  const on = c.character.length > 0;
  const facts = on ? fill(R.of, { n: c.n, x: c.character.map((t) => fill(R.tag, { k: V[t.k], n: t.n })).join(R.sep) }) + end : fill(c.need ? R.more : R.none, { n: c.n, m: c.need });
  const more = [votes ? fill(R.quiet, { p: pc(quiet / votes), n: votes }) : R.noq, c.n ? fill(R.foreign, { p: pc(c.foreign) }) : null].filter(Boolean).join(R.end) + end;
  return `<section class="chr num"><h3>${esc(R.c)}${demo ? `<em>${esc(R.demo)}</em>` : ''}</h3>
    <b class="${on ? '' : 'wait'}">${esc(on ? c.character.map((t) => V[t.k]).join(R.sep) : R.wait)}</b>
    <small>${esc(facts)}</small><small>${esc(more)}</small></section>`;
}
