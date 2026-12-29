// 신청한 뒤 제출, 대학별 신청 마감, 현지 시각을 한국 시각으로(12/23 검수 뒤 남은 것)
import { describe, it, expect } from 'vitest';
import { withTrack } from '../src/domain/tracks.ts';
import { deadlineEvents } from '../src/domain/ics.ts';
import { handDeadline } from './_handDeadline.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { readDeadlineFixes, readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { dropFilledTime } from '../src/application/deadlineFix.ts';
import { readListings } from '../src/adapters/listingWriter.ts';

const all = readListings('data/listings.json').listings, tracks = readDeadlineTracks();
const get = (s: string) => all.find((l) => l.slug.startsWith(s))!;
const at = (s: string, day: string) => { const l = get(s); return withTrack(l, tracks.get(l.url), day); };
describe('남은 마감', () => {
  it('Build Setu는 주최가 늘린 신청 12/30 01:30, 지나면 제출 12/31 02:00(한국 시각)이고 일정에 둘 다(12/29 다시 봄)', () => {
    expect(at('build-setu-2026', '2026-12-29')).toMatchObject({ deadline: '2026-12-30', deadlineTime: '01:30', track: '신청' });
    expect(at('build-setu-2026', '2026-12-31')).toMatchObject({ deadline: '2026-12-31', deadlineTime: '02:00', track: '신청한 팀 제출' });
    expect(deadlineEvents(at('build-setu-2026', '2026-12-29'), 'https://x.kr', '2026-12-29').map((e) => e.date)).toEqual(['2026-12-30', '2026-12-31']);
  });
  it('HACKnSKY는 주최 대학 1/5, 다른 학교 1/6', () => {
    expect(at('hacknsky-2027', '2026-12-23')).toMatchObject({ deadline: '2027-01-05', track: '주최 대학 학생' });
    expect(at('hacknsky-2027', '2027-01-06')).toMatchObject({ deadline: '2027-01-06', track: '다른 학교 학생' });
  });
  it.each([['build-with-ai-pico', '2027-02-02', '05:00'], ['teens-in-ai-global', '2027-02-16', '03:45'], ['phystech-2027', '2027-06-27', '01:00']])('%s 현지 마감은 한국 시각으로', (s, d, t) => { const l = get(s), day = handDeadline(l.url, d); expect(l.deadline).toBe(day); if (day === d) expect(l.deadlineTime).toBe(t); });
  it('공단기 체험단은 23:59까지 열려 있고 다시 내보내도 시각이 남는다', () => {
    const l = get('2027-62790cf9');
    expect(isOpen(l, '2026-12-23', '23:58')).toBe(true);
    expect(dropFilledTime([l], readDeadlineFixes('data/deadline-fix.jsonl'))[0].deadlineTime).toBe('23:59');
  });
});
