// 돈을 빌려 주는 공고(12/26 부산 10차 자금지원) — 원문(공고 내용·자격·조항·심사)에 빌려 주는 말이 있는 공고. 순수.
// core Listing.lending의 재료. 판정(글 안 받는 공고인지)은 core notWritingSupport 한 곳이 이름과 함께 본다.
import { lendingText } from '@gonggokok/core';
import type { PublicListing } from './listing.ts';

type Src = Pick<PublicListing, 'slug' | 'url' | 'eligibilityQuote'> & { clauses?: readonly { quote: string }[] | null };

/** 원문 글에 빌려 주는 말이 있는 공고 slug */
export function lendingSlugs(listings: readonly Src[], bodyOf: (url: string) => readonly string[], judgingOf: (slug: string) => string | null | undefined): Set<string> {
  const out = new Set<string>();
  for (const l of listings) {
    const text = [...bodyOf(l.url), l.eligibilityQuote, ...(l.clauses ?? []).map((c) => c.quote), judgingOf(l.slug)].filter(Boolean).join('\n');
    if (lendingText(text)) out.add(l.slug);
  }
  return out;
}
