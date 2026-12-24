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
  it('Data-Tales는 신청 12/25가 먼저, 제출 12/29도 일정에', () => {
    const l = get('data-tales-'), at = withTrack(l, tracks.get(l.url), '2026-12-23');
    expect(at).toMatchObject({ deadline: '2026-12-25', track: '신청' });
    expect(deadlineEvents(at, 'https://x.kr', '2026-12-23').map((e) => e.date)).toEqual(['2026-12-25', '2026-12-29']);
  });
  it('Build Setu는 12/25 전까지라 12/24', () => { const l = get('build-setu-2026'); expect(l.deadline).toBe(handDeadline(l.url, '2026-12-24')); });
  it('Nexus Ecoverse는 12/23 12:30에 닫힘', () => {
    expect(isOpen(get('nexus-ecoverse'), '2026-12-23', '12:29')).toBe(true);
    expect(isOpen(get('nexus-ecoverse'), '2026-12-23', '12:30')).toBe(false);
  });
});
