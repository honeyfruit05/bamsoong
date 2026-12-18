// 밤테이블 지도: MapLibre GL + OpenFreeMap 벡터 지도 (키 없음, OpenStreetMap 자료).
// 바탕 지도는 우리 색으로 직접 칠하고, 그 위에 가게 불빛과 골목 경계를 GPU 층으로 올린다.
// 손님 화면은 밝고 따뜻한 판(light, 지시서 05 수정판), 담당자 화면은 예전 어두운 판(dark)을 쓴다.
// 부담 줄이기:
//  1) 불빛 2,897개는 처음 한 번만 올리고 GPU가 그린다. 끌거나 확대할 때 JS가 점을 하나씩 다시 그리지 않는다.
//  2) 실시간 값(골목 테이블 수, 켜짐 상태)이 바뀌면 작은 골목 층만, 그것도 내용이 달라졌을 때만 바꾼다.
//  3) 벡터 지도 조각은 14단계까지만 받고 그보다 가까이는 같은 조각을 확대해 그린다(추가 다운로드 없음).
//  4) 볼 수 있는 범위를 서울로 묶어 엉뚱한 곳의 지도 조각을 받지 않는다.
import { Map as MLMap, Marker, AttributionControl, LngLatBounds } from '/vendor/maplibre/maplibre-gl.mjs';

export { Marker };
// 판마다 바탕 색. light: 바탕 #FAF6EF 계열, 남색·빨강 없음. 가게 불빛은 갈색 점으로 낮게 두고 모닝옐로우는 열린 골목 띠에만 쓴다
const THEMES = {
  dark: { bg: '#141211', green: '#191614', water: '#2A2522', bld: '#1E1A18', bldLine: '#2B2623', path: '#221E1B', service: '#262120', minor: '#2B2623', mid: '#322C28', major: '#3E3732', rail: '#453D37', label: '#857F79', poi: '#756F6A', halo: '#141211',
    light: '#EFE6DC', core: '#FFF4E2', haze: '239,230,220', picked: '#F3F4F5', spotLine: '#1C1307', k: 1 },
  light: { bg: '#F3ECE1', green: '#E6E4D0', water: '#D9E1DD', bld: '#E9E0D3', bldLine: '#DDD1C1', path: '#FFFFFF', service: '#FBF8F3', minor: '#FFFFFF', mid: '#FFFFFF', major: '#FFF6E8', rail: '#CDBFAE', label: '#7D7066', poi: '#8C8076', halo: '#F3ECE1',
    light: '#B88E62', core: '#8A6440', haze: '168,122,74', picked: '#2B2420', spotLine: '#2B2420', k: 0.45 }
};
let P = THEMES.light;
const GROUP_W = [1, 1, 0.9, 0.42, 0.36, 0.28];   // 묶음별 밝기 (술·고기 > 밥 > 카페·편의점·기타)
const OFM = 'https://tiles.openfreemap.org';
const FONT = ['Noto Sans Regular'];

// 앱 언어 → 지도 이름 칸
export function nameExpr(lang) {
  const keys = {
    ko: ['name:ko'],
    en: ['name:en', 'name:latin'],
    ja: ['name:ja', 'name:en', 'name:latin'],
    'zh-CN': ['name:zh-Hans', 'name:zh', 'name:en', 'name:latin'],
    'zh-TW': ['name:zh-Hant', 'name:zh', 'name:en', 'name:latin']
  }[lang] || ['name:en', 'name:latin'];
  return ['coalesce', ...keys.map((k) => ['get', k]), ['get', 'name']];
}

const W = (pairs) => ['interpolate', ['exponential', 1.6], ['zoom'], ...pairs.flat()];

function baseStyle(lang, P) {
  const name = nameExpr(lang);
  const road = (id, classes, color, widths, extra = {}) => ({
    id, type: 'line', source: 'omt', 'source-layer': 'transportation',
    filter: ['all', ['in', ['get', 'class'], ['literal', classes]], ['!=', ['get', 'brunnel'], 'tunnel']],
    layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': color, 'line-width': W(widths), ...extra }
  });
  return {
    version: 8,
    glyphs: `${OFM}/fonts/{fontstack}/{range}.pbf`,
    sources: { omt: { type: 'vector', url: `${OFM}/planet`, attribution: '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' } },
    layers: [
      { id: 'bg', type: 'background', paint: { 'background-color': P.bg } },
      { id: 'green', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': P.green } },
      { id: 'landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover', filter: ['in', ['get', 'class'], ['literal', ['wood', 'grass']]], paint: { 'fill-color': P.green } },
      { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': P.water } },
      { id: 'building', type: 'fill', source: 'omt', 'source-layer': 'building', minzoom: 14,
        paint: { 'fill-color': P.bld, 'fill-outline-color': P.bldLine, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 14, 0, 15.5, 1] } },
      road('road-path', ['path', 'track'], P.path, [[15, 0.6], [19, 3]], { 'line-dasharray': [2, 2] }),
      road('road-service', ['service'], P.service, [[14, 0.5], [19, 8]]),
      road('road-minor', ['minor'], P.minor, [[13, 0.6], [16, 4], [19, 18]]),
      road('road-mid', ['tertiary', 'secondary'], P.mid, [[12, 0.8], [16, 7], [19, 28]]),
      road('road-major', ['primary', 'trunk', 'motorway'], P.major, [[11, 1], [16, 10], [19, 36]]),
      { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['in', ['get', 'class'], ['literal', ['rail', 'transit']]],
        paint: { 'line-color': P.rail, 'line-width': W([[13, 0.8], [18, 2.2]]), 'line-dasharray': [3, 2] } },
      { id: 'water-name', type: 'symbol', source: 'omt', 'source-layer': 'water_name', minzoom: 12,
        layout: { 'text-field': name, 'text-font': FONT, 'text-size': 12, 'text-letter-spacing': 0.2 },
        paint: { 'text-color': P.label, 'text-halo-color': P.halo, 'text-halo-width': 1.2 } },
      { id: 'road-name', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 15,
        layout: { 'text-field': name, 'text-font': FONT, 'text-size': ['interpolate', ['linear'], ['zoom'], 15, 10, 18, 12.5], 'symbol-placement': 'line', 'text-max-angle': 30 },
        paint: { 'text-color': P.label, 'text-halo-color': P.halo, 'text-halo-width': 1.4 } },
      { id: 'place', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 12, maxzoom: 16.5,
        filter: ['in', ['get', 'class'], ['literal', ['suburb', 'quarter', 'neighbourhood']]],
        layout: { 'text-field': name, 'text-font': FONT, 'text-size': 12 },
        paint: { 'text-color': P.label, 'text-halo-color': P.halo, 'text-halo-width': 1.4 } },
      // 가까이 들어가면 건물·가게 이름이 나온다 (우리 표식보다 한참 흐리게)
      { id: 'poi', type: 'symbol', source: 'omt', 'source-layer': 'poi', minzoom: 17,
        layout: { 'text-field': name, 'text-font': FONT, 'text-size': 10.5, 'text-max-width': 8, 'text-padding': 4 },
        paint: { 'text-color': P.poi, 'text-halo-color': P.halo, 'text-halo-width': 1.2 } }
    ]
  };
}

// 불빛: lights.json 점을 한 번만 GeoJSON으로 바꿔 둔다
function lightsGeo(L) {
  return {
    type: 'FeatureCollection',
    features: L.points.map(([lng, lat, g, a], i) => ({ type: 'Feature', id: i, geometry: { type: 'Point', coordinates: [lng, lat] }, properties: { g, a, o: (0.12 + 0.6 * a * a) * GROUP_W[g] } }))
  };
}

function addLights(map, L, dim, reveal = false) {
  map.addSource('lights', { type: 'geojson', data: lightsGeo(L), maxzoom: 15, buffer: 32, tolerance: 0 });
  // 불빛이 모인 골목은 공기가 조금 밝다 (멀리서 볼 때만)
  map.addLayer({ id: 'haze', type: 'heatmap', source: 'lights', maxzoom: 17,
    paint: {
      'heatmap-weight': ['get', 'a'],
      'heatmap-intensity': ['interpolate', ['linear'], ['zoom'], 13, 0.6, 16, 1],
      'heatmap-radius': ['interpolate', ['linear'], ['zoom'], 13, 14, 15, 30, 17, 60],
      'heatmap-color': ['interpolate', ['linear'], ['heatmap-density'], 0, `rgba(${P.haze},0)`, 0.3, `rgba(${P.haze},0.04)`, 0.7, `rgba(${P.haze},0.09)`, 1, `rgba(${P.haze},0.15)`],
      'heatmap-opacity': ['interpolate', ['linear'], ['zoom'], 13, 0.9 * dim, 16, 0.5 * dim, 17, 0],
      'heatmap-opacity-transition': { duration: 1600, delay: 300 }
    } });
  map.addLayer({ id: 'glow', type: 'circle', source: 'lights',
    paint: {
      'circle-color': P.light,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 12, ['+', 1, ['*', 2, ['get', 'a']]], 15, ['+', 2.5, ['*', 6, ['get', 'a']]], 17, ['+', 5, ['*', 10, ['get', 'a']]], 19, ['+', 9, ['*', 14, ['get', 'a']]]],
      'circle-blur': 1,
      'circle-opacity': ['*', ['get', 'o'], dim * 0.9 * P.k],
      'circle-opacity-transition': { duration: 1200, delay: 0 },
      'circle-pitch-alignment': 'map'
    } });
  map.addLayer({ id: 'core', type: 'circle', source: 'lights', minzoom: 15.5,
    paint: {
      'circle-color': P.core,
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 14.5, 0.6, 18, ['+', 1, ['*', 1.6, ['get', 'a']]]],
      'circle-opacity': ['*', ['get', 'o'], dim * P.k],
      'circle-opacity-transition': { duration: 900, delay: 500 }
    } });
  // 처음 열 때 한 번: 불빛이 어둠 속에서 천천히 켜진다 (바탕 지도가 다 그려진 뒤)
  if (reveal) {
    const on = { glow: ['*', ['get', 'o'], dim * 0.9 * P.k], core: ['*', ['get', 'o'], dim * P.k] };
    map.setPaintProperty('glow', 'circle-opacity', 0); map.setPaintProperty('core', 'circle-opacity', 0); map.setPaintProperty('haze', 'heatmap-opacity', 0);
    map.once('idle', () => {
      map.setPaintProperty('glow', 'circle-opacity', on.glow); map.setPaintProperty('core', 'circle-opacity', on.core);
      map.setPaintProperty('haze', 'heatmap-opacity', ['interpolate', ['linear'], ['zoom'], 13, 0.9 * dim, 16, 0.5 * dim, 17, 0]);
    });
  }
  // 누른 불빛: 흰 고리
  map.addLayer({ id: 'picked', type: 'circle', source: 'lights',
    paint: {
      'circle-radius': ['interpolate', ['linear'], ['zoom'], 13, 7, 18, 13],
      'circle-color': 'rgba(0,0,0,0)',
      'circle-stroke-color': P.picked, 'circle-stroke-width': 2,
      'circle-stroke-opacity': ['case', ['boolean', ['feature-state', 'sel'], false], 1, 0]
    } });
}

// 미터 → 화면 픽셀 (512px 조각, 서울 위도 37.54°에서 1px = 62,065 / 2^줌 미터)
const BAND_M = 12;
const meters = (m) => ['interpolate', ['exponential', 2], ['zoom'], 10, m * 1024 / 62065, 22, m * 4194304 / 62065];
// 골목 경계: 오늘 밤 테이블이 놓인 곳을 등불색으로 은은하게
function addAlleys(map) {
  map.addSource('alleys', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  const color = ['coalesce', ['get', 'lc'], '#FFD9A0'], width = ['coalesce', ['get', 'lw'], 1.2];
  map.addLayer({ id: 'alley-fill', type: 'fill', source: 'alleys', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': ['coalesce', ['get', 'fc'], '#FFC478'], 'fill-opacity': ['get', 'fo'] } });
  // 골목 띠 (지시서 05 수정판): 길 중심선 양옆으로 BAND_M 미터씩 넓힌 반투명 띠. 줌마다 미터를 화면 픽셀로 바꾼다.
  // bo가 있으면 채운 띠와 그 바깥의 흐린 번짐, be가 있으면 채우지 않고 같은 모양의 점선 테두리만 (닫힌 골목, 제안 골목)
  const isLine = ['==', ['geometry-type'], 'LineString'];
  map.addLayer({ id: 'alley-band-haze', type: 'line', source: 'alleys', filter: ['all', isLine, ['has', 'bo']], layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': ['get', 'bc'], 'line-width': meters(BAND_M * 4), 'line-blur': meters(BAND_M * 1.6), 'line-opacity': ['*', ['get', 'bo'], 0.45] } });
  map.addLayer({ id: 'alley-band', type: 'line', source: 'alleys', filter: ['all', isLine, ['has', 'bo']], layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': ['get', 'bc'], 'line-width': meters(BAND_M * 2), 'line-blur': meters(BAND_M * 0.5), 'line-opacity': ['get', 'bo'] } });
  for (const side of [1, -1]) map.addLayer({ id: `alley-band-edge${side}`, type: 'line', source: 'alleys', filter: ['all', isLine, ['has', 'be']], layout: { 'line-join': 'round' },
    paint: { 'line-color': ['get', 'bc'], 'line-width': 1.6, 'line-offset': meters(BAND_M * side), 'line-opacity': ['get', 'be'], 'line-dasharray': [2, 2] } });
  map.addLayer({ id: 'alley-glow', type: 'line', source: 'alleys', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': color, 'line-width': 7, 'line-blur': 6, 'line-opacity': ['*', ['get', 'lo'], 0.35] } });
  map.addLayer({ id: 'alley-line', type: 'line', source: 'alleys', layout: { 'line-join': 'round', 'line-cap': 'round' }, filter: ['!', ['has', 'dash']], paint: { 'line-color': color, 'line-width': width, 'line-opacity': ['get', 'lo'] } });
  map.addLayer({ id: 'alley-line-long', type: 'line', source: 'alleys', filter: ['==', ['get', 'dash'], 'long'], paint: { 'line-color': color, 'line-width': width, 'line-opacity': ['get', 'lo'], 'line-dasharray': [3, 3] } });
  map.addLayer({ id: 'alley-line-dot', type: 'line', source: 'alleys', filter: ['==', ['get', 'dash'], 'dot'], paint: { 'line-color': color, 'line-width': width, 'line-opacity': ['get', 'lo'], 'line-dasharray': [1, 3] } });
  // 길 위의 테이블 자리: 번지는 가게 불빛과 달리 테두리가 또렷한 점
  map.addLayer({ id: 'alley-spot', type: 'circle', source: 'alleys', minzoom: 14, filter: ['==', ['geometry-type'], 'Point'], paint: {
    'circle-color': ['coalesce', ['get', 'sc'], '#FFF4E2'], 'circle-opacity': ['get', 'so'], 'circle-stroke-color': P.spotLine, 'circle-stroke-opacity': ['get', 'so'],
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 14, 1.4, 16, 3, 18, 6], 'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 14, 0.5, 17, 1.5] } });
}

function circleRing(lng, lat, m) {
  const r = Array.from({ length: 32 }, (_, i) => { const t = (i / 32) * Math.PI * 2; return [lng + (Math.cos(t) * m) / 88200, lat + (Math.sin(t) * m) / 111000]; });
  return [...r, r[0]];
}

// look(a) → { fo, lo, fc?, lc?, lw?, dash? } : 골목마다 칠할 모양
// 골목 경계의 모서리를 살짝 둥글린다 (반지름 약 r미터, 변이 짧으면 변 길이의 1/3까지만)
function roundRing(ring, r = 18) {
  const pts = ring.length > 1 && ring[0][0] === ring[ring.length - 1][0] && ring[0][1] === ring[ring.length - 1][1] ? ring.slice(0, -1) : ring.slice();
  const n = pts.length; if (n < 3) return ring;
  const KX = 88200, KY = 111000, out = [];
  const toward = (p, q, d) => { const dx = (q[0] - p[0]) * KX, dy = (q[1] - p[1]) * KY, len = Math.hypot(dx, dy) || 1, t = Math.min(d, len / 3) / len; return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; };
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = toward(p, pts[(i + n - 1) % n], r), b = toward(p, pts[(i + 1) % n], r);
    for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; out.push([u * u * a[0] + 2 * u * t * p[0] + t * t * b[0], u * u * a[1] + 2 * u * t * p[1] + t * t * b[1]]); }
  }
  out.push(out[0]);
  return out;
}
// 길 자료(streets.json)가 있는 골목은 구역을 아주 옅게만 두고 고른 길을 선으로, 시범 골목은 테이블 수만큼 자리를 점으로 그린다
export function alleyFeatures(AL, alleys, look) {
  return {
    type: 'FeatureCollection',
    features: alleys.flatMap((a) => {
      const g = AL?.alleys.find((x) => x.id === a.id);
      const rings = g && g.rings ? g.rings.map((r) => roundRing(r)) : [circleRing(a.lng, a.lat, 150)];
      const props = { id: a.id, ...look(a) };
      for (const k of Object.keys(props)) if (props[k] == null) delete props[k];
      const area = (p) => ({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: rings.map((r) => [r]) }, properties: p });
      const s = AL?.streets?.[a.id];
      if (!s) return [area(props)];
      const spots = a.role === 'pilot' ? s.spots.slice(0, a.tables || 0) : [];
      // 띠로 그리는 골목(bo 또는 be)은 가운데 선과 옅은 구역을 그리지 않는다. 자리 점은 띠 위에 그대로
      if (props.bo != null || props.be != null) return [
        { type: 'Feature', geometry: { type: 'LineString', coordinates: s.line }, properties: { ...props, lo: 0 } },
        ...spots.map((c) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { id: a.id, so: props.lo, ...(props.sc && { sc: props.sc }) } }))
      ];
      return [
        area({ ...props, fo: Math.min(props.fo, 0.03), lo: 0 }),
        { type: 'Feature', geometry: { type: 'LineString', coordinates: s.line }, properties: props.dash ? { ...props, lw: 3, dash: 'long' } : { ...props, lw: 4 } },   // 짧은 길은 성긴 점선이면 두 토막으로만 보인다
        ...spots.map((c) => ({ type: 'Feature', geometry: { type: 'Point', coordinates: c }, properties: { id: a.id, so: props.lo, ...(props.sc && { sc: props.sc }) } }))
      ];
    })
  };
}

// 지도 하나 만들기. ready()는 바탕과 불빛 층이 올라간 뒤에 풀린다
export function createBamMap(container, { L, lang = 'en', dim = 0.85, center = [127.0566, 37.5440], zoom = 14.9, attrib = 'top-right', theme = 'light' } = {}) {
  P = THEMES[theme] || THEMES.light;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const map = new MLMap({
    container, style: baseStyle(lang, P), center, zoom,
    minZoom: 9, maxZoom: 19,
    maxBounds: [[126.30, 37.05], [127.70, 38.05]],   // 서울 전역과 여유 (화면 밖으로 지도가 끊기지 않게)
    pixelRatio: Math.min(devicePixelRatio || 1, 2),
    attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
    fadeDuration: reduce ? 0 : 150, refreshExpiredTiles: false
  });
  map.touchZoomRotate.disableRotation();
  map.keyboard.disableRotation();
  map.addControl(new AttributionControl({ compact: true }), attrib);
  let lastAlleys = '', curDim = dim, curLang = lang, picked = null;
  // 지도 출처는 처음엔 접힌 ⓘ 아이콘으로 (누르면 펼쳐진다)
  // 지도가 출처를 새로 받을 때마다 다시 펼쳐지므로, 사용자가 직접 누르기 전까지는 계속 접어 둔다
  let attribByUser = false;
  container.addEventListener('click', (e) => { if (e.target.closest('.maplibregl-ctrl-attrib-button')) attribByUser = true; }, true);
  const foldAttrib = () => { if (!attribByUser) container.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'); };
  map.on('load', foldAttrib); map.on('idle', foldAttrib); map.on('resize', foldAttrib);
  const ready = new Promise((res) => map.on('load', () => { if (L) addLights(map, L, dim); addAlleys(map); res(map); }));
  const api = {
    map, ready, reduce,
    // 불빛은 한 번만 올린다 (지도를 만든 뒤에 자료가 와도 된다)
    // 확인된 영업 상태로 불빛을 다시 칠한다. states: 불빛 번호 → 1(영업 중) / 0(영업 종료). 없는 번호는 '모름'
    setOpen(L2, states) {
      ready.then(() => {
        const src = map.getSource('lights'); if (!src) return;
        const g = lightsGeo(L2);
        for (const f of g.features) {
          const s = states[f.id], p = f.properties;
          if (s === -1) { p.a = 0; p.o = 0; } else if (s === 1) { p.a = Math.max(p.a, 0.75); p.o = 0.9; } else if (s === 0) { p.a = 0.12; p.o = 0.05; } else { p.o *= 0.35; p.a *= 0.6; }
        }
        src.setData(g);
      });
    },
    addLights(L2) { ready.then(() => { if (!map.getSource('lights')) addLights(map, L2, curDim, !reduce); }); },
    // 내용이 같으면 아무것도 하지 않는다
    setAlleys(fc) { const s = JSON.stringify(fc); if (s === lastAlleys) return; lastAlleys = s; ready.then(() => map.getSource('alleys').setData(fc)); },
    setDim(d) {
      if (d === curDim) return; curDim = d;
      ready.then(() => {
        if (!map.getLayer('glow')) return;
        map.setPaintProperty('glow', 'circle-opacity', ['*', ['get', 'o'], d * 0.9 * P.k]);
        map.setPaintProperty('core', 'circle-opacity', ['*', ['get', 'o'], d * P.k]);
        map.setPaintProperty('haze', 'heatmap-opacity', ['interpolate', ['linear'], ['zoom'], 13, 0.9 * d, 16, 0.5 * d, 17, 0]);
      });
    },
    setLang(l) {
      if (l === curLang) return; curLang = l;
      ready.then(() => { for (const id of ['water-name', 'road-name', 'place', 'poi']) map.setLayoutProperty(id, 'text-field', nameExpr(l)); });
    },
    fit(points, padding, maxZoom = 17.2) {
      const b = new LngLatBounds(points[0], points[0]);
      points.forEach((p) => b.extend(p));
      // 여백이 지도보다 크면 맞추기가 통째로 실패한다. 남는 칸이 최소 40%는 되게 여백을 비율대로 줄인다
      const c = map.getContainer(), W = c.clientWidth, H = c.clientHeight, pd = { ...padding };
      const fitAxis = (a, z, size) => { const sum = pd[a] + pd[z], max = size * 0.6; if (sum > max && sum > 0) { pd[a] *= max / sum; pd[z] *= max / sum; } };
      fitAxis('top', 'bottom', H); fitAxis('left', 'right', W);
      map.fitBounds(b, { padding: pd, maxZoom, duration: reduce ? 0 : 900 });
    },
    // 누른 자리의 불빛들 (손가락 크기만큼 넉넉히). 같은 건물처럼 한 점에 겹친 불빛은 함께 돌려준다. 없으면 []
    pickLights(point, r = 16) {
      if (!map.getLayer('glow')) return [];
      const fs = map.queryRenderedFeatures([[point.x - r, point.y - r], [point.x + r, point.y + r]], { layers: ['glow'] });
      const seen = new Set();
      const all = fs.filter((f) => !seen.has(f.id) && seen.add(f.id)).map((f) => { const p = map.project(f.geometry.coordinates); return { i: f.id, lngLat: f.geometry.coordinates, a: f.properties.a, d: Math.hypot(p.x - point.x, p.y - point.y) }; }).sort((x, y) => x.d - y.d);
      return all.length ? all.filter((x) => x.d <= all[0].d + 3) : [];
    },
    setPicked(i) {
      if (picked != null) map.setFeatureState({ source: 'lights', id: picked }, { sel: false });
      picked = i;
      if (i != null && map.getSource('lights')) map.setFeatureState({ source: 'lights', id: i }, { sel: true });
    },
    ease(lng, lat, zoom, padding) { map.easeTo({ center: [lng, lat], zoom, padding, duration: reduce ? 0 : 700 }); }
  };
  return api;
}
