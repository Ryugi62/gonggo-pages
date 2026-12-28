import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { mergeListings } from '../src/application/mergeListings.ts';
import { readDeadlineFixes, readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';

// SPEC §56 AC-56-5·6
const listings = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as any[];
const EMPTY = /^[^\p{L}\p{N}]*(?:n\s*\/?\s*a|none|null|undefined|untitled|tbd|tba|nan|nill?|제목 ?없음|무제)?[^\p{L}\p{N}]*$/iu;
describe('이름 없는 공고', () => {
  it('AC-56-5 제목이 비었거나 N/A인 공고 0', () => {
    expect(EMPTY.test('N/A')).toBe(true); expect(EMPTY.test('도란도란')).toBe(false);
    expect(listings.filter((l) => EMPTY.test(l.name)).map((l) => l.slug)).toEqual([]);
  });
  it('AC-56-5 다른 주소의 N/A 공고가 새로 들어와도 싣지 않는다', () => {
    const tk = JSON.parse(readFileSync('data/takedown.json', 'utf8'));
    const na = { ...listings[0], slug: 'n-a-x', name: 'N/A', url: 'https://other.devpost.com/' };
    expect(mergeListings([], [na, listings[1]], tk).map((l) => l.slug)).toEqual([listings[1].slug]);
  });
});
describe('AC-56-6 주최가 신청 칸을 다시 늘린 공고(12/29)', () => {
  const fix = readDeadlineFixes('data/deadline-fix.jsonl'), tracks = readDeadlineTracks();
  it.each([['data-tales-detox-1875005', '03:29'], ['gyan-setu-1837448', '01:30']])('%s 은 12월 30일 %s까지', (k, time) => {
    const l = listings.find((x) => x.url.endsWith(k));
    expect([l.deadline, l.deadlineTime, fix.get(l.url)!.deadline, fix.get(l.url)!.time]).toEqual(['2026-12-30', time, '2026-12-30', time]);
    expect((tracks.get(l.url) ?? []).every((t) => t.deadline >= '2026-12-30')).toBe(true);
  });
});
