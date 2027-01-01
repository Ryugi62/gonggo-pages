// 12/26 정한모양-자금지원단추 — 돈을 빌려 주는 자금지원·융자·보증 공고는 글 안 받는 공고(core notWritingSupport)로, 상세·준비 화면·서버가 같은 판정.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildPrepFrame, draftGate, encodePool } from '@gonggokok/core';
import { buildPool, decodePool, toCoreListing } from '../src/application/startFlow.ts';
import { lendingSlugs } from '../src/domain/lending.ts';
import { readLending } from '../src/adapters/lendingStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, buildDay } from '../src/infrastructure/config.ts';
import { isOpen } from '../src/domain/freshness.ts';
import type { PublicListing } from '../src/domain/listing.ts';
import { startPool } from '../src/adapters/site/startPool.ts';
import { listings, lendSet } from '../src/adapters/site/data.ts';

const today = buildDay();
const all = readListings(LISTINGS_PATH).listings;
const prep = (() => { const f = JSON.parse(readFileSync('data/prep.json', 'utf8')); return f.items ?? f; })();
const lend = readLending(all);
const gateOf = (slug: string) => { const l = all.find((x) => x.slug === slug); if (!l) return 'gone'; const c = toCoreListing(l, prep[slug], lend.has(slug)); return draftGate(c, buildPrepFrame(c, today)); };

describe('빌려 주는 공고 = 요건 검토(12/26)', () => {
  it('원문 글에 융자·대출·이차보전·보증료가 있으면 빌려 주는 공고, 보조금 글은 아니다', () => {
    const l = (slug: string, eligibilityQuote: string | null) => ({ slug, url: `https://x/${slug}`, eligibilityQuote, clauses: [] }) as unknown as PublicListing;
    const s = lendingSlugs([l('a', null), l('b', '총 사업비의 50% 보조'), l('c', null)], (u) => (u.endsWith('/a') ? ['이차보전 2.0%'] : []), (slug) => (slug === 'c' ? '보증료 지원' : null));
    expect([...s].sort()).toEqual(['a', 'c']);
  });
  it('추천 자료(pool.json)를 거쳐도 빌려 주는 칸이 남는다 — 준비 화면이 상세와 같은 판정', () => {
    const pool = buildPool(all, prep, today, lend);
    expect(decodePool(encodePool(pool) as never).filter((x) => x.lending).map((x) => x.slug).sort()).toEqual(pool.filter((x) => x.lending).map((x) => x.slug).sort());
    // 실제 pool.json(웹이 15~17칸을 붙인 것) — 빌드가 쓰는 길 그대로
    const back = decodePool(startPool() as never);
    const want = new Set(listings.filter((l) => lendSet.has(l.slug)).map((l) => l.slug));
    expect(back.filter((x) => x.lending).map((x) => x.slug).sort()).toEqual(back.filter((x) => want.has(x.slug)).map((x) => x.slug).sort());
    expect(back.filter((x) => x.lending).length).toBeGreaterThan(0);
    const busan = all.find((x) => x.slug === '2026-10-1d36df10')!;
    if (isOpen(busan, today)) expect(back.find((x) => x.slug === busan.slug)?.lending).toBe(true); // 끝나면 추천 자료에서 빠진다
  });
  it('정한 글 1번 표: 빌려 주는 공고와 학자금 이자는 요건 검토, 함양 보조금은 초안 그대로', () => {
    for (const s of ['2026-10-1d36df10', '2026-a6b29193', '2026-b6504a2e', '2026-0ac24645', '2026-21fab56d', 'g-6f047736', '2026-41a35165', '2026-50946f8c', '2026-2-f9a9100b', 'g-3e6029b3']) {
      const g = gateOf(s);
      if (g !== 'gone') expect(g, s).toBe('not_writing');
    }
    const h = gateOf('2026-3-4a2c6cab');
    if (h !== 'gone') expect(h).toBeNull();
  });
});
