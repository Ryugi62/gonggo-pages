// 12/24 r1 — 모음 사이트가 한글을 영어 자판 그대로 실은 글(「rydbrqn. qntksrhkddurtl」 → 「교육부. 부산광역시」)을 한글로 되돌린다.
// 영어 이름(FHFP 같은 한 낱말)을 건드리지 않게: 한글이 하나도 없고, 영문 낱말이 둘 이상이며, 낱말마다 빈틈없이 한글 글자로 맞아떨어질 때만 바꾼다.
const KEY: Record<string, string> = { r: 'ㄱ', R: 'ㄲ', s: 'ㄴ', e: 'ㄷ', E: 'ㄸ', f: 'ㄹ', a: 'ㅁ', q: 'ㅂ', Q: 'ㅃ', t: 'ㅅ', T: 'ㅆ', d: 'ㅇ', w: 'ㅈ', W: 'ㅉ', c: 'ㅊ', z: 'ㅋ', x: 'ㅌ', v: 'ㅍ', g: 'ㅎ', k: 'ㅏ', o: 'ㅐ', i: 'ㅑ', O: 'ㅒ', j: 'ㅓ', p: 'ㅔ', u: 'ㅕ', P: 'ㅖ', h: 'ㅗ', y: 'ㅛ', n: 'ㅜ', b: 'ㅠ', m: 'ㅡ', l: 'ㅣ' };
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ';
const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const VV: Record<string, string> = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ' };
const CC: Record<string, string> = { ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' };
const isV = (x: string | undefined) => x !== undefined && JUNG.includes(x);

function word(w: string): string | null {
  const j = [...w].map((c) => KEY[c]);
  if (j.some((x) => !x)) return null;
  let out = '', i = 0;
  while (i < j.length) {
    const c = j[i++]!;
    if (!CHO.includes(c) || !isV(j[i])) return null;
    let v = j[i++]!;
    if (VV[v + j[i]]) v = VV[v + j[i++]]!;
    let t = '';
    if (i < j.length && !isV(j[i]) && !isV(j[i + 1])) {
      t = j[i++]!;
      if (i < j.length && CC[t + j[i]] && !isV(j[i + 1])) t = CC[t + j[i++]]!;
      if (!JONG.includes(t)) return null;
    }
    out += String.fromCharCode(0xac00 + (CHO.indexOf(c) * 21 + JUNG.indexOf(v)) * 28 + JONG.indexOf(t));
  }
  return out;
}

export function undoTypedKorean(s: string): string {
  if (/[가-힣ㄱ-ㅣ]/.test(s)) return s;
  const words = s.match(/[A-Za-z]+/g) ?? [];
  if (words.length < 2) return s;
  let ok = true;
  const out = s.replace(/[A-Za-z]+/g, (w) => { const k = word(w); if (k === null) ok = false; return k ?? w; });
  // 자판을 잘못 둔 채 친 글이라 쉼표 자리에 마침표가 들어간 것도 같이 고친다(「교육부. 부산광역시」)
  return ok ? out.replace(/([가-힣])\. (?=[가-힣])/g, '$1, ') : s;
}
