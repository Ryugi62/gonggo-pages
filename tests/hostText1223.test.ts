// 주최 글과 신청 칸의 날짜가 다르면 아직 안 지난 이른 날(12/23 검수: Data-Tales, Build Setu)
import { describe, it, expect } from 'vitest';
import { withTrack } from '../src/domain/tracks.ts';
import { deadlineEvents } from '../src/domain/ics.ts';
import { handDeadline } from './_handDeadline.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';

const all = readListings('data/listings.json').listings, tracks = readDeadlineTracks();
const get = (s: string) => all.find((l) => l.slug.startsWith(s))!;
describe('주최 글의 이른 마감', () => {
  it('Data-Tales는 주최가 신청 칸을 다시 열어, 글에 적힌 제출 날(인도 12/29 23:59)까지(12/29 다시 봄)', () => {
    const l = get('data-tales-'), at = withTrack(l, tracks.get(l.url), '2026-12-29');
    expect([at.deadline, at.deadlineTime]).toEqual([handDeadline(l.url, '2026-12-30'), '03:29']);
    expect(deadlineEvents(at, 'https://x.kr', '2026-12-29').map((e) => e.date)).toEqual(['2026-12-30']);
  });
  it('Nexus Ecoverse는 12/23 12:30에 닫힘', () => {
    expect(isOpen(get('nexus-ecoverse'), '2026-12-23', '12:29')).toBe(true);
    expect(isOpen(get('nexus-ecoverse'), '2026-12-23', '12:30')).toBe(false);
  });
});
