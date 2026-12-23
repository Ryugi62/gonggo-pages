// 주최 글에 더 이른 마감이 따로 적힌 공고(12/23) — 신청이 먼저 닫히거나 꼭 내야 하는 과제가 먼저 끝난다
import { describe, it, expect } from 'vitest';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { withTrack } from '../src/domain/tracks.ts';

const all = readListings('data/listings.json').listings;
const tracks = readDeadlineTracks();
const of = (slug: string) => all.find((l) => l.slug === slug)!;

describe('더 이른 마감을 맨 위에', () => {
  it.each([
    ['yesm-memesis-meme-making-09fc2c31', '2027-01-10'],
    ['yesm-pa-writo-essay-writing-competition-2dae3f5c', '2026-12-31'],
    ['yesm-fiscal-pix-photography-competition-cd12374d', '2027-01-23'],
  ])('%s 는 %s', (slug, d) => expect(of(slug).deadline).toBe(d));
  it('Tech Eximius는 12/25 필수 과제가 먼저, 그 뒤 프로젝트 제출', () => {
    const l = of('tech-eximius-3-0-0047b3cd'), at = (t: string) => withTrack(l, tracks.get(l.url), t);
    expect(at('2026-12-23')).toMatchObject({ deadline: '2026-12-25', track: '필수 과제' });
    expect(at('2026-12-26')).toMatchObject({ deadline: '2027-01-24', track: '과제 낸 팀 제출' });
  });
});
