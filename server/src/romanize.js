// 가게 이름 로마자 표기. 외국인이 간판(한글)과 맞춰 볼 수 있게.
// 국어의 로마자 표기법(문화관광부 고시 제2000-8호)의 자모 표를 따르고, 받침+ㅇ 연음과 ㄹㄹ(ll)만 반영한다.
// 상호에 괄호로 영문 이름이 있으면 그것을 쓴다.
const I = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const V = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];
const F = ['', 'k', 'k', 'k', 'n', 'n', 'n', 't', 'l', 'k', 'm', 'l', 'l', 'l', 'p', 'l', 'm', 'p', 'p', 't', 't', 'ng', 't', 't', 'k', 't', 'p', 't'];
// 받침 뒤에 모음(ㅇ)이 오면 받침 소리를 다음 음절 첫소리로 넘긴다
const LIAISON = { 27: '', 1: 'g', 2: 'kk', 4: 'n', 7: 'd', 8: 'r', 16: 'm', 17: 'b', 19: 's', 20: 'ss', 22: 'j', 23: 'ch', 24: 'k', 25: 't', 26: 'p' };
const BRANDS = { '세븐일레븐': '7-Eleven', '이마트24': 'emart24', '지에스25': 'GS25', '씨유': 'CU', '스타벅스': 'Starbucks', '맥도날드': "McDonald's" };

function word(w) {
  const syl = [...w].map((ch) => {
    const c = ch.codePointAt(0) - 0xac00;
    return c >= 0 && c < 11172 ? { i: Math.floor(c / 588), v: Math.floor((c % 588) / 28), f: c % 28 } : { raw: ch };
  });
  let out = '';
  for (let k = 0; k < syl.length; k++) {
    const s = syl[k], n = syl[k + 1];
    if (s.raw != null) { out += s.raw; continue; }
    let ini = I[s.i];
    const prev = syl[k - 1];
    if (prev && prev.raw == null && prev.f && s.i === 11 && LIAISON[prev.f] != null) ini = LIAISON[prev.f];
    if (prev && prev.raw == null && (prev.f === 8 || prev.f === 4) && s.i === 5) ini = 'l'; // ㄹㄹ, ㄴㄹ → ll
    let fin = F[s.f];
    if (n && n.raw == null && s.f && n.i === 11 && LIAISON[s.f] != null) fin = '';
    if (n && n.raw == null && s.f === 4 && n.i === 5) fin = 'l';
    out += ini + V[s.v] + fin;
  }
  return out;
}

// 외래어 상호(콤팩트레코드바, 재즈엑스오버)는 표기법대로 옮기면 못 알아본다. 이런 이름은 로마자를 안 붙인다
const LOAN_SYL = /[브드트크프스즈르츠븐튼든]/;
const LOAN_WORD = /바|펍|와인|비어|커피|카페|레코드|컴퍼니|브루|키친|하우스|버거|피자|스시|라멘|치킨|그룹|팝업|베이커리|브런치|라운지|테라스|플레이스|클럽|재즈|오븐/;
export function looksLoan(n) { return LOAN_SYL.test(n) || LOAN_WORD.test(n); }

const cap = (w) => w.charAt(0).toUpperCase() + w.slice(1);

export function romanize(name) {
  const n = String(name || '').trim();
  const paren = n.match(/\(([^)]*[A-Za-z][^)]*)\)/);
  if (paren) return paren[1].trim();
  if (!/[가-힣]/.test(n)) return n;
  for (const [k, v] of Object.entries(BRANDS)) if (n.startsWith(k)) { const rest = n.slice(k.length).trim(); const r = rest && romanize(rest); return v + (r ? ' ' + r : ''); }
  if (looksLoan(n.replace(/\s*\S+점$/, ''))) return null;
  return n
    .replace(/\(팝업\)/g, ' pop-up')
    .split(/\s+/)
    .map((w) => {
      const branch = w.match(/^(.+)점$/);           // 성수점 → Seongsu
      if (branch && w.length <= 6) return cap(word(branch[1]));
      return /[가-힣]/.test(w) ? cap(word(w)) : w;
    })
    .join(' ');
}
