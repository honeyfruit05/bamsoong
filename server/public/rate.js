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

// ---------- 세 축 평가와 골목 유형 (시안 4·5번) ----------
// 축 열쇠는 server/src/bamtable.js 의 AXES 와 같다. 앞쪽(시끌·단체·로컬)이 50% 이상이면 앞쪽 글자
export const AXK = { s: ['loud', 'quiet'], c: ['group', 'solo'], g: ['local', 'tourist'] };
// 유형마다 정해 둔 색 (빨강·남색은 쓰지 않는다)
export const TCOL = { 'loud-group-local': '#FFB347', 'loud-group-tourist': '#FFA77A', 'loud-solo-local': '#D9C3A0', 'loud-solo-tourist': '#F0B4C4', 'quiet-group-local': '#C8E07A', 'quiet-group-tourist': '#8FD9A8', 'quiet-solo-local': '#FFE0B0', 'quiet-solo-tourist': '#6FD0C0' };
const TK = Object.keys(TCOL);
// 유형 이름: 영훈 시안(달빛야장 최종 시안) 이름 (12/19 은수 결정). 순서는 TCOL 과 같다
const T8 = {
  ko: ['동네잔치', '축제마당', '단골 포차', '여행자 펍', '골목 마루', '야경 테라스', '혼술 아지트', '산책 쉼터'],
  en: ['Neighbourhood party', 'Festival yard', 'Regulars’ tent bar', 'Travellers’ pub', 'Alley porch', 'Night-view terrace', 'Solo drinker’s den', 'Stroll rest stop'],
  ja: ['町内の宴', 'お祭り広場', '常連の屋台', '旅人のパブ', '路地の縁側', '夜景テラス', 'ひとり飲みの隠れ家', '散歩の休憩所'],
  'zh-CN': ['街坊宴', '节日广场', '熟客大排档', '旅人酒馆', '小巷檐廊', '夜景露台', '独酌小窝', '散步歇脚处'],
  'zh-TW': ['街坊宴', '節慶廣場', '熟客大排檔', '旅人酒館', '巷弄簷廊', '夜景露台', '獨酌小窩', '散步歇腳處'],
};
// 유형 약자: 시끌 L / 조용 Q, 단체 G / 혼자 S, 로컬 R / 관광 T (영훈 시안). 다섯 언어 같은 글자
const CODE = { loud: 'L', quiet: 'Q', group: 'G', solo: 'S', local: 'R', tourist: 'T' };
export const AXT = {
  ko: { s: '소리', c: '어울림', g: '손님', loud: '시끌벅적', quiet: '조용', group: '여럿이 함께', solo: '혼자도 편함', local: '동네 사람', tourist: '여행 온 사람',
    sh: { loud: '시', quiet: '조', group: '단', solo: '혼', local: '로', tourist: '관' }, bar: { loud: '시끌', quiet: '조용', group: '단체', solo: '혼자', local: '로컬', tourist: '관광' },
    q: '{a}, 어땠어요?', sub: '하나씩 고르면 끝. 글은 안 써도 돼요.', mine: '내 평가: {t}', same: '이 골목 {n}명 중 {p}%와 같아요', of: '{a}의 캐릭터', suf: '',
    by: '손님 평가 {n}개로 정해짐', rule: '한쪽이 50% 이상이면 그 글자. 평가가 쌓이면 바뀔 수 있어요.', grid: '야장 성향 유형 8종', wait: '세 축 평가 {n}개. {m}개가 더 모이면 유형이 나와요.', foot: '평가는 이 골목 캐릭터와 다음 주 배정(손님 40점)에 들어가요' },
  en: { s: 'Sound', c: 'Company', g: 'Crowd', loud: 'Lively', quiet: 'Quiet', group: 'Better in a group', solo: 'Fine alone', local: 'Locals', tourist: 'Travellers',
    sh: { loud: 'Lively', quiet: 'Quiet', group: 'Group', solo: 'Solo', local: 'Local', tourist: 'Visitor' }, bar: { loud: 'Lively', quiet: 'Quiet', group: 'Group', solo: 'Solo', local: 'Local', tourist: 'Visitor' },
    q: 'How was {a}?', sub: 'Just pick one in each row. No writing needed.', mine: 'Your rating: {t}', same: 'Same as {p}% of {n} guests here', of: 'Character of {a}', suf: '',
    by: 'from {n} guest ratings', rule: 'A side gets its word at 50% or more. It can change as ratings come in.', grid: '8 alley types', wait: '{n} ratings so far. The type appears after {m} more.', foot: 'Ratings shape this alley’s character and next week’s tables (guest share, 40 points)' },
  ja: { s: '音', c: '過ごし方', g: '客層', loud: 'にぎやか', quiet: '静か', group: 'みんなで', solo: 'ひとりでも楽', local: '地元の人', tourist: '旅行の人',
    sh: { loud: 'にぎ', quiet: '静', group: '団', solo: '独', local: '地元', tourist: '旅' }, bar: { loud: 'にぎやか', quiet: '静か', group: 'みんな', solo: 'ひとり', local: '地元', tourist: '旅行' },
    q: '{a}はどうでしたか？', sub: '1つずつ選ぶだけ。文章は要りません。', mine: 'あなたの評価：{t}', same: 'この路地の{n}人のうち{p}%と同じです', of: '{a}のキャラクター', suf: '',
    by: 'お客さんの評価{n}件で決定', rule: '片方が50%以上ならその文字。評価が増えると変わることがあります。', grid: '8つの路地タイプ', wait: '評価{n}件。あと{m}件でタイプが決まります。', foot: '評価はこの路地のキャラクターと来週の配置（客40点）に使われます' },
  'zh-CN': { s: '声音', c: '结伴', g: '客人', loud: '热闹', quiet: '安静', group: '多人一起', solo: '一个人也自在', local: '本地人', tourist: '游客',
    sh: { loud: '闹', quiet: '静', group: '伴', solo: '独', local: '本地', tourist: '游' }, bar: { loud: '热闹', quiet: '安静', group: '结伴', solo: '独自', local: '本地', tourist: '游客' },
    q: '{a}怎么样？', sub: '每行选一个就好，不用写字。', mine: '我的评价：{t}', same: '与这里{n}位客人中的{p}%相同', of: '{a}的特色', suf: '',
    by: '由{n}条客人评价决定', rule: '一方达到50%即取该字。评价增加后可能改变。', grid: '8种小巷类型', wait: '已有{n}条评价。再有{m}条就会出现类型。', foot: '评价会用于这条小巷的特色和下周的餐桌分配（客人40分）' },
  'zh-TW': { s: '聲音', c: '結伴', g: '客人', loud: '熱鬧', quiet: '安靜', group: '多人一起', solo: '一個人也自在', local: '在地人', tourist: '遊客',
    sh: { loud: '鬧', quiet: '靜', group: '伴', solo: '獨', local: '在地', tourist: '遊' }, bar: { loud: '熱鬧', quiet: '安靜', group: '結伴', solo: '獨自', local: '在地', tourist: '遊客' },
    q: '{a}如何？', sub: '每行選一個就好，不用寫字。', mine: '我的評價：{t}', same: '與這裡{n}位客人中的{p}%相同', of: '{a}的特色', suf: '',
    by: '由{n}則客人評價決定', rule: '一方達到50%即取該字。評價增加後可能改變。', grid: '8種巷弄類型', wait: '已有{n}則評價。再有{m}則就會出現類型。', foot: '評價會用於這條巷弄的特色和下週的餐桌分配（客人40分）' },
};
const AX = (lang) => AXT[lang] || AXT.en;
// 유형 색 칸 위에 캐릭터 그림 (/char/{유형}.svg). 그림이 없으면 색 칸만 남는다. 이름은 옆 글자가 말하므로 alt는 비운다
const sw = (k, cls = 'tysw') => `<span class="${cls}" style="--t:${TCOL[k]}" aria-hidden="true"><img src="/char/${k}.svg" alt="" onerror="this.remove()"></span>`;
export const typeName = (k, lang) => { const i = TK.indexOf(k); return i < 0 ? '' : (T8[lang] || T8.en)[i] + AX(lang).suf; };
export const typeLetters = (k) => k.split('-').map((x) => CODE[x]).join('');
export const axesKey = (a) => (a && Object.keys(AXK).every((k) => a[k]) ? `${a.s}-${a.c}-${a.g}` : null);
// 손님이 고른 세 축 → '시·단·로 포장마차형'
export const typeLabel = (k, lang) => `${typeLetters(k, lang)} ${typeName(k, lang)}`;
// 골목 유형 (평가 화면 아래, 테이블 화면). c = loop.rating 또는 /api/now 의 char
export function typeHtml(c, lang, alleyName, demo) {
  if (!c || !c.an) return '';
  const A = AX(lang);
  const bars = `<div class="tybars">${Object.keys(AXK).map((k) => `<span class="tyl">${esc(A.bar[AXK[k][0]])}</span><span class="tyb" aria-hidden="true"><i style="width:${Math.round((c.axes?.[k] ?? 0) * 100)}%"></i></span><span class="tyr">${esc(A.bar[AXK[k][1]])}</span>`).join('')}</div>`;
  const grid = `<details class="tygrid"><summary>${esc(A.grid)}</summary><ul>${TK.map((k) => `<li style="--t:${TCOL[k]}"${k === c.type ? ' class="on"' : ''}><img src="/char/${k}.svg" alt="" onerror="this.remove()"><b>${esc(typeName(k, lang))}</b><small>${esc(typeLetters(k, lang))}</small></li>`).join('')}</ul></details>`;
  if (!c.type) return `<section class="ty num"><h3>${esc(fill(A.of, { a: alleyName }))}${demo ? `<em>${esc(RATE[lang].demo)}</em>` : ''}</h3><p class="tywait">${esc(fill(A.wait, { n: c.an, m: Math.max(1, 3 - c.an) }))}</p>${bars}${grid}</section>`;
  return `<section class="ty num"><div class="tyhead">${sw(c.type)}<div><h3>${esc(fill(A.of, { a: alleyName }))}${demo ? `<em>${esc(RATE[lang].demo)}</em>` : ''}</h3>
    <b>${esc(typeName(c.type, lang))}</b><small>${esc(typeLetters(c.type, lang))} · ${esc(fill(A.by, { n: c.an }))}</small></div></div>
    ${bars}<p class="tyrule">${esc(A.rule)}</p>${grid}</section>`;
}

// 누르고 있는 평가. 보내기 전까지 화면에만 있다
export const newRate = () => ({ again: null, vibes: [], shops: {}, axes: {} });
export function rateTap(r, key) {
  const [k, a, b] = key.split(':');
  if (k === 'again') r.again = a === '1';
  if (k === 'ax' && AXK[a]?.includes(b)) r.axes = { ...r.axes, [a]: b };
  if (k === 'v') r.vibes = r.vibes.includes(a) ? r.vibes.filter((x) => x !== a) : [...r.vibes, a].slice(0, 3);
  if (k === 's') { const v = b === '1'; if (r.shops[a] === v) delete r.shops[a]; else r.shops[a] = v; }
}
export function rateHtml(r, shops, lang, busy, alleyName = '') {
  const R = RATE[lang], A = AX(lang);
  const b = (key, label, on, off) => `<button type="button" data-rt="${esc(key)}" aria-pressed="${on}" ${busy || off ? 'disabled' : ''}>${esc(label)}</button>`;
  const k = axesKey(r.axes), ready = r.again != null && k;
  return `<section class="rate" aria-label="${esc(R.t)}"><h3 class="rtq">${esc(fill(A.q, { a: alleyName }))}</h3><small class="rtsub">${esc(A.sub)}</small>
    ${Object.keys(AXK).map((x) => `<p>${esc(A[x])}</p><div class="rtb two ax" role="group" aria-label="${esc(A[x])}">${AXK[x].map((v) => b(`ax:${x}:${v}`, A[v], r.axes[x] === v)).join('')}</div>`).join('')}
    <p>${esc(R.again)}</p><div class="rtb two" role="group" aria-label="${esc(R.again)}">${b('again:1', R.yes, r.again === true)}${b('again:0', R.no, r.again === false)}</div>
    ${shops.length ? `<p>${esc(R.shop)}</p>${shops.map((s) => `<div class="rts"><span>${esc(s.name)}</span><div class="rtb" role="group" aria-label="${esc(s.name)}">${b(`s:${s.id}:1`, R.good, r.shops[s.id] === true)}${b(`s:${s.id}:0`, R.bad, r.shops[s.id] === false)}</div></div>`).join('')}` : ''}
    ${k ? `<div class="mine">${sw(k)}<b>${esc(fill(A.mine, { t: typeLabel(k, lang) }))}</b></div>` : ''}
    <small class="rtfoot">${esc(A.foot)}</small>
    <button type="button" class="rtgo" data-rt="send" ${busy || !ready ? 'disabled' : ''}>${esc(busy ? R.sending : R.send)}</button></section>`;
}
// 보낸 뒤: 내 유형과 같은 손님 비율
export function minedHtml(k, same, lang) {
  if (!k) return '';
  const A = AX(lang);
  return `<div class="mine num">${sw(k)}<div><b>${esc(fill(A.mine, { t: typeLabel(k, lang) }))}</b>${same?.n ? `<small>${esc(fill(A.same, { n: same.n, p: same.p }))}</small>` : ''}</div></div>`;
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
