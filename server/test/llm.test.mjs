import assert from 'node:assert/strict';
import fs from 'node:fs';
import { intent, cleanTags, jsonFrom, wfIntent } from '../src/intent.js';
import { EVAL, runEval, score } from '../src/evalset.js';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';

// LLM이 목록에 없는 태그를 지어내도 버린다
const t = cleanTags({ vibes: ['lively', 'sexy'], cats: ['bar', 'nightclub'], drinks: ['tequila', 'wine'], need: ['english_menu', 'free_drinks'], party: '4' }, '');
assert.deepEqual(t.vibes, ['lively']); assert.deepEqual(t.cats, ['bar']); assert.deepEqual(t.drinks, ['wine']);
assert.ok(t.need.includes('english_menu') && !t.need.includes('free_drinks')); assert.equal(t.party, 4);
assert.deepEqual(jsonFrom('<think>hmm</think>```json\n{"vibes":["cozy"]}\n```'), { vibes: ['cozy'] });

// Workers AI 모의: 정해 둔 답을 돌려준다
const ANSWERS = { 'Not a bar, I just want a quick cheap bite before heading back': '{"need":["open_after_22","foreign_card"],"vibes":["snack","casual"],"cats":[],"drinks":[],"party":2}' };
const calls = [];
const AI = { async run(model, inp) {
  calls.push(model);
  if (model === 'broken') throw new Error('3036: neurons exhausted');
  if (inp.messages) { const u = inp.messages[1].content; return { response: ANSWERS[u] || '{"vibes":[],"cats":[],"drinks":[],"party":2}', usage: { prompt_tokens: 700, completion_tokens: 40 } }; }
  return { translated_text: inp.text };
} };
let it = await intent({ AI, AI_INTENT_MODEL: '@cf/zai-org/glm-4.7-flash' }, 'Not a bar, I just want a quick cheap bite before heading back');
assert.equal(it.how, 'workers-ai'); assert.deepEqual(it.vibes, ['snack', 'casual']); assert.deepEqual(it.cats, []);
assert.ok(score(EVAL.find((c) => c.id === 'en-negation'), it).pass, '부정문을 LLM이 맞히면 통과');
// 모델이 터지면 규칙으로 내려간다 (시연이 멈추지 않게)
it = await intent({ AI, AI_INTENT_MODEL: 'broken' }, '현지인들이 가는 시끌벅적한 포차');
assert.equal(it.how, 'rules'); assert.deepEqual(it.cats, ['pocha']);
// qwen3는 생각 모드를 끈다
await wfIntent({ AI: { async run(m, inp) { assert.match(inp.messages[1].content, /\/no_think$/); return { response: '{}' }; } } }, 'hi', '@cf/qwen/qwen3-30b-a3b-fp8');

// 채점 API: 토큰 필요, 허용된 모델만
const DB = makeD1(); DB.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const env = { DB, AI, OPS_TOKEN: 'ops-test' };
const post = async (body, tok = 'ops-test') => { const r = await worker.fetch(new Request('https://x/api/ops/llm/eval', { method: 'POST', headers: { 'content-type': 'application/json', 'x-ops-token': tok }, body: JSON.stringify(body) }), env); return { s: r.status, j: await r.json() }; };
let r = await post({ model: '@cf/zai-org/glm-4.7-flash', ids: ['en-negation', 'ko-pocha'] });
assert.equal(r.s, 200); assert.equal(r.j.cases, 2); assert.equal(r.j.tokens.per_case_in, 700);
assert.deepEqual(r.j.failed.map((f) => f.id), ['ko-pocha'], '모의 모델은 포차 문장을 모른다');
assert.equal((await post({ model: '@cf/moonshotai/kimi-k2.6' })).s, 400, '유료 모델은 막음');
assert.equal((await post({ model: 'rules' }, 'nope')).s, 403);
r = await post({ model: 'rules' });
assert.equal(r.j.cases, EVAL.length); assert.ok(r.j.pass_pct >= 50);
console.log('llm ok, rules baseline', r.j.pass_pct + '%');

// 나눠 읽기: 부정문이거나 규칙이 모르는 언어만 AI
import { needsLLM } from '../src/intent.js';
import { HOLDOUT } from '../src/evalset.js';
assert.equal(needsLLM('Somewhere lively where locals go', 'en'), false);
assert.equal(needsLLM('Not a bar, something cheap', 'en'), true);
assert.equal(needsLLM('와인 말고 위스키', 'ko'), true);
assert.equal(needsLLM('不要酒吧', 'zh'), true);
assert.equal(needsLLM('Un posto tranquillo', 'it'), true);
calls.length = 0;
it = await intent({ AI, AI_INTENT_MODEL: '@cf/x' }, '현지인들이 가는 시끌벅적한 포차');
assert.equal(it.how, 'rules'); assert.equal(calls.filter((m) => m === '@cf/x').length, 0, '규칙이 아는 문장은 AI를 안 부른다');
it = await intent({ AI, AI_INTENT_MODEL: '@cf/x', AI_ROUTE: 'all' }, '현지인들이 가는 시끌벅적한 포차');
assert.equal(it.how, 'workers-ai', 'AI_ROUTE=all 이면 다 AI');
// 빈 답이면 응답 모양이 오류에 남는다
await assert.rejects(wfIntent({ AI: { async run() { return { choices: [{ message: { content: null, reasoning_content: 'thinking...' }, finish_reason: 'length' }] }; } } }, 'hi', '@cf/z'), /empty .*finish.*length/);
assert.equal(new Set([...EVAL, ...HOLDOUT].map((c) => c.id)).size, EVAL.length + HOLDOUT.length, '시험 문장 id 중복 없음');
r = await post({ model: 'hybrid:@cf/zai-org/glm-4.7-flash', set: 'holdout' });
assert.equal(r.s, 200); assert.equal(r.j.set, 'holdout'); assert.equal(r.j.cases, 12);
assert.equal((await post({ model: 'hybrid:rules' })).s, 400);
assert.equal((await post({ model: '@cf/qwen/qwen3-30b-a3b-fp8' })).s, 400, '서비스 끝난 모델은 막음');
console.log('routing ok');

// 부정된 가게 종류·술은 규칙에서도 뺀다 (12/16)
import { ruleIntent } from '../src/intent.js';
assert.deepEqual(ruleIntent('Not a bar, just cheap food').cats, []);
assert.ok(!ruleIntent('Not a bar, just cheap food').need.includes('serves_alcohol'));
assert.deepEqual(ruleIntent('바 말고 싸게 먹을 데').cats, []);
assert.deepEqual(ruleIntent('No soju, craft beer').drinks, ['beer']);
assert.deepEqual(ruleIntent('a bar please').cats, ['bar']);
// 로마자 표기: 고유어는 옮기고, 외래어 상호는 안 옮기고, 괄호 영문은 그대로
import { romanize } from '../src/romanize.js';
assert.equal(romanize('우리술당당'), 'Urisuldangdang');
assert.equal(romanize('연무장 숯불구이'), 'Yeonmujang Sutbulgui');
assert.equal(romanize('좋은날'), 'Joeunnal'); assert.equal(romanize('신라'), 'Silla');
assert.equal(romanize('자파브루어리(JAFA Brewery)'), 'JAFA Brewery');
assert.equal(romanize('콤팩트레코드바3호'), null);
assert.equal(romanize('세븐일레븐 성수경수점'), '7-Eleven Seongsugyeongsu');
// 추정: 확인된 '아니요'는 0, 확인된 '예'는 1, 편의점은 찾지 않으면 뒤로
import { estimateKey, fillEstimated } from '../src/estimate.js';
const shopA = { id: 'A', cat: 'pocha', cat_conf: 'high', zone: 'z', night_candidate: 1, exists_state: 'unknown', lat: 0, lng: 0, attrs: { lively: { v: 'no', how: 'field', at: '2026-12-16' } } };
assert.equal(estimateKey(shopA, 'lively'), 0);
assert.ok(estimateKey({ ...shopA, attrs: {} }, 'lively') > 0.7);
const conv = { id: 'C', cat: 'conv', cat_conf: 'high', zone: 'z', night_candidate: 1, exists_state: 'unknown', lat: 0, lng: 0, attrs: {} };
const snack = { id: 'S', cat: 'snack', cat_conf: 'high', zone: 'z', night_candidate: 1, exists_state: 'unknown', lat: 0, lng: 0, attrs: {} };
const got = fillEstimated({ need: ['open_after_22'], anyOf: [], soft: ['price_low'], zones: ['z'] }, [conv, snack], [], 2, { lat: 0, lng: 0 });
assert.equal(got[0].s.id, 'S', '편의점은 찾지 않았으면 뒤로');
console.log('estimate ok');
