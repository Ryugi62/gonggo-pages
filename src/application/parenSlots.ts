// 상세 제목 아래 — 제목에서 뗀 꼬리표 [ ]와 뒤쪽 괄호 ( ) 속 말을 제자리에(12/25 정한 모양, 정한모양-괄호속말-2026-12-25.md)
// 차례: 제목 → 회색 줄(사업 이름·지역) → 주최 줄(회사 이름, 주최 칸이 빌 때만) → 정보 줄의 혜택(돈). 마감·접수 사이트·우리 메모·이미 보이는 말은 안 보인다.
// 화면에만 쓴다. 자료의 주최 칸과 탭·공유 제목은 안 바꾼다.
import { titleNameFull } from '@gonggokok/core';
import { displayTitle } from '../domain/displayText.ts';
import { subtitleOf } from './detailFit.ts';

export interface ParenSlots {
  /** 제목 아래 회색 줄 — 없으면 null */
  gray: string | null;
  /** 주최 줄 — 자료의 주최 칸, 비었으면 뗀 회사 이름 */
  org: string | null;
  /** 정보 줄 하나 [이름, 값] — 이름은 혜택 또는 상금 */
  gain: [string, string] | null;
  /** 정보 줄 모집 값 — 뗀 말이 사람이나 팀 수뿐일 때(30명, 선착순 100명). 없으면 null */
  count: string | null;
  /** 괄호가 제목 가운데였던 쪽 — 회색 줄은 원래 이름 통째(gray에 담김) */
  mid: boolean;
}

const sq = (s: string): string => s.replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase();
const REGION_ONE = '(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)';
const REGION = new RegExp(`^(?:전남광주|${REGION_ONE})(?:[ㆍ·]${REGION_ONE})*$`);
const DUE = /\bD-\s?(?:\d+|day)\b|~\s*\d|\d{1,2}\s*[/.]\s*\d{1,2}(?!\d)|\d{4}-\d\d-\d\d|마감|까지\s*$|\d+일\s*\d+시|상시|수시|롤링|추가 ?모집/;
const ORG = /주식회사|\(주\)|㈜|\(사\)|\(재\)|\(유\)|^[가-힣·\s]+\([A-Z]{2,6}\)$/;
const PLACE = /^(?:unstop|devpost|devfolio|dorahacks|kaggle|herox|hackquest|hackster\.?io|drivendata|innocentive|agorize)$/i;
const MONEY = /[$€£]\s?\d|\d\s?(?:천|백)?\s?(?:만|억)?\s?원|USDG?\b/;
const GOOD = /상금|활동비|최대|투자|그랜트|\d등|월\s?\d|건별|팀당|[$€£]/;
const BAD = /참가비|자부담|시즌/;
const MEMO = /\d+개(?:\s|$)|경쟁/;
const HIDDEN_TAG = /중앙부처|수정|공고\s*상태/;
/** 사람이나 팀 수만인 말(7-1번) — 앞에 회차·선착순·총·최대·약, 끝에 내외·이내·모집 */
const COUNT = /^(?:\d+차\s*)?(?:(?:선착순|총|최대|약)\s*)*([\d,]+|[○OoXx〇]+)\s*(?:명|팀)(?:\s*(?:내외|이내|모집))*$/;
const cash = (p: string): boolean => MONEY.test(p) && GOOD.test(p) && !BAD.test(p);

/** 맨 바깥 괄호 묶음 속 말 — 안 닫힌 꼬리는 끝까지 한 묶음, 안에 연 괄호가 있으면 닫아 준다 */
function outer(n: string): string[] {
  const o: string[] = []; let d = 0; let st = 0;
  for (let i = 0; i < n.length; i++) {
    const c = n[i];
    if (c === '(' || c === '（') { if (!d++) st = i + 1; }
    else if ((c === ')' || c === '）') && d && !--d) o.push(n.slice(st, i));
  }
  if (d) { const t = n.slice(st); o.push(t + (t.includes('(') ? ')' : '')); }
  return o;
}
/** 괄호 속을 쉼표+빈칸, 빈칸+가운뎃점+빈칸에서 나눈다(안쪽 괄호는 안 나눔) */
function parts(s: string): string[] {
  const o: string[] = []; let d = 0; let b = '';
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '(') d++;
    if (c === ')') d--;
    if (!d && (s.startsWith(', ', i) || s.startsWith(' · ', i))) { o.push(b); b = ''; i += s.startsWith(', ', i) ? 1 : 2; continue; }
    b += c;
  }
  o.push(b);
  return o.map((x) => x.trim()).filter(Boolean);
}
const LEAD_TAGS = /(?:^|[\]】]\s*)[[【]([^\]】]{1,30})[\]】](?=\s*\S)/g;
const stripLead = (n: string): string => n.replace(/^\s*[[【][^\]】]*[\]】]/, '');
/** 맨 앞 꼬리표 [ ]를 모두 뗀 이름 — 꼬리표 속 괄호는 꼬리표 쪽에서 읽는다(새싹(SeSAC) 강서 9기) */
const stripLeads = (n: string): string => n.replace(/^(?:\s*[[【][^\]】]*[\]】])+/, '');
/** 상금 줄 값 — 이름이 상금이니 값 앞의 상금 낱말과 끝 느낌표는 뗀다 */
const prizeValue = (v: string): string => v.replace(/^상금\s*[:：]?\s*/, '').replace(/[!！]+$/, '').trim();

export function parenSlots(name: string, organizer: string | null, prize: string | null): ParenSlots {
  const title = titleNameFull(name);
  const old = subtitleOf(title, displayTitle(name), organizer);
  const a = sq(title);
  // 괄호가 제목 가운데였던 쪽 — 자리를 잃으면 뜻이 안 통해 원래 이름을 통째로 둔다
  if (!sq(name).includes(a) || (old && !sq(stripLead(name)).startsWith(a))) return { gray: old, org: organizer, gain: null, count: null, mid: true };

  let org = organizer;
  const gain: string[] = []; const gray: string[] = []; const lead: string[] = []; const count: string[] = [];
  /** 사람 수면 모집 줄로(0명·숫자 없는 명은 안 보임) — 맞으면 true */
  const takeCount = (p: string): boolean => { const m = COUNT.exec(p); if (!m) return false; if (/[1-9]/.test(m[1])) count.push(p); return true; };
  const ps = outer(stripLeads(name)).flatMap(parts);
  if (!org) { const o = ps.filter((p) => ORG.test(p) && !DUE.test(p)); if (o.length) org = o.join(', '); }
  const known = (p: string): boolean => { const q = sq(p); return q.length < 2 || a.includes(q) || (!!org && (sq(org).includes(q) || q.includes(sq(org)))); };
  const hangul = /[가-힣]/.test(title);
  for (const p of ps) {
    if (cash(p)) { gain.push(p); continue; }
    if (DUE.test(p) || PLACE.test(p) || MEMO.test(p) || known(p)) continue;
    if (hangul && !/[가-힣]/.test(p) && p.length > 40) continue;
    if (takeCount(p)) continue;
    const t = p.replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, '').trim();
    if (t) gray.push(t);
  }
  for (const m of name.matchAll(LEAD_TAGS)) {
    const q = m[1].split('/').map((x) => x.trim());
    // 가/나 꼴 꼬리표에서 하나가 새 주최와 같으면 나머지도 주최 줄에(서울경제진흥원(SBA), 마이온컴퍼니)
    if (org && !organizer && q.length > 1 && q.some(known)) { org = [org, ...q.filter((x) => !known(x))].join(', '); continue; }
    for (const t of q) {
      if (cash(t)) { gain.push(t); continue; }
      if (!t.replace(HIDDEN_TAG, '').trim() || DUE.test(t) || known(t)) continue;
      if (takeCount(t)) continue;
      lead.push(t);
    }
  }
  // 같은 말은 한 번만: 다른 말에 통째로 든 말은 뺀다(지역 꼬리표는 그대로 — 강원 · 강원 가상융합산업 혁신센터)
  const all = [...lead, ...gray];
  const dup = (x: string, i: number): boolean => { const q = sq(x); return !!q && all.some((y, j) => j !== i && (sq(y) === q ? j < i : sq(y).includes(q))); };
  const keep = (x: string, i: number): boolean => REGION.test(x) || !dup(x, i);
  const leadK = lead.filter((x, i) => keep(x, i));
  const grayK = gray.filter((x, i) => keep(x, lead.length + i));
  const words = [...new Set([...leadK.filter((x) => REGION.test(x)), ...leadK.filter((x) => !REGION.test(x)), ...(grayK.length ? [grayK.join(', ')] : [])])];
  const prizeLike = gain.some((x) => /상금|\d등/.test(x));
  return {
    gray: words.join(' · ') || null,
    org,
    gain: gain.length && !(prize?.trim() && prizeLike) ? (prizeLike ? ['상금', gain.map(prizeValue).join(', ')] : ['혜택', gain.join(', ')]) : null,
    count: count.length ? [...new Set(count)].join(', ') : null,
    mid: false,
  };
}
