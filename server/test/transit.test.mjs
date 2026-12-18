import fs from 'node:fs';
import assert from 'node:assert/strict';
import { serviceClock, homeGuide, dechunk, pickCity, pickBus } from '../src/transit.js';
import { makeD1 } from './d1shim.mjs';
import worker from '../src/index.js';

// 한국 시각으로 시각 만들기
const kst = (s) => new Date(s + '+09:00');

// 운행일: 새벽 4시 전은 전날
assert.deepEqual(serviceClock(kst('2026-12-18T23:50:00')), { date: '2026-12-18', dow: 1, min: 23 * 60 + 50 }, '금요일 밤은 평일 시간표');
assert.deepEqual(serviceClock(kst('2026-12-19T00:30:00')), { date: '2026-12-18', dow: 1, min: 24 * 60 + 30 }, '토요일 0시 30분은 금요일 운행일');
assert.equal(serviceClock(kst('2026-12-19T22:00:00')).dow, 2, '토요일 밤은 토요일 시간표');
assert.equal(serviceClock(kst('2026-12-20T01:00:00')).dow, 2, '일요일 새벽 1시는 토요일 운행일');
assert.equal(serviceClock(kst('2026-12-25T21:00:00')).dow, 3, '성탄절은 휴일 시간표');

// 금요일(평일) 23:50: 막차 전, 아직 여유
let g = homeGuide(kst('2026-12-18T23:50:00'));
assert.equal(g.day_type, 'weekday');
assert.equal(g.phase, 'ok');
const seongsuIn = g.trains.find((t) => t.station === 'Seongsu' && t.dir === 'inner');
assert.equal(seongsuIn.last_train, '00:44');
assert.equal(seongsuIn.leave_by, '00:36', '걷는 8분을 빼고 나가야 하는 시각');
assert.equal(seongsuIn.minutes_left, 46);
assert.equal(g.trains.length, 4, '중복 행은 하나로');

// 금요일 00:25: 서두를 때
g = homeGuide(kst('2026-12-19T00:25:00'));
assert.equal(g.phase, 'hurry');

// 토요일 밤 23:50: 토요일 막차는 한 시간 빠르다. 성수·뚝섬 다 놓침, N73 운행 중
g = homeGuide(kst('2026-12-19T23:50:00'));
assert.equal(g.day_type, 'saturday');
assert.equal(g.phase, 'night_bus');
assert.equal(g.night_bus.running, true);
assert.equal(g.trains.find((t) => t.station === 'Seongsu' && t.dir === 'inner').last_train, '23:42');

// 새벽 4시: 버스도 끝, 첫차 안내
g = homeGuide(kst('2026-12-20T03:50:00'));
assert.equal(g.phase, 'after_service');
assert.equal(g.first_train, '05:30');

// 8088 소켓 응답의 chunked 본문 풀기
assert.equal(dechunk('4\r\n{"a"\r\n3\r\n:1}\r\n0\r\n\r\n'), '{"a":1}');

// 실시간 도시데이터(영문) 응답 모양 (2026-12-15 샘플 응답과 같은 필드)
const CITY = { list_total_count: 1, RESULT: { 'RESULT.CODE': 'INFO-000' }, CITYDATA: { AREA_NM: '성수카페거리', AREA_ENG_NM: 'Seongsu Cafe Street', AREA_CD: 'POI000',
  LIVE_PPLTN_STTS: [{ AREA_CONGEST_LVL: 'Busy', AREA_CONGEST_MSG: 'Crowded', PPLTN_TIME: '2026-12-18 23:45', NON_RESNT_PPLTN_RATE: '71.2' }],
  LIVE_CMRCL_STTS: { AREA_CMRCL_LVL: 'Busy Time' },
  SUB_STTS: [{ SUB_STN_NM: 'Seongsu', SUB_DETAIL: [{ SUB_LINE: 'Line 2', SUB_DIR: 'Inbound', SUB_TERMINAL: 'Samseong', SUB_ARVINFO: '3 min' }] }] } };
const c = pickCity(CITY);
assert.equal(c.congestion, 'Busy'); assert.equal(c.non_resident_rate, 71.2); assert.equal(c.trains[0].to, 'Samseong');
assert.equal(pickCity({ RESULT: { CODE: 'INFO-100' } }), null, '키 오류면 null');

// 정류소 도착 정보 (getStationByUid) 모양
const BUS = { msgBody: { itemList: [{ rtNm: '2224', arrmsg1: '3분후' }, { rtNm: 'N73', stNm: '성수역1번출구', arrmsg1: '12분후[5번째 전]', arrmsg2: '47분후', firstTm: '2330', lastTm: '0335' }] } };
assert.equal(pickBus(BUS).arrival1, '12분후[5번째 전]');
assert.equal(pickBus({ msgBody: { itemList: { rtNm: '2224' } } }), null, 'N73이 없으면 null');

// API: /api/guest/home
const DB = makeD1();
DB.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
let seoulCalls = 0, busCalls = 0;
const AI = { async run(m, { text, target_lang }) { return { translated_text: '[' + target_lang + '] ' + text }; } };
const env = { DB, AI, OPS_TOKEN: 'ops-test', SEOUL_KEY: 'k', DATA_GO_KR_KEY: 'k',
  SEOUL_FETCH: async (path) => { seoulCalls++; assert.match(path, /citydata_eng\/1\/5\//); return CITY; },
  BUS_FETCH: async () => { busCalls++; return BUS; } };
const call = async (path, headers = {}) => { const r = await worker.fetch(new Request('https://x' + path, { headers }), env); return { status: r.status, json: await r.json() }; };

let r = await call('/api/guest/home?lang=es&at=' + encodeURIComponent('2026-12-19T23:50:00+09:00'));
assert.equal(r.status, 200);
assert.equal(r.json.phase, 'night_bus');
assert.equal(r.json.message, '[es] The last train has gone. Night bus N73 stops near Seongsu Station.', '안내 문구는 손님 언어로');
assert.equal(r.json.area_now.congestion, 'Busy');
assert.equal(r.json.night_bus_now[0].arrival1, '12분후[5번째 전]');
assert.equal(r.json.area_now.non_resident_rate, undefined, '손님 화면에는 비거주 비율을 보내지 않는다');
// 2분 안에 다시 부르면 저장해 둔 값을 쓴다
await call('/api/guest/home?at=' + encodeURIComponent('2026-12-19T23:51:00+09:00'));
assert.equal(seoulCalls, 1); assert.equal(busCalls, 2, '정류소 2곳을 한 번씩만');

// 키가 없으면 실시간 없이 시간표만
const env2 = { DB: makeD1(), AI };
env2.DB.exec(fs.readFileSync(new URL('../schema.sql', import.meta.url), 'utf8'));
const r2 = await worker.fetch(new Request('https://x/api/guest/home?at=' + encodeURIComponent('2026-12-18T23:50:00+09:00')), env2);
const j2 = await r2.json();
assert.equal(j2.phase, 'ok'); assert.equal(j2.area_now, null); assert.equal(j2.night_bus_now, null);

// 공직자: 지역 상태와 배포 확인
r = await call('/api/ops/area', { 'x-ops-token': 'ops-test' });
assert.equal(r.json.non_resident_rate, 71.2);
r = await call('/api/ops/transit/check', { 'x-ops-token': 'ops-test' });
assert.equal(r.json.citydata.ok, true); assert.equal(r.json.bus[0].found, true);
r = await call('/api/ops/area');
assert.equal(r.status, 403, '토큰 없으면 막힘');

console.log('transit ok');

// 버스 API가 XML로 와도 읽는다
import { busParse } from '../src/transit.js';
const xml = '<ServiceResult><msgBody><itemList><rtNm>2224</rtNm><arrmsg1>곧 도착</arrmsg1></itemList><itemList><rtNm>N73</rtNm><stNm>성수역4번출구</stNm><arrmsg1>8분후[3번째 전]</arrmsg1></itemList></msgBody></ServiceResult>';
assert.equal(pickBus(busParse(xml)).arrival1, '8분후[3번째 전]');
assert.equal(pickBus(busParse(JSON.stringify(BUS))).stop, '성수역1번출구');
assert.equal(pickBus({ msgBody: { itemList: [{ rtNm: 'N73', firstTm: '2330  ', lastTm: '0335  ' }] } }).first, '2330', '시각 뒤 공백 제거');
console.log('bus xml ok');
