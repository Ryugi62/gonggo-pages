import { isClean } from './privacy.ts';
import { scrubQuote } from './quoteScrub.ts';
import { undoTypedKorean } from './typedKorean.ts';

// 원천 행의 자유 메모(note·why)에서 「공고 원문에서 따온 공개 사실」만 좁은 패턴으로 뽑는다(허용 목록 방식).
// 메모 본문을 통째로 옮기지 않는다 — 패턴에 안 맞으면 버린다.

const ELIG_LABEL = '(?:참가\\s*자격|지원\\s*자격|신청\\s*자격|응모\\s*자격|자격|응모\\s*대상|신청\\s*대상|지원\\s*대상|참가\\s*대상|모집\\s*대상|공모\\s*대상|대상)';
const ELIG_RE = new RegExp(`${ELIG_LABEL}\\s*[:：]?\\s*「((?:[^「」]|「[^「」]{0,200}」){2,800})」(?![가-힣][^·\\n「」]*」)`, 'g'); // 안쪽 「법 이름」까지 한 문장(12/22 — 안쪽 」에서 잘려 자격이 아닌 글이 실렸다)
/** 내부 메모로 쓴 「」(공고 원문이 아님) */
const INTERNAL_QUOTE_RE = /줄\s*없음|미판독|판독\s*전|Live page|[{}]|미기재|확인\s*필요|미확인|원문\s*없음|본문\s*없음|\.\.\.|…/;
const MAX_QUOTE = 800; // ELIG_RE가 읽는 길이와 같다(§120 — 300자에서 끊기면 뒤 조건이 사라졌다)

const squash = (s: string) => s.replace(/\s+/g, ' ').trim();

/** 너무 길면 마지막 문장 끝에서 멈춘다. 문장 끝이 앞쪽에만 있으면 낱말 사이에서 끊고 「…」로 드러낸다 */
function clip(s: string, max: number): string {
  if (s.length <= max) return s;
  const cut = s.slice(0, max), ends = [...cut.matchAll(/(?:[다요]\.|[.!?])(?=\s)/g)], end = ends.length ? ends.at(-1)!.index + ends.at(-1)![0].length : 0;
  if (end > max * 0.5) return cut.slice(0, end);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.6 ? cut.slice(0, sp) : cut).trim()}…`;
}

/** 안쪽 「가 닫히지 않은 채 끝난 인용 = 원문이 가운데서 잘린 글. 길이로 줄인 것(…)은 제외. 「자세한 지원대상 공고문 참조」뿐인 글도 답이 아니다 */
export const noAnswerQuote = (q: string): boolean => /^원문에\s*없음(?:\s*[(（].*)?$|^[^\p{L}\p{N}]*(?:신청|지원|모집|참가)\s*(?:대상|자격)$|\.(?:pdf|hwpx?|docx?|zip)\s*(?:바로보기|다운로드)?$/iu.test(q) || /^※?\s*(?:자세한|상세|세부|사업별|지원\s*대상)[^※]{0,40}공고문\s*참조$/.test(q) || !/…$/.test(q) && q.lastIndexOf('「') > q.lastIndexOf('」');
/** ☞ 하나로 두 칸이 붙은 글 — 앞이 인사말(「…바랍니다.」)이면 「소개 ☞ 자격」이라 뒤, 아니면 「자격 ☞ 지원 내용」이라 앞만 자격이다 */
export const eligSide = (q: string): string => {
  const i = q.indexOf('☞');
  if (i <= 0) return q;
  const before = q.slice(0, i).trim(), after = q.slice(i + 1).trim();
  return (/니다\.?$/.test(before) ? after : before) || q;
};

/** 자격 인용 후보 한 줄을 공개 가능한 꼴로: 공백 정리 → 내부 메모 흔적·금지 토큰 거름 → MAX_QUOTE를 넘으면 문장 끝까지만. 못 쓰면 null. */
export function sanitizeQuote(raw: string): string | null {
  const q0 = eligSide(squash(raw));
  const q = q0.length >= 2 ? scrubQuote(q0) ?? '' : q0; // 내부 분석 메모 문단은 버린다(SPEC §32)
  if (q.length < 2 || INTERNAL_QUOTE_RE.test(q) || !isClean(q) || noAnswerQuote(q)) return null;
  return clip(q, MAX_QUOTE);
}

export function extractEligibility(note: string): string | null {
  for (const m of note.matchAll(ELIG_RE)) {
    const q = sanitizeQuote(m[1]);
    if (q) return q;
  }
  return null;
}

export function extractOrganizer(note: string, why: string): string | null {
  const cands: string[] = [];
  for (const m of note.matchAll(/주최\s*[:：]\s*([^·\n「」\[\]|]{2,60}?)\s*(?=·|\n|\||$)/g)) cands.push(m[1]);
  for (const m of why.matchAll(/(?:주최|주관)\s*[:：]?\s+([^·\n「」\[\]|]{2,40}?)\s*(?=·|\n|\||$)/g)) cands.push(m[1]);
  for (const c of cands) {
    const o = squash(c).replace(/[,，]+$/, '').replace(/^([사재주유])\)/, '($1)');   // 모음 사이트가 앞 괄호를 떨군 법인 표시(사)내포 → (사)내포, 12/25)
    if (o.length < 2 || /^(?:-|n\/a|none|null|미노출|미표기|미상|없음|미기재|비공개)$/i.test(o) || /^\d+$/.test(o) || !isClean(o)) continue;
    return undoTypedKorean(o);
  }
  return null;
}

const KRW = '([\\d,.]+\\s*(?:억\\s*)?(?:[\\d,.]+\\s*)?만?\\s*원)';

export function extractPrize(why: string, note: string): string | null {
  for (const src of [why, note]) {
    let m = src.match(new RegExp(`시상\\s*규모\\s*(?:\\(총\\))?\\s*${KRW}`));
    if (m && nonZero(m[1])) return ok(`시상규모 ${tidyKrw(m[1].replace(/\s+/g, ''))}`);
    m = src.match(new RegExp(`총\\s*상금\\s*[:：]?\\s*${KRW}`));
    if (m && nonZero(m[1])) return ok(`총상금 ${tidyKrw(m[1].replace(/\s+/g, ''))}`);
    m = src.match(/\$\s?([\d,]+)\s*\+?\s*in (?:cash )?prizes/i);
    if (m && Number(m[1].replace(/,/g, '')) >= 100) return ok(`$${m[1]} 상금`);
  }
  return null;
}

const nonZero = (amt: string) => /[1-9]/.test(amt);

/** 「10000만원」처럼 만 단위가 1만을 넘는 금액 → 「1억원」·「1억 5,000만원」(원문 숫자 그대로 바꿔 읽기만) */
function tidyKrw(amt: string): string {
  const m = amt.match(/^([\d,]+)만원$/);
  if (!m) return amt;
  const man = Number(m[1].replace(/,/g, ''));
  if (!Number.isFinite(man) || man < 10000) return amt;
  const eok = Math.floor(man / 10000), rest = man % 10000;
  return rest ? `${eok}억 ${rest.toLocaleString('en-US')}만원` : `${eok}억원`;
}

function ok(s: string): string | null {
  return isClean(s) ? s : null;
}

/** 스크래핑 잔여물(「N새글」 등)을 걷어 낸 공고명 */
const NAMED: Record<string, string> = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
/** HTML 엔티티를 한 단계 푼다(원천에 이미 들어 있는 `&#034;` 등 — 화면에서 날것으로 보이지 않게). */
export function decodeEntities(s: string): string {
  return s.replace(/&(?:#(\d{1,6})|#x([0-9a-f]{1,5})|(lt|gt|amp|quot|apos));/gi, (_m, d, h, n) =>
    n ? NAMED[n.toLowerCase()] : String.fromCodePoint(d ? Number(d) : parseInt(h, 16)));
}

export function cleanName(name: string): string {
  return squash(decodeEntities(name).replace(/N?새글$/, '').replace(/\s*N$/, ''));
}
