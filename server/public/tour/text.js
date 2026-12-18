// 3분 체험 문구. 사람이 쓴 5개 언어 (열쇠는 다섯 언어가 같아야 한다)
export const LANGS = [['en', 'English'], ['ko', '한국어'], ['ja', '日本語'], ['zh-CN', '简体中文'], ['zh-TW', '繁體中文']];
export const I18N = {
  ko: {
    doc: '3분 체험 | 밤테이블', kick: '3분 체험', quit: '지도로 나가기', lang: '언어', mode: '체험 중. 예시 가게이고 시연 기록이에요.',
    who: ['손님', '가게', '평가', '주민', '성적표'], pos: '5걸음 중 {n}번째', place: '상상플래닛 야장',
    h1: '손님이 되어 테이블에 앉아요', p1: '골목 테이블마다 QR이 붙어 있어요. 찍으면 가게에 보여 줄 번호를 받아요.', b1: '{n}번 테이블 QR 찍기', d1: '{n}번 테이블에 앉았어요. 이 번호를 가게에 보여 주면 돼요.', n1: '다음: 가게에서 번호 확인',
    h2: '가게가 되어 번호를 확인해요', p2: '손님이 보여 준 번호를 넣으면, 테이블 손님이 실제로 가게를 이용한 기록이 남아요.', code: '손님 번호', b2: '확인', d2: '{n}번 테이블 손님을 확인했어요. 손님 화면에는 도장이 찍혀요.', today: '최근 18시간 동안 확인한 손님 {n}명', n2: '다음: 손님의 골목 평가',
    h3: '다시 손님이 되어 골목을 평가해요', p3: '가게 확인을 받은 손님만 평가할 수 있어요. 가게가 아니라 골목을 평가하고, 글은 쓰지 않아요.', n3: '다음: 주민 소음 신고',
    h4: '주민이 되어 소음을 신고해요', p4: '이 골목 옆에 사는 주민이라고 생각해 보세요. 시끄러우면 누르고, 괜찮으면 누르지 않아도 돼요. 하루 한 번만 세요.', quiet: '조용해요', noisy: '시끄러워요', d4: '신고가 골목 점수에 들어갔어요.', undo: '다시 고르기', n4: '다음: 성적표 보기',
    h5: '방금 남긴 기록으로 다음 주 테이블이 정해져요', up: '골목 점수가 {n}점 올랐어요.', down: '골목 점수가 {n}점 내려갔어요.', same: '골목 점수는 그대로예요. 한 사람의 기록으로는 움직이지 않을 때도 있어요.',
    was: '체험 전', now: '지금', r_sit: '테이블 QR', r_visit: '가게 확인', r_rate: '골목 평가', r_quiet: '조용해요', r_noisy: '시끄러워요', r_score: '골목 점수', r_tables: '다음 주 테이블', r_close: '다음 주 마감', pts: '{n}점', cnt: '{n}건', tb: '{n}개',
    rule: '손님 {g}점, 이웃 {b}점, 약속 {p}점을 더해요. {a}점 이상이면 다음 주 테이블 {t}개와 마감 {m}분이 늘고, {k}점 미만이면 그만큼 줄어요.', base: '지금 테이블은 {n}개, 마감은 {c}예요. 배정은 주간 마감 때 바뀌어요.', need: '테이블 QR이 {n}건 더 쌓여야 배정이 정해져요. 지금 숫자는 추세예요.', others: '대회장 참가자들이 함께 만드는 시연 기록이라, 그사이 다른 사람이 남긴 기록도 들어 있어요.',
    sum: '손님이 앉고, 가게가 확인하고, 손님이 골목을 평가하고 주민이 소음을 신고하면, 그 점수가 다음 주 테이블 수와 마감 시각을 정해요.', ops: '담당자 성적표 열기', opsn: '성동구와 서울시 담당자가 보는 화면이에요. 한국어로만 나와요.', map: '손님 지도 보기', again: '처음부터 다시 보기', same3: '같은 기기는 3시간 동안 같은 자리로 세요. 손님 평가는 앉은 자리마다 한 번, 주민 신고는 하루 한 번만 세요.',
    err: '연결이 잘 안 돼요. 다시 눌러 주세요.', expired: '번호가 만료됐어요. 테이블에 다시 앉아 주세요.', wrong: '이 번호의 손님이 없어요. 받은 번호 {c}을 넣어 주세요.', busy: '처리 중', wait: '불러오는 중이에요.', retry: '다시 불러오기'
  },
  en: {
    doc: '3-minute tour | Bam Table', kick: '3-minute tour', quit: 'Back to the map', lang: 'Language', mode: 'This is a tour. The shop is an example and the records are for demonstration.',
    who: ['Guest', 'Shop', 'Rating', 'Resident', 'Score'], pos: 'Step {n} of 5', place: 'Sangsang Planet night tables',
    h1: 'Be a guest and take a table', p1: 'Every alley table has a QR code. Scan it and you get a number to show the shop.', b1: 'Scan the QR at table {n}', d1: 'You are at table {n}. Show this number to the shop.', n1: 'Next: the shop checks it',
    h2: 'Be the shop and check the number', p2: 'Entering the guest’s number records that someone from a table really used the shop.', code: 'Guest number', b2: 'Check', d2: 'Guest from table {n} checked. A stamp appears on the guest’s screen.', today: 'Guests checked in the last 18 hours: {n}', n2: 'Next: the guest rates the alley',
    h3: 'Be the guest again and rate the alley', p3: 'Only guests checked by a shop can rate. You rate the alley, not a shop, and there is nothing to write.', n3: 'Next: a resident reports noise',
    h4: 'Be a resident and report noise', p4: 'Imagine you live next to this alley. Press it if it is too loud. If it is fine, you do not have to press anything. It counts once a day.', quiet: 'Quiet', noisy: 'Noisy', d4: 'Your report now counts in the alley score.', undo: 'Choose again', n4: 'Next: see the scorecard',
    h5: 'Your records set next week’s tables', up: 'The alley score went up by {n}.', down: 'The alley score went down by {n}.', same: 'The alley score stayed the same. One person’s records do not always move it.',
    was: 'Before', now: 'Now', r_sit: 'Table QR scans', r_visit: 'Shop checks', r_rate: 'Alley ratings', r_quiet: 'Quiet votes', r_noisy: 'Noisy votes', r_score: 'Alley score', r_tables: 'Tables next week', r_close: 'Closing next week', pts: '{n}', cnt: '{n}', tb: '{n}',
    rule: 'Guests {g}, neighbours {b} and promises {p} points are added up. At {a} or more, next week gets {t} more tables and {m} more minutes. Below {k}, it loses the same.', base: 'Right now there are {n} tables, closing at {c}. The change applies at the weekly close.', need: 'Table scans still needed before this is decided: {n}. The numbers show the current trend.', others: 'People at the venue make these demo records together, so anything others did in the meantime is included.',
    sum: 'Guests sit, shops check, guests rate the alley and residents report noise, and that score sets next week’s tables and closing time.', ops: 'Open the officials’ scorecard', opsn: 'This is the screen for district and city staff. It is in Korean only.', map: 'See the guest map', again: 'Go through it again', same3: 'One device counts as one seat for 3 hours. Guests rate once per seat, and residents report once a day.',
    err: 'The connection failed. Please try again.', expired: 'That number has expired. Please take a table again.', wrong: 'No guest has that number. Please enter yours, {c}.', busy: 'Working on it', wait: 'Loading.', retry: 'Load again'
  },
  ja: {
    doc: '3分体験 | Bam Table', kick: '3分体験', quit: '地図に戻る', lang: '言語', mode: '体験中です。店は見本、記録は実演用です。',
    who: ['お客さん', 'お店', '評価', '住民', '成績表'], pos: '5つのうち{n}番目', place: 'サンサンプラネット夜テーブル',
    h1: 'お客さんになって席に着きます', p1: '路地のテーブルにはQRがあります。読み取ると、お店に見せる番号がもらえます。', b1: '{n}番テーブルのQRを読む', d1: '{n}番テーブルに着きました。この番号をお店に見せます。', n1: '次へ：お店が番号を確認',
    h2: 'お店になって番号を確認します', p2: 'お客さんの番号を入れると、テーブルの客が実際に店を利用した記録が残ります。', code: 'お客さんの番号', b2: '確認', d2: '{n}番テーブルのお客さんを確認しました。お客さんの画面にスタンプが付きます。', today: '直近18時間に確認したお客さん {n}人', n2: '次へ：お客さんが路地を評価',
    h3: 'もう一度お客さんになって路地を評価します', p3: '評価できるのは、お店の確認を受けたお客さんだけです。店ではなく路地を評価し、文章は書きません。', n3: '次へ：住民の騒音報告',
    h4: '住民になって騒音を報告します', p4: 'この路地のそばに住んでいるつもりで考えてください。うるさければ押し、気にならなければ押さなくてかまいません。1日1回だけ数えます。', quiet: '静か', noisy: 'うるさい', d4: '報告が路地の点数に入りました。', undo: '選び直す', n4: '次へ：成績表を見る',
    h5: '今の行動が来週を変えます', up: '路地の点数が{n}点上がりました。', down: '路地の点数が{n}点下がりました。', same: '路地の点数はそのままです。一人の記録では動かないこともあります。',
    was: '体験前', now: '今', r_sit: 'テーブルQR', r_visit: 'お店の確認', r_rate: '路地の評価', r_quiet: '静か', r_noisy: 'うるさい', r_score: '路地の点数', r_tables: '来週のテーブル', r_close: '来週の閉店', pts: '{n}点', cnt: '{n}件', tb: '{n}卓',
    rule: 'お客さん{g}点、近隣{b}点、約束{p}点を足します。{a}点以上なら来週はテーブルが{t}卓増えて閉店が{m}分延び、{k}点未満なら同じだけ減ります。', base: '今のテーブルは{n}卓、閉店は{c}です。配分は週の締めで変わります。', need: 'テーブルQRがあと{n}件たまると配分が決まります。今の数字は見込みです。', others: '会場の参加者が一緒に作る実演記録なので、その間にほかの人が残した記録も入っています。',
    sum: 'お客さんが座り、お店が確認し、お客さんが路地を評価し、住民が騒音を報告すると、その点数が来週のテーブル数と閉店時刻を決めます。', ops: '担当者の成績表を開く', opsn: '区と市の担当者が見る画面です。韓国語のみです。', map: 'お客さんの地図を見る', again: '最初からもう一度見る', same3: '同じ端末は3時間同じ席と数えます。お客さんの評価は席ごとに1回、住民の報告は1日1回です。',
    err: '接続できませんでした。もう一度押してください。', expired: '番号の期限が切れました。もう一度席に着いてください。', wrong: 'この番号のお客さんはいません。もらった番号{c}を入れてください。', busy: '処理しています', wait: '読み込み中です。', retry: 'もう一度読み込む'
  },
  'zh-CN': {
    doc: '3分钟体验 | Bam Table', kick: '3分钟体验', quit: '返回地图', lang: '语言', mode: '体验中。店铺为示例，记录为演示记录。',
    who: ['客人', '店家', '评价', '居民', '成绩单'], pos: '共5步，第{n}步', place: 'Sangsang Planet 夜间餐桌',
    h1: '当一回客人，坐到餐桌旁', p1: '小巷的每张餐桌都有二维码。扫码后会得到一个给店家看的号码。', b1: '扫{n}号桌的二维码', d1: '您已坐在{n}号桌。把这个号码给店家看。', n1: '下一步：店家确认号码',
    h2: '当一回店家，确认号码', p2: '输入客人的号码，就会留下餐桌客人真正到店消费的记录。', code: '客人号码', b2: '确认', d2: '已确认{n}号桌的客人。客人的屏幕上会盖上印章。', today: '最近18小时确认的客人 {n}位', n2: '下一步：客人评价小巷',
    h3: '再当一回客人，评价小巷', p3: '只有经店家确认的客人才能评价。评价的是小巷而不是店铺，也不需要写文字。', n3: '下一步：居民举报噪音',
    h4: '当一回居民，举报噪音', p4: '想象您就住在这条小巷旁边。太吵就按，不吵就不用按。每天只算一次。', quiet: '安静', noisy: '吵闹', d4: '您的举报已计入小巷分数。', undo: '重新选择', n4: '下一步：看成绩单',
    h5: '刚才的操作会改变下周', up: '小巷分数上升了{n}分。', down: '小巷分数下降了{n}分。', same: '小巷分数没有变化。一个人的记录有时不会让分数变动。',
    was: '体验前', now: '现在', r_sit: '餐桌扫码', r_visit: '店家确认', r_rate: '小巷评价', r_quiet: '安静', r_noisy: '吵闹', r_score: '小巷分数', r_tables: '下周餐桌', r_close: '下周打烊', pts: '{n}分', cnt: '{n}次', tb: '{n}张',
    rule: '客人{g}分、邻里{b}分、承诺{p}分相加。达到{a}分，下周增加{t}张餐桌、延长{m}分钟；低于{k}分则同等减少。', base: '现在有{n}张餐桌，{c}打烊。每周结算时才会调整。', need: '还需要{n}次餐桌扫码才能确定分配。现在的数字是趋势。', others: '这是会场参与者共同留下的演示记录，也包含这段时间其他人的记录。',
    sum: '客人入座，店家确认，客人评价小巷、居民举报噪音，这个分数决定下周的餐桌数量和打烊时间。', ops: '打开负责人的成绩单', opsn: '这是区政府和首尔市负责人看的页面，仅有韩语。', map: '看客人地图', again: '从头再看一遍', same3: '同一设备3小时内算同一座位。客人每个座位评价一次，居民每天举报一次。',
    err: '连接失败，请再按一次。', expired: '号码已过期，请重新入座。', wrong: '没有这个号码的客人。请输入您的号码{c}。', busy: '正在处理', wait: '正在加载。', retry: '重新加载'
  },
  'zh-TW': {
    doc: '3分鐘體驗 | Bam Table', kick: '3分鐘體驗', quit: '返回地圖', lang: '語言', mode: '體驗中。店家為範例，紀錄為示範紀錄。',
    who: ['客人', '店家', '評價', '居民', '成績單'], pos: '共5步，第{n}步', place: 'Sangsang Planet 夜間餐桌',
    h1: '當一回客人，坐到餐桌旁', p1: '小巷的每張餐桌都有QR碼。掃描後會得到一個給店家看的號碼。', b1: '掃{n}號桌的QR碼', d1: '您已坐在{n}號桌。把這個號碼給店家看。', n1: '下一步：店家確認號碼',
    h2: '當一回店家，確認號碼', p2: '輸入客人的號碼，就會留下餐桌客人真正到店消費的紀錄。', code: '客人號碼', b2: '確認', d2: '已確認{n}號桌的客人。客人的畫面上會蓋上印章。', today: '最近18小時確認的客人 {n}位', n2: '下一步：客人評價小巷',
    h3: '再當一回客人，評價小巷', p3: '只有經店家確認的客人才能評價。評價的是小巷而不是店家，也不需要寫文字。', n3: '下一步：居民檢舉噪音',
    h4: '當一回居民，檢舉噪音', p4: '想像您就住在這條巷弄旁邊。太吵就按，不吵就不用按。每天只算一次。', quiet: '安靜', noisy: '吵鬧', d4: '您的檢舉已計入巷弄分數。', undo: '重新選擇', n4: '下一步：看成績單',
    h5: '剛才的操作會改變下週', up: '小巷分數上升了{n}分。', down: '小巷分數下降了{n}分。', same: '小巷分數沒有變化。一個人的紀錄有時不會讓分數變動。',
    was: '體驗前', now: '現在', r_sit: '餐桌掃碼', r_visit: '店家確認', r_rate: '小巷評價', r_quiet: '安靜', r_noisy: '吵鬧', r_score: '小巷分數', r_tables: '下週餐桌', r_close: '下週打烊', pts: '{n}分', cnt: '{n}次', tb: '{n}張',
    rule: '客人{g}分、鄰里{b}分、承諾{p}分相加。達到{a}分，下週增加{t}張餐桌、延長{m}分鐘；低於{k}分則同等減少。', base: '現在有{n}張餐桌，{c}打烊。每週結算時才會調整。', need: '還需要{n}次餐桌掃碼才能確定分配。現在的數字是趨勢。', others: '這是會場參與者共同留下的示範紀錄，也包含這段時間其他人的紀錄。',
    sum: '客人入座，店家確認，客人評價巷弄、居民檢舉噪音，這個分數決定下週的餐桌數量和打烊時間。', ops: '打開承辦人員的成績單', opsn: '這是區公所和首爾市承辦人員看的頁面，僅有韓語。', map: '看客人地圖', again: '從頭再看一遍', same3: '同一裝置3小時內算同一座位。客人每個座位評價一次，居民每天檢舉一次。',
    err: '連線失敗，請再按一次。', expired: '號碼已過期，請重新入座。', wrong: '沒有這個號碼的客人。請輸入您的號碼{c}。', busy: '處理中', wait: '載入中。', retry: '重新載入'
  }
};
