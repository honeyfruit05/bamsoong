// 사람이 다듬은 고정 문구. 서울 방문 외국인 국적 상위(2026년 1~10월 서울시: 중국 31.5%, 일본 18.2%, 대만 10.7%, 미국 7.3%)
// 여기 없는 언어와 문구만 Workers AI 기계 번역(m2m100)으로 넘긴다.
// 열쇠는 영어 원문이다. 영어 원문을 바꾸면 여기 열쇠도 같이 바꾼다.

export function normLang(code) {
  const c = String(code || 'en').toLowerCase().replace('_', '-');
  if (/^zh-(tw|hk|mo|hant)/.test(c)) return 'zh-TW';
  if (c.startsWith('zh')) return 'zh-CN';
  return c.split('-')[0].slice(0, 8);
}

// 손님 문장이 중국어일 때 번체 글자가 있으면 번체로 답한다
const TRAD = /[們這個來會說點麼裡嗎還對樣種間開聽廳館熱鬧氣適靜歡飯魚雞燒無價錢錯飲]/;
export function zhVariant(text) { return TRAD.test(String(text || '')) ? 'zh-TW' : 'zh-CN'; }

const T = (ja, cn, tw) => ({ ja, 'zh-CN': cn, 'zh-TW': tw });
const ROWS = {
  'What kind of night are you in the mood for?': T('今夜はどんな気分ですか？', '今晚想过一个怎样的夜晚？', '今晚想過一個怎樣的夜晚？'),
  'Tell me in your own words. Any language is fine.': T('思ったままの言葉で教えてください。何語でも大丈夫です。', '用你自己的话告诉我们，任何语言都可以。', '用你自己的話告訴我們，任何語言都可以。'),
  'How many people?': T('何名様ですか？', '一共几位？', '一共幾位？'),
  'Show places': T('お店を見る', '查看店铺', '查看店家'),
  'Here are places that fit tonight': T('今夜にぴったりのお店です', '这些店适合今晚的你', '這些店家適合今晚的你'),
  'Nothing nearby fits that right now. We have noted it so the neighborhood can fix it.': T('いま近くにぴったりのお店がありません。このご要望は記録して、街の改善に役立てます。', '附近暂时没有符合的店。我们已记录下来，帮助这条街变得更好。', '附近暫時沒有符合的店家。我們已經記錄下來，幫助這條街變得更好。'),
  'Get coupon': T('クーポンを受け取る', '领取优惠券', '領取優惠券'),
  'Show this code at the counter': T('お会計のときにこのコードを見せてください', '结账时请出示此代码', '結帳時請出示這組代碼'),
  'Directions': T('道案内', '路线', '路線'),
  'Ask if they can take our group': T('団体で入れるか聞く', '询问能否接待我们一行人', '詢問能否接待我們一行人'),
  'Waiting for the shop to reply': T('お店の返事を待っています', '正在等待店家回复', '正在等待店家回覆'),
  'The shop said yes. Here is your coupon.': T('お店からOKが出ました。クーポンはこちらです。', '店家同意了，这是你的优惠券。', '店家答應了，這是你的優惠券。'),
  'The shop cannot take your group tonight.': T('今夜はこのお店で団体を受け入れられないそうです。', '这家店今晚无法接待你们一行人。', '這家店今晚無法接待你們一行人。'),
  'Getting back to your hotel': T('宿までの帰り道', '回住处的路', '回住處的路'),
  'Leave now': T('今すぐ出発', '现在就出发', '現在就出發'),
  'After the last train': T('終電のあと', '末班车之后', '末班車之後'),
  'Was it lively?': T('にぎやかでしたか？', '气氛热闹吗？', '氣氛熱鬧嗎？'),
  'Was it quiet?': T('静かでしたか？', '安静吗？', '安靜嗎？'),
  'Were most guests locals?': T('お客さんは地元の人が多かったですか？', '客人大多是本地人吗？', '客人大多是本地人嗎？'),
  'Yes': T('はい', '是', '是'),
  'No': T('いいえ', '否', '否'),
  // 귀가 안내
  'You still have time before the last train.': T('終電までまだ時間があります。', '离末班车还有时间。', '離末班車還有時間。'),
  'Leave now to catch the last train.': T('終電に間に合うよう、今すぐ出発してください。', '现在出发才赶得上末班车。', '現在出發才趕得上末班車。'),
  'The last train has gone. Night bus N73 stops near Seongsu Station.': T('終電は終わりました。深夜バスN73が聖水駅の近くに停まります。', '末班地铁已经开走了。深夜巴士N73在圣水站附近停靠。', '末班捷運已經開走了。深夜公車N73在聖水站附近停靠。'),
  'Trains start again at 5:30. A taxi is the fastest way back now.': T('電車は5時30分に動き始めます。今はタクシーがいちばん早く帰れます。', '地铁5:30恢复运行。现在打车回去最快。', '捷運5:30恢復行駛。現在搭計程車回去最快。'),
  // 앱 화면 (2026-12-16 추가)
  'Lively, with locals': T('地元の人でにぎわう店', '热闹、本地人多', '熱鬧、在地人多'),
  'A quiet drink': T('静かに一杯', '安静喝一杯', '安靜喝一杯'),
  'Cheap late bite': T('安く夜食', '便宜夜宵', '便宜宵夜'),
  'BBQ and soju': T('焼肉と焼酎', '烤肉配烧酒', '烤肉配燒酒'),
  'Craft beer': T('クラフトビール', '精酿啤酒', '精釀啤酒'),
  'We heard': T('聞き取った内容', '我们听到的', '我們聽到的'),
  'Checked by our team': T('スタッフが確認済み', '已由团队实地确认', '已由團隊實地確認'),
  'Not checked in person yet': T('まだ現地で確認していません', '尚未实地确认', '尚未實地確認'),
  '{n} min walk': T('徒歩{n}分', '步行{n}分钟', '步行{n}分鐘'),
  'You are here': T('現在地', '你在这里', '你在這裡'),
  'Back': T('戻る', '返回', '返回'),
  'Valid until {t}': T('{t}まで有効', '有效期至{t}', '有效期至{t}'),
  'Last train': T('終電', '末班车', '末班車'),
  'Last train {t}': T('終電 {t}', '末班车 {t}', '末班車 {t}'),
  'Leave by {t}': T('{t}までに出発', '{t}前出发', '{t}前出發'),
  '{n} min left': T('あと{n}分', '还剩{n}分钟', '還剩{n}分鐘'),
  'Night bus': T('深夜バス', '夜间公交', '夜間公車'),
  'Every {n} min until {t}': T('{t}まで{n}分おき', '每{n}分钟一班，至{t}', '每{n}分鐘一班，至{t}'),
  'Stops near you': T('近くの停留所', '附近车站', '附近站牌'),
  'Pubs and grills': T('居酒屋・焼肉', '小酒馆和烤肉', '小酒館和烤肉'),
  'Bars and beer': T('バー・ビール', '酒吧和啤酒', '酒吧和啤酒'),
  'Dining': T('食事', '餐厅', '餐廳'),
  'Cafes': T('カフェ', '咖啡馆', '咖啡廳'),
  'Ask again': T('もう一度聞く', '重新询问', '重新詢問'),
  'Seats for {n}': T('{n}名まで', '最多{n}人', '最多{n}人'),
  'Stamps': T('スタンプ', '印章', '印章'),
  'Seongsu night stamps': T('聖水ナイトスタンプ', '圣水夜间印章', '聖水夜間印章'),
  '{n} of {m}': T('{m}個中{n}個', '{n}/{m}', '{n}/{m}'),
  'Collect {n} stamps to open Seongsu local picks, places the Seongdong district team has checked in person.': T('スタンプを{n}個集めると、城東区の担当者が実際に確かめた「聖水のローカル店」が開きます。', '集满{n}个印章，即可解锁城东区工作人员亲自确认过的“圣水在地好店”。', '集滿{n}個印章，即可解鎖城東區工作人員親自確認過的「聖水在地好店」。'),
  'Local picks are open. These are places the Seongdong district team has checked in person.': T('ローカル店が開きました。城東区の担当者が実際に確かめたお店です。', '在地好店已解锁。这些店都由城东区工作人员亲自确认过。', '在地好店已解鎖。這些店都由城東區工作人員親自確認過。'),
  'See local picks': T('ローカル店を見る', '查看在地好店', '查看在地好店'),
  'Local picks': T('聖水のローカル店', '圣水在地好店', '聖水在地好店'),
  'Local pick': T('ローカル店', '在地好店', '在地好店'),
  'Get a coupon anywhere and show it at the counter. The shop stamps it here.': T('どのお店でもクーポンを受け取り、お会計で見せてください。お店がここにスタンプを押します。', '在任何店领取优惠券，结账时出示，店家就会在这里盖章。', '在任何店家領取優惠券，結帳時出示，店家就會在這裡蓋章。'),
  'Stamped': T('スタンプ獲得', '已盖章', '已蓋章'),
  'How was it?': T('いかがでしたか？', '体验如何？', '體驗如何？'),
  'Thanks. Your rating helps the next traveller.': T('ありがとうございます。次の旅行者の参考になります。', '谢谢！你的评分会帮到下一位旅客。', '謝謝！你的評分會幫到下一位旅客。'),
  'Visited': T('訪問済み', '去过', '去過'),
  'Waiting for the shop to stamp': T('お店のスタンプを待っています', '等待店家盖章', '等待店家蓋章'),
  'Rated by guests who used a coupon': T('クーポンを使ったお客さんの評価', '使用优惠券的客人评分', '使用優惠券的客人評分'),
};

// 응답 라벨 (분위기, 가게 종류, 술, 추천 이유). 짧은 낱말은 기계 번역이 뜻을 틀리기 쉬워서 사람이 쓴다
const LABEL_ROWS = {
  'Where locals go': T('地元の人が行く店', '本地人常去', '在地人常去'),
  'Lively': T('にぎやか', '热闹', '熱鬧'),
  'Quiet and cozy': T('静かで落ち着く', '安静舒适', '安靜舒適'),
  'Good for a date': T('デート向き', '适合约会', '適合約會'),
  'Trendy, photogenic': T('おしゃれで映える', '时髦好拍', '時髦好拍'),
  'Very Korean experience': T('韓国らしさ満点', '地道韩国体验', '道地韓國體驗'),
  'Casual and cheap': T('気軽でお手頃', '随意又实惠', '隨興又實惠'),
  'Special night out': T('特別な夜に', '特别的夜晚', '特別的夜晚'),
  'Easy alone': T('一人でも入りやすい', '一个人也自在', '一個人也自在'),
  'Quick late bite': T('軽く夜食', '简单吃点夜宵', '簡單吃點宵夜'),
  'Listed fair-price shop': T('良心価格の指定店', '政府认证平价店', '政府認證平價店'),
  'District-certified clean kitchen': T('区認定の模範飲食店', '区政府认证模范餐厅', '區政府認證模範餐廳'),
  'Registered tourist restaurant': T('登録観光レストラン', '注册观光餐厅', '登記觀光餐廳'),
  'Mostly local crowd': T('お客さんの多くが地元の人', '顾客多为本地人', '客人多為在地人'),
  'Soft lighting': T('照明が落ち着いている', '灯光柔和', '燈光柔和'),
  'Photogenic': T('写真映え', '适合拍照', '適合拍照'),
  'Budget-friendly': T('お手頃価格', '价格实惠', '價格實惠'),
  'Special-occasion prices': T('特別な日向けの価格帯', '价位偏高，适合特别场合', '價位偏高，適合特別場合'),
  'Bar counter': T('カウンター席', '吧台座位', '吧台座位'),
  'Floor seating': T('座敷席', '地板座位', '地板座位'),
  'Private room': T('個室', '包间', '包廂'),
  'Grill at your table': T('テーブルで焼く', '桌边自己烤', '桌邊自己烤'),
  'Quiet room': T('静かな店内', '店内安静', '店內安靜'),
  'Solo OK': T('一人OK', '欢迎一人', '歡迎一人'),
  'English menu': T('英語メニューあり', '有英文菜单', '有英文菜單'),
  'Prices shown': T('価格表示あり', '明码标价', '明碼標價'),
  'Foreign cards': T('海外カード可', '可刷境外卡', '可刷海外卡'),
  'Drinks': T('お酒あり', '供应酒类', '供應酒類'),
  'Outdoor seats': T('屋外席あり', '户外座位', '戶外座位'),
  'Vegetarian options': T('ベジタリアン対応', '有素食选择', '有素食選擇'),
  'Open late': T('夜遅くまで営業', '营业到深夜', '營業到深夜'),
  'Private hire': T('貸切可', '可包场', '可包場'),
  'Korean BBQ': T('韓国焼肉', '韩式烤肉', '韓式烤肉'),
  'Pocha & Korean pub': T('ポチャ・韓国式居酒屋', '韩式路边摊·小酒馆', '韓式路邊攤·小酒館'),
  'Chicken & beer': T('チメク（チキンとビール）', '炸鸡配啤酒', '炸雞配啤酒'),
  'Bar': T('バー', '酒吧', '酒吧'),
  'Beer, pub, brewery': T('ビール・パブ・ブルワリー', '啤酒·酒馆·精酿', '啤酒·酒館·精釀'),
  'Live music': T('ライブ音楽', '现场音乐', '現場音樂'),
  'Korean meal': T('韓国料理の食事', '韩式餐食', '韓式餐點'),
  'Seafood': T('海鮮', '海鲜', '海鮮'),
  'Japanese': T('和食', '日料', '日式料理'),
  'Chinese': T('中華', '中餐', '中式料理'),
  'Western': T('洋食', '西餐', '西式料理'),
  'Asian & world food': T('アジア・各国料理', '亚洲及各国料理', '亞洲及各國料理'),
  'Street food & snacks': T('屋台料理・軽食', '街头小吃', '街頭小吃'),
  'Cafe & dessert': T('カフェ・デザート', '咖啡·甜点', '咖啡·甜點'),
  'Convenience store': T('コンビニ', '便利店', '便利商店'),
  'Wine': T('ワイン', '葡萄酒', '葡萄酒'),
  'Cocktails': T('カクテル', '鸡尾酒', '調酒'),
  'Whisky': T('ウイスキー', '威士忌', '威士忌'),
  'Beer': T('ビール', '啤酒', '啤酒'),
  'Soju & makgeolli': T('焼酎・マッコリ', '烧酒·米酒', '燒酒·米酒')
};
Object.assign(ROWS, LABEL_ROWS);
export const LABELS = new Set(Object.keys(LABEL_ROWS));

export const FIXED = {};
for (const [src, row] of Object.entries(ROWS)) for (const [lang, text] of Object.entries(row)) (FIXED[lang] ||= {})[src] = text;
export const FIXED_LANGS = Object.keys(FIXED);
