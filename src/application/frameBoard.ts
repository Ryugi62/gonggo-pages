// SPEC §52 빈칸 1 — 준비 틀 채점표 화면 모델. 판단·문장은 공용 core(buildPrepFrame), 여기는 화면 줄과 kit 붙이기만.
// 원문 인용은 「원문 인용」 배지 + 출처 링크, 없는 칸은 지어내지 않고 「원문에 없음」·「공개 안 됨」.
import { parseKit, type KitQuotes, type Listing, type PrepFrame } from '@gonggokok/core';

export const BADGE_QUOTE = '원문 인용';
export const BADGE_USUAL = '보통 보는 기준 · 공식 아님';

export interface QuoteRow { badge: string | null; text: string; sourceUrl: string | null }
export interface FrameBoard {
  criteria: { official: boolean; badge: string; quote: string | null; sourceUrl: string; sub: string };
  purpose: QuoteRow & { organizer: string | null };
  judges: QuoteRow;
  scorecard: string[];
}

export function frameBoard(f: PrepFrame, organizer: string | null): FrameBoard {
  const official = f.source === '공식';
  const quoted = !official && !!f.criteriaQuote;
  return {
    criteria: {
      official,
      badge: official || quoted ? BADGE_QUOTE : BADGE_USUAL,
      quote: f.criteriaQuote,
      sourceUrl: f.kitSource || f.url,
      sub: official ? '배점이 큰 항목부터 준비해요.' : quoted ? '원문 평가 문장을 그대로 보여 드려요. 아래 항목은 보통 보는 기준으로 정리했어요.' : '원문에 평가항목이 없어 이 분류에서 보통 보는 기준으로 짰어요. 원문을 꼭 확인해 주세요.',
    },
    purpose: { badge: f.purpose.fromSource ? BADGE_QUOTE : null, text: f.purpose.text, sourceUrl: f.purpose.fromSource ? f.kitSource : null, organizer: f.purpose.fromSource ? null : organizer },
    judges: { badge: f.judges.fromSource ? BADGE_QUOTE : null, text: f.judges.text, sourceUrl: f.judges.fromSource ? f.kitSource : null },
    scorecard: f.scorecard,
  };
}

/** 빌드 때 읽은 data/kit.json({slug: KitQuotes})을 공고에 붙인다 — 형식이 어긋난 항목·없는 공고는 건너뛴다 */
export function attachKit(pool: Listing[], kit: Record<string, unknown>): Listing[] {
  return pool.map((l) => {
    const k = parseKit(kit[l.slug]);
    return k ? { ...l, kit: k } : l;
  });
}

/** 공개용 kit — 열린 공고 slug 중 인용이 하나라도 있는 것만 (원문에 없는 칸을 지어내지 않는다) */
export function kitFor(kit: Record<string, KitQuotes>, openSlugs: string[]): Record<string, KitQuotes> {
  const out: Record<string, KitQuotes> = {};
  for (const s of openSlugs) {
    const k = parseKit(kit[s]);
    if (k && (k.criteriaQuote || k.purposeQuote || k.judgesQuote)) out[s] = k;
  }
  return out;
}
