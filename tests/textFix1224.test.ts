// 글자가 겹치거나 잘리는 곳(12/24): 캘린더 일정 이름은 공고 이름과 부문을 갈라 읽히게, 부문이 이름 끝말과 같으면 또 붙이지 않는다
import { describe, it, expect } from 'vitest';
import { withTrack } from '../src/domain/tracks.ts';
import { deadlineEvents, deadlineEvent } from '../src/domain/ics.ts';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';

const all = readListings('data/listings.json').listings;
const tracks = readDeadlineTracks();
const at = (slug: string, today: string) => { const l = all.find((x) => x.slug === slug)!; return withTrack(l, tracks.get(l.url), today); };

describe('캘린더 일정 이름 — 무슨 마감인지 이름만 읽어도 안다', () => {
  it('국가장학금 1차: 신청 신청이 없고, 둘째 일정은 공고 이름과 부문이 갈라진다', () => {
    const ev = deadlineEvents(at('2027-1-1-9ab1cd72', '2026-12-24'), 'https://x.kr', '2026-12-24');
    expect(ev.map((e) => e.summary)).toEqual([
      '[마감] 2027년 1학기 국가장학금 1차 신청 18:00',
      '[마감] 2027년 1학기 국가장학금 1차 신청 · 신청자 서류와 동의 18:00',
    ]);
  });
  it('부문이 있는 다른 공고도 이름과 부문 사이를 가른다', () => {
    const ev = deadlineEvent({ ...all[0]!, name: 'A 대회', deadline: '2027-01-03', deadlineTime: '23:59', track: '부문 2 댓글 이벤트' }, 'https://x.kr')!;
    expect(ev.summary).toBe('[마감] A 대회 · 부문 2 댓글 이벤트 23:59');
  });
  it('부문이 없으면 전과 같다', () => {
    const ev = deadlineEvent({ ...all[0]!, name: 'A 대회', deadline: '2027-01-03', deadlineTime: null, track: undefined }, 'https://x.kr')!;
    expect(ev.summary).toBe('[마감] A 대회');
  });
});
