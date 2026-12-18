// 귀가 안내: 막차까지 남은 시간, 막차 뒤에는 심야버스 N73, 실시간 혼잡도(영문)
// 1) 막차 시간표는 고정값. 2026-12-15에 열린데이터광장 공개 샘플 키로 받은 값이다
//    서울교통공사_지하철 호선별 첫차와 막차 정보 (OA-15492, SearchFirstAndLastTrainbyLineServiceNew)
// 2) N73: 서울시 교통 누리집 올빼미버스 운행 현황 (2026-03-20 수정). 23:30~03:35는 기·종점 기준이다
//    정류소 고유번호는 서울시 버스 API를 다시 실어 둔 제3자 사이트 기준이라 키로 다시 확인한다
// 3) 실시간: 서울시 실시간 도시데이터(영문) citydata_eng (OA-22714), 정류소 도착은 서울특별시_정류소정보조회 서비스 (공공데이터포털 15000303)

export const SUBWAY_SRC = { checked: '2026-12-15', src: '서울교통공사 지하철 호선별 첫차·막차 (열린데이터광장 OA-15492)' };
// st: 역, dir: 1 내선 2 외선, dow: 1 평일 2 토요일 3 휴일, last: HHMMSS (24 넘으면 다음날 새벽), to: 막차 도착역
export const SUBWAY = [
  { st: '성수', st_en: 'Seongsu', line: 2, dir: 1, dow: 1, last: '244400', to: '삼성', to_en: 'Samseong' },
  { st: '성수', st_en: 'Seongsu', line: 2, dir: 1, dow: 2, last: '234200', to: '삼성', to_en: 'Samseong' },
  { st: '성수', st_en: 'Seongsu', line: 2, dir: 1, dow: 3, last: '234200', to: '삼성', to_en: 'Samseong' },
  // 성수 외선은 막차 도착역이 신설동(성수지선)으로만 나온다. 본선 외선(왕십리 방향) 막차는 현장에서 확인할 것
  { st: '성수', st_en: 'Seongsu', line: 2, dir: 2, dow: 1, last: '245100', to: '신설동', to_en: 'Sinseol-dong' },
  { st: '성수', st_en: 'Seongsu', line: 2, dir: 2, dow: 2, last: '235100', to: '신설동', to_en: 'Sinseol-dong' },
  { st: '성수', st_en: 'Seongsu', line: 2, dir: 2, dow: 3, last: '235100', to: '신설동', to_en: 'Sinseol-dong' },
  { st: '뚝섬', st_en: 'Ttukseom', line: 2, dir: 1, dow: 1, last: '245900', to: '성수', to_en: 'Seongsu' },
  { st: '뚝섬', st_en: 'Ttukseom', line: 2, dir: 1, dow: 2, last: '235900', to: '성수', to_en: 'Seongsu' },
  { st: '뚝섬', st_en: 'Ttukseom', line: 2, dir: 1, dow: 3, last: '235900', to: '성수', to_en: 'Seongsu' },
  { st: '뚝섬', st_en: 'Ttukseom', line: 2, dir: 2, dow: 1, last: '244700', to: '을지로입구', to_en: 'Euljiro 1-ga' },
  { st: '뚝섬', st_en: 'Ttukseom', line: 2, dir: 2, dow: 2, last: '234330', to: '을지로입구', to_en: 'Euljiro 1-ga' },
  { st: '뚝섬', st_en: 'Ttukseom', line: 2, dir: 2, dow: 3, last: '234330', to: '을지로입구', to_en: 'Euljiro 1-ga' }
];

export const NIGHT_BUS = {
  route: 'N73', from: '23:30', until: '03:35', headway_min: 35,
  src: '서울시 교통 누리집 올빼미버스 운행 현황 (2026-03-20 수정). 시간은 기·종점 기준',
  stops: [
    { ars: '04240', name: '성수역1번출구', name_en: 'Seongsu Stn. Exit 1', toward_en: 'Wangsimni, Euljiro, Hongdae' },
    { ars: '04253', name: '성수역4번출구', name_en: 'Seongsu Stn. Exit 4', toward_en: 'Konkuk Univ., Jamsil' }
  ],
  stops_src: '정류소 고유번호: 서울시 버스 API를 다시 실어 둔 제3자 사이트(2026-12-11 기준). 공공데이터포털 키로 다시 확인'
};

// 법정 공휴일 중 본선 전후만. 일요일과 같은 시간표(dow 3)를 쓴다
export const HOLIDAYS = ['2026-12-25', '2027-01-01'];

// 지금이 어느 운행일의 몇 분째인가. 새벽 4시 전은 전날 운행일로 본다 (막차 24:44 같은 표기와 맞춘다)
export function serviceClock(d = new Date(), holidays = HOLIDAYS) {
  const k = new Date(d.getTime() + 9 * 3600e3);
  let h = k.getUTCHours();
  const m = k.getUTCMinutes();
  const day = new Date(k);
  if (h < 4) { day.setUTCDate(day.getUTCDate() - 1); h += 24; }
  const date = day.toISOString().slice(0, 10);
  const wd = day.getUTCDay();
  const dow = holidays.includes(date) || wd === 0 ? 3 : wd === 6 ? 2 : 1;
  return { date, dow, min: h * 60 + m };
}

const hhmm = (s) => (+s.slice(0, 2)) * 60 + (+s.slice(2, 4));
const fmt = (min) => String(Math.floor(min / 60) % 24).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0');

// 걸어서 역까지 걸리는 분. 대회장(상상플래닛 성수) 기준 어림값이다. 12/16~17 현장 확인 때 재서 고친다
export const WALK_MIN = { '성수': 8, '뚝섬': 15 };
export const HURRY_MIN = 20;

export function homeGuide(d = new Date(), opt = {}) {
  const c = serviceClock(d, opt.holidays || HOLIDAYS);
  const walk = opt.walk || WALK_MIN;
  const trains = SUBWAY.filter((r) => r.dow === c.dow).map((r) => {
    const last = hhmm(r.last);
    const leaveBy = last - (walk[r.st] ?? 10);
    const left = leaveBy - c.min;
    return {
      station: r.st_en, station_ko: r.st, line: r.line, dir: r.dir === 1 ? 'inner' : 'outer', walk_min: walk[r.st] ?? 10,
      last_train: fmt(last), to: r.to_en, to_ko: r.to, leave_by: fmt(leaveBy), minutes_left: left,
      status: left < 0 ? 'missed' : left <= HURRY_MIN ? 'hurry' : 'ok'
    };
  });
  // 같은 역·방향이 두 줄이면 하나만 (원자료에 중복 행이 있다)
  const seen = new Set();
  const uniq = trains.filter((t) => { const k = t.station + t.dir; if (seen.has(k)) return false; seen.add(k); return true; });
  const allMissed = uniq.every((t) => t.status === 'missed');
  const busOn = c.min >= hhmm('2330') && c.min <= hhmm('2735');
  return {
    service_date: c.date, day_type: ['', 'weekday', 'saturday', 'holiday'][c.dow], now: fmt(c.min),
    trains: uniq,
    phase: allMissed ? (busOn ? 'night_bus' : 'after_service') : uniq.some((t) => t.status === 'hurry') ? 'hurry' : 'ok',
    night_bus: { route: NIGHT_BUS.route, running: busOn, hours: NIGHT_BUS.from + '~' + NIGHT_BUS.until, every_min: NIGHT_BUS.headway_min, stops: NIGHT_BUS.stops.map((s) => ({ ars: s.ars, name: s.name_en, toward: s.toward_en })) },
    first_train: allMissed && !busOn ? '05:30' : null,
    sources: [SUBWAY_SRC.src + ' (' + SUBWAY_SRC.checked + ' 조회)', NIGHT_BUS.src]
  };
}

// ---------- 실시간 (키가 있을 때만) ----------

// 서울 열린데이터광장 API는 8088 포트다. 배포된 Worker의 fetch는 표준이 아닌 포트를 무시하므로
// TCP 소켓으로 HTTP/1.1 요청을 직접 보낸다. 배포 후 /api/ops/transit/check 로 반드시 확인한다
export async function seoulGet(env, path) {
  if (env.SEOUL_FETCH) return env.SEOUL_FETCH(path);               // 테스트용
  if (env.SEOUL_PROXY) return (await fetch(env.SEOUL_PROXY.replace(/\/$/, '') + path)).json(); // 표준 포트 중계가 있으면
  const { connect } = await import('cloudflare:sockets');
  const sock = connect({ hostname: 'openapi.seoul.go.kr', port: 8088 });
  const w = sock.writable.getWriter();
  await w.write(new TextEncoder().encode(`GET ${path} HTTP/1.1\r\nHost: openapi.seoul.go.kr:8088\r\nAccept: application/json\r\nConnection: close\r\n\r\n`));
  const chunks = [];
  const r = sock.readable.getReader();
  for (;;) { const { value, done } = await r.read(); if (done) break; chunks.push(value); }
  await sock.close();
  const buf = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let o = 0; for (const c of chunks) { buf.set(c, o); o += c.length; }
  const raw = new TextDecoder().decode(buf);
  const i = raw.indexOf('\r\n\r\n');
  const head = raw.slice(0, i), bodyRaw = raw.slice(i + 4);
  const body = /transfer-encoding:\s*chunked/i.test(head) ? dechunk(bodyRaw) : bodyRaw;
  return JSON.parse(body);
}

export function dechunk(s) {
  let out = '', i = 0;
  for (;;) {
    const j = s.indexOf('\r\n', i);
    if (j < 0) break;
    const n = parseInt(s.slice(i, j), 16);
    if (!n) break;
    out += s.slice(j + 2, j + 2 + n);
    i = j + 2 + n + 2;
  }
  return out;
}

// citydata_eng 응답에서 쓰는 것만. 필드 이름은 2026-12-15 샘플 응답으로 확인했다
export function pickCity(j) {
  const c = j && j.CITYDATA;
  if (!c) return null;
  const p = (c.LIVE_PPLTN_STTS || [])[0] || {};
  const trains = [];
  for (const s of c.SUB_STTS || []) for (const x of s.SUB_DETAIL || []) trains.push({ station: s.SUB_STN_NM, line: x.SUB_LINE, dir: x.SUB_DIR, to: x.SUB_TERMINAL, info: x.SUB_ARVINFO || x.SUB_ARMG1 || null });
  return {
    area: c.AREA_ENG_NM || c.AREA_NM, code: c.AREA_CD,
    congestion: p.AREA_CONGEST_LVL || null, message: p.AREA_CONGEST_MSG || null, at: p.PPLTN_TIME || null,
    // 비거주 인구 비율: 그 장소에 사는 사람이 아닌 비율. 외국인 비율이 아니다
    non_resident_rate: p.NON_RESNT_PPLTN_RATE != null ? +p.NON_RESNT_PPLTN_RATE : null,
    people_min: p.AREA_PPLTN_MIN != null ? +p.AREA_PPLTN_MIN : null, people_max: p.AREA_PPLTN_MAX != null ? +p.AREA_PPLTN_MAX : null,
    commerce: (c.LIVE_CMRCL_STTS || {}).AREA_CMRCL_LVL || null,
    trains: trains.slice(0, 8)
  };
}

const CACHE_SEC = 120;
async function cached(env, k, f) {
  const row = env.DB ? await env.DB.prepare('SELECT at, v FROM cache WHERE k=?').bind(k).first() : null;
  if (row && Date.now() - Date.parse(row.at) < CACHE_SEC * 1000) return { ...JSON.parse(row.v), cached: true };
  try {
    const v = await f();
    if (v && env.DB) await env.DB.prepare('INSERT OR REPLACE INTO cache (k, at, v) VALUES (?,?,?)').bind(k, new Date().toISOString(), JSON.stringify(v)).run();
    return v;
  } catch (e) {
    return row ? { ...JSON.parse(row.v), cached: true, stale: true } : null;
  }
}

export const AREA = '성수카페거리';
export async function cityNow(env, area = AREA) {
  if (!env.SEOUL_KEY && !env.SEOUL_FETCH) return null;
  return cached(env, 'citydata_eng:' + area, async () => pickCity(await seoulGet(env, `/${encodeURIComponent(env.SEOUL_KEY || 'test')}/json/citydata_eng/1/5/${encodeURIComponent(area)}`)));
}

// 정류소 도착 정보 (공공데이터포털 서울특별시_정류소정보조회 서비스, getStationByUid)
export function pickBus(j, route = NIGHT_BUS.route) {
  const items = (j && j.msgBody && j.msgBody.itemList) || [];
  const list = Array.isArray(items) ? items : [items];
  const it = list.find((x) => x && x.rtNm === route);
  if (!it) return null;
  const tm = (v) => (v ? String(v).trim() : null); // 실제 응답에 '2330  '처럼 뒤에 공백이 붙어 온다
  return { route, stop: tm(it.stNm), arrival1: tm(it.arrmsg1), arrival2: tm(it.arrmsg2), first: tm(it.firstTm), last: tm(it.lastTm) };
}

// resultType=json이 안 먹고 XML로 오면 itemList만 뽑는다
export function busParse(text) {
  try { return JSON.parse(text); } catch (e) { /* XML */ }
  const items = [...text.matchAll(/<itemList>([\s\S]*?)<\/itemList>/g)].map((m) => Object.fromEntries([...m[1].matchAll(/<(\w+)>([^<]*)<\/\1>/g)].map((x) => [x[1], x[2]])));
  return { msgBody: { itemList: items } };
}

export async function nightBusNow(env) {
  if (!env.DATA_GO_KR_KEY && !env.BUS_FETCH) return null;
  const out = [];
  for (const s of NIGHT_BUS.stops) {
    const v = await cached(env, 'bus:' + s.ars, async () => {
      const j = env.BUS_FETCH ? await env.BUS_FETCH(s.ars)
        : busParse(await (await fetch(`http://ws.bus.go.kr/api/rest/stationinfo/getStationByUid?serviceKey=${encodeURIComponent(env.DATA_GO_KR_KEY)}&arsId=${s.ars}&resultType=json`)).text());
      return pickBus(j) || { route: NIGHT_BUS.route, stop: null, arrival1: null, arrival2: null, missing: true };
    });
    out.push({ ars: s.ars, name: s.name_en, toward: s.toward_en, ...(v || {}) });
  }
  return out;
}
