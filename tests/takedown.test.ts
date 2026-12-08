import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { mergeListings } from '../src/application/mergeListings.ts';
import { isTakenDown, type TakedownEntry } from '../src/domain/takedown.ts';

// SPEC §56 — 게시 종료 목록
const mk = (slug: string, extra: Record<string, unknown> = {}) => ({
  slug, name: slug, category: '대외활동', kind: '기타', deadline: '2026-12-02', deadlineTime: null, rolling: false,
  url: `https://x.test/${slug}`, organizer: null, prize: null, eligibilityQuote: null, tags: [],
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', ...extra,
}) as any;

describe('AC-56 게시 종료 목록', () => {
  const prev = [mk('keep'), mk('gone-url'), mk('gone-slug'), mk('gone-name', { name: '내려 주세요 공모' })];
  const fresh = [mk('re-collected', { url: 'https://x.test/gone-url/#top' }), mk('new-addr', { name: ' 내려 주세요 공모 ', url: 'https://y.test/1' })];
  const list: TakedownEntry[] = [{ url: 'https://x.test/gone-url' }, { slug: 'gone-slug' }, { name: '내려 주세요 공모' }];
  const out = mergeListings(prev, fresh, list);
  it('AC-56-1 원문 주소가 같으면 옛·새 목록 모두 0건', () => {
    expect(out.find((l) => l.url.includes('gone-url'))).toBeUndefined();
  });
  it('AC-56-2 slug·이름 일치도 0건(다른 주소로 다시 수집돼도)', () => {
    expect(out.map((l) => l.slug).sort()).toEqual(['keep']);
  });
  it('AC-56-3 빈 목록이면 목록 없을 때와 같다', () => {
    expect(mergeListings(prev, fresh, [])).toEqual(mergeListings(prev, fresh));
  });
  it('isTakenDown — 목록 밖 공고는 안 걸린다', () => {
    expect(isTakenDown(mk('keep'), list)).toBe(false);
  });
  it('AC-56-4 저장소 data/listings.json에 게시 종료 공고 0', () => {
    const tk = JSON.parse(readFileSync('data/takedown.json', 'utf8')) as TakedownEntry[];
    expect(tk.length).toBeGreaterThan(0);
    const listings = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings;
    expect(listings.filter((l: any) => isTakenDown(l, tk)).map((l: any) => l.slug)).toEqual([]);
  });
});
