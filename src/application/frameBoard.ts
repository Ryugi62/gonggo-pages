// SPEC §52 빈칸 1 — 준비 틀 채점표 화면 모델. 판단·문장은 공용 core(buildPrepFrame), 여기는 화면 줄과 kit 붙이기만.
// 원문 인용은 「원문 인용」 배지 + 출처 링크, 없는 칸은 지어내지 않고 「원문에 없음」·「공개 안 됨」.
import { evaluationOf, NOT_IN_SOURCE, JUDGES_NOT_PUBLIC, parseKit, weightCoverage, splitJudges, type JudgePerson, type KitQuotes, type Listing, type PrepFrame, type QuoteLines } from '@gonggokok/core';

export { evaluationOf, publicSource, quoteParts, foldedCount, type QuoteLines, type QuotePart } from '@gonggokok/core';   // 나누는 규칙은 앱과 같은 공용 하나(§118)

export const BADGE_QUOTE = '원문 인용';
export const BADGE_USUAL = '보통 보는 기준 · 공식 아님';

/** 하단 고정 면책(화면 한 줄, 해요체) — 대필하지 않는다는 뜻은 같고, 복사 글(toAiPrompt)의 core 문장은 그대로 */
export const NO_GHOSTWRITING_BAR = '원고는 대신 쓰지 않아요.';
/** core 상수(메모체)를 화면 문장(해요체)으로 — 표시층에서만 바꾼다 */
export const shownText = (t: string): string => (t === NOT_IN_SOURCE ? '원문에 없어요' : t === JUDGES_NOT_PUBLIC ? '공개하지 않았어요' : t);
/** 점검표 하나 — 채점표 항목 뒤에 제출 전 항목, 같은 글·겹치는 줄은 한 번만 */
export const mergedChecks = (scorecard: string[], checklist: string[]): string[] => [...new Set([...scorecard, ...dropRepeatedCheck(checklist)])];
/** 점검표 첫 줄의 「아래 항목은 보통 보는 기준…」은 체크할 일이 아니라 안내 — 항목에서 빼 소제목 아래 한 줄로 */
export function scorecardNotice(sc: string[]): { notice: string | null; items: string[] } {
  const i = sc.findIndex((t) => /^아래 항목은 보통 보는 기준/.test(t));
  return i < 0 ? { notice: null, items: sc } : { notice: sc[i], items: sc.filter((_, k) => k !== i) };
}
export const ENGLISH_NOTE = '영어 원문이에요 · 번역 없이 그대로 보여 드려요';   // 독립 앱과 같은 문구
export const CONTINUE_LABEL = '원문에서 이어 보기';
/** 한글이 하나도 없으면 영어 원문 */
export const isEnglishQuote = (t: string): boolean => !/[가-힣]/.test(t);
/** 말줄임으로 끝나면 잘린 인용 — 원문으로 이어 보게 한다 */
export const isCutQuote = (t: string): boolean => /(…|\.\.\.)\s*$/.test(t);
/** 제출 전 점검표에서 채점표로 점검과 겹치는 줄(증거 1개 이상)을 뺀다 */
export const dropRepeatedCheck = (items: string[]): string[] => items.filter((t) => !/^평가항목마다 증거가/.test(t));

/** 「더 보기」 안 절 — 원문이 없는 절은 「원문에 없어요」만 남으니 절째 숨긴다(주최 이름이 있으면 목적 절은 이름만 보인다, 6회차 r1) */
export const moreSections = (b: { purpose: { badge: string | null; organizer: string | null }; judges: { badge: string | null } }): { purpose: boolean; judges: boolean } =>
  ({ purpose: !!b.purpose.badge || !!b.purpose.organizer, judges: !!b.judges.badge });

/** §119 초안 제목이 모두 원문 인용 안에 있는가 — 글자와 숫자만 견준다 */
export function headingsInQuote(quote: string, headings: readonly string[]): boolean {
  const solid = (s: string) => s.replace(/[^\p{L}\p{N}]/gu, '').toLowerCase(), q = solid(quote);
  return headings.every((h) => q.includes(solid(h)));
}

export interface QuoteRow { badge: string | null; text: string; sourceUrl: string | null; english?: boolean; cut?: boolean }
export interface FrameBoard {
  criteria: { official: boolean; badge: string; quote: string | null; sourceUrl: string; sub: string; english: boolean; cut: boolean; weightNote: string | null };
  purpose: QuoteRow & { organizer: string | null };
  judges: QuoteRow & { people: JudgePerson[] | null };
  scorecard: string[];
}

/** 「원문 없음」「언급 없음」 같은 빈 표시와 너무 짧은 글은 인용으로 보이지 않는다. 사이트 단추 글은 공용 criteriaOnly가 먼저 뺀다(§121) */
const EMPTY_MARK = /^(?:원문\s*(?:에\s*)?없|언급\s*없|없음|미기재|미열람|미확인|확인\s*불가|해당\s*없|못\s*읽|-)/;
const usableQuote = (q: string | null): string | null => (q && q.trim().length >= 8 && !EMPTY_MARK.test(q.trim()) ? q : null);

export function frameBoard(f: PrepFrame, organizer: string | null): FrameBoard {
  const official = f.source === '공식';
  const cq = usableQuote(f.criteriaQuote);
  const quoted = !official && !!cq;
  return {
    criteria: {
      official,
      badge: cq ? evaluationOf(f)[0]?.label ?? BADGE_USUAL : BADGE_USUAL,
      quote: cq,
      sourceUrl: f.kitSource || f.url,
      english: !!cq && !!evaluationOf(f)[0]?.literal && isEnglishQuote(cq),
      cut: !!cq && !!evaluationOf(f)[0]?.literal && isCutQuote(cq),
      weightNote: weightCoverage(f.criteria).note,
      sub: official ? (f.criteria.some((c) => c.weight !== null) ? '배점이 큰 항목부터 준비해요.' : '') :   // 배점이 없는 공고에 배점을 말하지 않는다
         quoted ? '아래 항목은 보통 보는 기준으로 정리했어요.' : '원문에 평가항목이 없어 이 분류에서 보통 보는 기준으로 짰어요. 원문을 꼭 확인해 주세요.',
    },
    purpose: { badge: f.purpose.fromSource ? BADGE_QUOTE : null, text: shownText(f.purpose.text), sourceUrl: f.purpose.fromSource ? f.purposeSource : null, english: f.purpose.fromSource && isEnglishQuote(f.purpose.text), cut: f.purpose.fromSource && isCutQuote(f.purpose.text), organizer: f.purpose.fromSource ? null : organizer },
    judges: { badge: f.judges.fromSource ? BADGE_QUOTE : null, text: shownText(f.judges.text), sourceUrl: f.judges.fromSource ? f.judgesSource : null, english: f.judges.fromSource && isEnglishQuote(f.judges.text), cut: f.judges.fromSource && isCutQuote(f.judges.text), people: f.judges.fromSource ? splitJudges(f.judges.text) : null },
    scorecard: f.scorecard,
  };
}

/** 종이의 항목 위 한 줄(§126) — 인용이 있을 때만. 없으면 같은 안내가 평가항목 칸에 있다 */
export const itemsLine = (c: FrameBoard['criteria']): string | null => (c.quote && c.sub ? c.sub : null);

/** 빌드 때 읽은 data/kit.json({slug: KitQuotes})을 공고에 붙인다 — 형식이 어긋난 항목·없는 공고는 건너뛴다 */
export function attachKit(pool: Listing[], kit: Record<string, unknown>): Listing[] {
  return pool.map((l) => {
    const k = parseKit(kit[l.slug]);
    return k ? { ...l, kit: k } : l;
  });
}

/** 공고 상세 JSON(/app-data/g/<slug>.json)에 이미 실린 그 공고 인용만 — 전체 묶음을 받지 않는다 */
export function kitOfDetail(doc: unknown, slug: string): Record<string, unknown> {
  const d = doc as { slug?: unknown; raw?: { kit?: unknown } } | null;
  return d?.slug === slug && d.raw?.kit ? { [slug]: d.raw.kit } : {};
}

/** §118 같은 파일에 실린 나눈 심사 기준 줄 — parseKit이 모르는 칸이라 따로 읽는다 */
export function kitLinesOf(doc: unknown, slug: string): QuoteLines | null {
  const d = doc as { slug?: unknown; raw?: { kit?: { criteriaQuote?: unknown; criteriaLines?: unknown } } } | null;
  const k = d?.slug === slug ? d.raw?.kit : undefined;
  return typeof k?.criteriaQuote === 'string' && Array.isArray(k.criteriaLines) && k.criteriaLines.every((l) => typeof l === 'string') ? { q: k.criteriaQuote, lines: k.criteriaLines as string[] } : null;
}

/** 공개용 kit — 열린 공고 slug 중 인용이 하나라도 있는 것만 (원문에 없는 칸을 지어내지 않는다) */
export function kitFor(kit: Record<string, KitQuotes>, openSlugs: string[]): Record<string, KitQuotes> {
  const out: Record<string, KitQuotes> = {};
  for (const s of openSlugs) {
    const k = parseKit(kit[s]);
    if (k && (k.brief || k.criteriaQuote || k.purposeQuote || k.judgesQuote || k.criteriaVerified || k.aiBanQuote)) out[s] = k;
  }
  return out;
}
