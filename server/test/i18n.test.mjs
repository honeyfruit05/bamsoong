import fs from 'node:fs';
import assert from 'node:assert/strict';
import { localize, UI_STRINGS } from '../src/lang.js';
import { FIXED, normLang, zhVariant } from '../src/fixed_i18n.js';
import { makeD1 } from './d1shim.mjs';

// 언어 코드 정리
assert.equal(normLang('zh-TW'), 'zh-TW'); assert.equal(normLang('zh-Hant-HK'), 'zh-TW'); assert.equal(normLang('zh_hk'), 'zh-TW');
assert.equal(normLang('zh'), 'zh-CN'); assert.equal(normLang('zh-Hans'), 'zh-CN'); assert.equal(normLang('ja-JP'), 'ja'); assert.equal(normLang(null), 'en');
assert.equal(zhVariant('想找熱鬧的地方'), 'zh-TW'); assert.equal(zhVariant('想找热闹的地方'), 'zh-CN');

// 화면 고정 문구 21개와 귀가 안내 4개가 세 언어에 다 있다
const HOME = ['You still have time before the last train.', 'Leave now to catch the last train.', 'The last train has gone. Night bus N73 stops near Seongsu Station.', 'Trains start again at 5:30. A taxi is the fastest way back now.'];
for (const lang of ['ja', 'zh-CN', 'zh-TW']) for (const s of [...UI_STRINGS, ...HOME]) assert.ok(FIXED[lang][s], lang + ' 빠짐: ' + s);
// 간체·번체가 섞이지 않았는지 (간체 문구에 번체 전용 글자, 번체 문구에 간체 전용 글자)
const SIMP = /[们这个来会说点么里吗还对样种间开听厅馆热闹气适静欢领优结账码询问处车铁运复计]/;
for (const t of Object.values(FIXED['zh-TW'])) assert.ok(!SIMP.test(t), '번체에 간체: ' + t);
for (const t of Object.values(FIXED['zh-CN'])) assert.ok(!/[們這個來會說點麼裡嗎還對樣種間開聽廳館熱鬧氣適靜歡領優結帳碼詢處車鐵運復計]/.test(t), '간체에 번체: ' + t);

// 다듬은 문구는 번역 모델을 부르지 않는다. 없는 문구만 부른다
let calls = 0;
const AI = { async run(m, { text, target_lang }) { calls++; return { translated_text: '[' + target_lang + '] ' + text }; } };
const DB = makeD1(); DB.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
let t = await localize({ DB, AI }, UI_STRINGS, 'ja-JP');
assert.equal(t['Leave now'], '今すぐ出発'); assert.equal(calls, 0);
t = await localize({ DB, AI }, ['Leave now', 'Late-night food'], 'zh-TW');
assert.equal(t['Leave now'], '現在就出發'); assert.equal(t['Late-night food'], '[zh] Late-night food', '없는 문구는 기계 번역 (모델에는 zh로)'); assert.equal(calls, 1);
t = await localize({ DB, AI }, ['Leave now'], 'es');
assert.equal(t['Leave now'], '[es] Leave now', '스페인어는 기계 번역 그대로');

console.log('i18n ok');

// 일본어 히라가나, 대만 표현도 분위기로 알아듣는다
import { ruleIntent } from '../src/intent.js';
const V = (t) => ruleIntent(t).vibes;
assert.deepEqual(V('地元の人が行くにぎやかな店'), ['local', 'lively']);
assert.deepEqual(V('在地人常去的熱鬧小店'), ['local', 'lively']);
assert.deepEqual(V('しずかなバー'), ['cozy']);
assert.deepEqual(V('平價好吃的'), ['casual']);
console.log('vibes ja/zh-TW ok');

// 간체 문장이 공용 글자(烤, 啤) 때문에 번체로 판정되면 안 된다 (12/16 배포 서버에서 발견)
assert.equal(zhVariant('想找本地人常去的烤肉店，我们四个人'), 'zh-CN');
assert.equal(zhVariant('想喝啤酒'), 'zh-CN');
// 응답 라벨 53개가 세 언어에 다 있고, 다른 언어는 기계 번역 없이 영어로 둔다
import { LABELS } from '../src/fixed_i18n.js';
import { VIBES } from '../src/vibes.js';
const used = new Set(Object.values(VIBES).map((v) => v.en));
for (const l of used) assert.ok(LABELS.has(l), '코드 라벨이 번역표에 없음: ' + l);
for (const lang of ['ja', 'zh-CN', 'zh-TW']) for (const s of LABELS) assert.ok(FIXED[lang][s], lang + ' 라벨 빠짐: ' + s);
for (const t of Object.values(FIXED['zh-TW'])) assert.ok(!SIMP.test(t), '번체에 간체: ' + t);
let n0 = calls;
let lab = await localize({ DB, AI }, ['Lively', 'Where locals go'], 'vi', { mt: false });
assert.deepEqual(lab, { Lively: 'Lively', 'Where locals go': 'Where locals go' }); assert.equal(calls, n0, '라벨은 기계 번역 안 함');
lab = await localize({ DB, AI }, ['Where locals go'], 'zh-CN', { mt: false });
assert.equal(lab['Where locals go'], '本地人常去');
console.log('labels ok');
