// 분위기: 외국인은 술 종류나 메뉴보다 '어떤 분위기의 가게'로 말한다.
// 분위기는 공공데이터에 없으므로, 현장에서 눈으로 볼 수 있는 특징(관찰 칸)으로 쪼개 저장하고
// 손님이 말한 분위기를 그 칸들의 조합으로 바꿔 판정한다.
//   hard: 판정 조건 (없으면 추천하지 않고, 확인된 아니요면 꺼진 불 사유가 된다)
//   any : 판정 조건, 묶음 중 하나만 맞으면 됨
//   soft: 순위에만 쓴다 (모르는 칸이 많아도 추천이 막히지 않게)
// 관찰 칸은 현장(field), 쿠폰을 쓴 손님 2명 일치(guest), 가게 입력(shop)으로만 채운다.

export const OBS_KEYS = ['lively', 'crowd_local', 'light_dim', 'photo_spot', 'price_low', 'price_high', 'seat_counter', 'seat_floor', 'seat_room', 'table_grill'];

export const VIBES = {
  local:    { en: 'Where locals go',        hard: ['crowd_local'],                                       soft: ['price_low', 'good_price'],
              re: /local|locals|authentic|where (do )?koreans|koreans (go|eat|drink)|korean people go|like a korean|not touristy|non.?touristy|hidden gem|real korean|현지인|로컬|한국인들이 가는|진짜 한국|地元|ローカル|現地の人|本地人|当地人|當地人|在地人|在地/i },
  lively:   { en: 'Lively',                 hard: ['lively'],                                            soft: [],
              re: /lively|busy|buzz|vibrant|energetic|loud|\bfun\b|party|hype|북적|시끌|활기|신나|賑やか|にぎやか|賑わ|ワイワイ|わいわい|盛り上が|热闹|熱鬧|好玩|嗨/i },
  cozy:     { en: 'Quiet and cozy',         hard: ['quiet'],                                             soft: ['light_dim'],
              re: /quiet|calm|cozy|cosy|chill|relax|low.?key|peaceful|조용|차분|아늑|편안|静か|しずか|落ち着|のんびり|安静|安靜|放松|放鬆/i },
  romantic: { en: 'Good for a date',        hard: ['quiet'],                                             soft: ['light_dim', 'price_high', 'seat_room'],
              re: /date|romantic|intimate|anniversary|girlfriend|boyfriend|partner|wife|husband|데이트|로맨틱|연인|デート|ロマンチック|記念日|恋人|彼女|彼氏|约会|約會|浪漫|纪念日|紀念日/i },
  trendy:   { en: 'Trendy, photogenic',     hard: ['photo_spot'],                                        soft: [],
              re: /trendy|hip\b|hipster|instagram|insta|aesthetic|photogenic|stylish|cool spot|힙|감성|인스타|사진 ?찍|おしゃれ|オシャレ|お洒落|映え|インスタ|网红|網紅|打卡|拍照|好拍/i },
  korean:   { en: 'Very Korean experience', any: [['cat_kbbq', 'cat_pocha', 'cat_chimaek']],             soft: ['table_grill', 'outdoor_seat', 'seat_floor'],
              re: /korean experience|korean night|only in korea|very korean|k-?drama|like in the dramas|tent bar|street tent|soju night|한국스러운|한국적인|드라마에 나오는|韓国らしい|韓国っぽい|ドラマみたい|屋台|ポジャンマチャ|韩剧|韓劇|韩国风|韓國風|路边摊|路邊攤|帐篷|帳篷/i },
  casual:   { en: 'Casual and cheap',       hard: ['price_low'],                                         soft: ['price_shown', 'good_price'],
              re: /cheap|budget|affordable|casual|inexpensive|not expensive|가성비|저렴|싼|부담 없|安い|やすい|安く|手頃|リーズナブル|便宜|实惠|實惠|平价|平價/i },
  fancy:    { en: 'Special night out',      hard: ['price_high'],                                        soft: ['light_dim', 'seat_room'],
              re: /fancy|upscale|classy|special night|splurge|treat ourselves|fine dining|celebrat|고급|특별한 날|高級|特別な|お祝い|高档|高檔|庆祝|慶祝/i },
  solo:     { en: 'Easy alone',             hard: ['solo_ok'],                                           soft: ['seat_counter'],
              re: /\balone\b|solo|just me|by myself|혼자|혼술|혼밥|一人|ひとり|おひとり|一个人|一個人|自己去/i },
  snack:    { en: 'Quick late bite',        any: [['cat_snack', 'cat_conv', 'cat_kmeal', 'cat_chimaek']], soft: ['price_low'],
              re: /quick bite|late snack|something quick|grab a bite|midnight snack|hungry|야식|간단히|간식|夜食|軽く|小腹|宵夜|夜宵|吃点东西|吃點東西/i }
};

// 손님 말 → 분위기 목록 (키워드 규칙). LLM 경로는 intent.js가 이 목록 안에서만 고르게 한다.
export function detectVibes(text) {
  return Object.entries(VIBES).filter(([, v]) => v.re.test(text)).map(([k]) => k);
}

// 분위기 → 판정 입력에 더할 것
export function vibeReq(vibes) {
  const need = new Set(), anyOf = [], soft = new Set();
  for (const k of vibes) {
    const v = VIBES[k];
    if (!v) continue;
    (v.hard || []).forEach((x) => need.add(x));
    (v.any || []).forEach((g) => anyOf.push(g));
    (v.soft || []).forEach((x) => soft.add(x));
  }
  // 조용함과 활기는 같이 못 간다: 둘 다 나오면 조건에서 빼고 순위에만 쓴다
  if (need.has('quiet') && need.has('lively')) { need.delete('quiet'); need.delete('lively'); }
  return { need: [...need], anyOf, soft: [...soft] };
}
