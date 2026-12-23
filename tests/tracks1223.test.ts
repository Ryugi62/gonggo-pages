// SPEC §70 — 부문마다 마감이 다른 공고(12/23 검수: 올림피아드 고등부 1/8인데 위에는 1/24)
import { describe, it, expect } from 'vitest';
import { attachTracks, currentTrack, rollRows, tracksLeft, trackData, withTrack } from '../src/domain/tracks.ts';
import { deadlineEvents, listingCalendar } from '../src/domain/ics.ts';
import { searchDescription } from '../src/domain/searchLanding.ts';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { DAY_SCRIPT } from '../src/infrastructure/dayScript.ts';
import type { PublicListing } from '../src/domain/listing.ts';

const all = readListings('data/listings.json').listings;
const tracks = readDeadlineTracks();
const at = (slug: string, today: string, hm?: string) => { const l = all.find((x) => x.slug === slug)!; return withTrack(l, tracks.get(l.url), today, hm); };
const KOAI = 'koai-2027-0526024d', MOCHI = '1-9d9ea7f9';

describe('AC-70-1 안 지난 가장 이른 부문', () => {
  it('올림피아드는 1/8까지 고등부, 그 뒤 중등부, 다 지나면 마지막', () => {
    expect(at(KOAI, '2026-12-23')).toMatchObject({ deadline: '2027-01-08', track: '고등부' });
    expect(at(KOAI, '2027-01-08')).toMatchObject({ track: '고등부' });
    expect(at(KOAI, '2027-01-09')).toMatchObject({ deadline: '2027-01-24', track: '중등부' });
    expect(at(KOAI, '2027-02-01')).toMatchObject({ deadline: '2027-01-24', track: '중등부' });
  });
  it('마감 날에도 적힌 시각이 지나면 다음 부문', () => {
    const t = [{ label: '대구', deadline: '2027-01-04', time: '12:00' }, { label: '서울', deadline: '2027-01-18', time: '12:00' }];
    expect(currentTrack(t, '2027-01-04', '11:59').label).toBe('대구');
    expect(currentTrack(t, '2027-01-04', '12:00').label).toBe('서울');
    expect(tracksLeft(t, '2027-02-01')).toEqual([t[1]]);
  });
  it('마감이 하나뿐인 공고는 그대로(같은 객체)', () => {
    const l = all.find((x) => !tracks.has(x.url))!;
    expect(withTrack(l, tracks.get(l.url), '2026-12-23')).toBe(l);
    expect(trackData(l, '2026-12-23', true)).toBeUndefined();
  });
  it('자료의 주소는 모두 실제 공고이고 부문이 둘 이상, 이른 차례', () => {
    const urls = new Set(all.map((l) => l.url));
    expect(tracks.size).toBeGreaterThan(0);
    for (const [u, t] of tracks) {
      expect(urls.has(u), u).toBe(true);
      expect(t.length, u).toBeGreaterThan(1);
      expect([...t].map((x) => x.deadline).sort(), u).toEqual(t.map((x) => x.deadline));
    }
  });
  it('검색 설명에도 부문 이름', () => expect(searchDescription(at(KOAI, '2026-12-23'))).toContain('고등부 마감 2027-01-08'));
});

describe('AC-70-2 캘린더에는 남은 부문마다 하나씩', () => {
  const ics = (l: PublicListing, today: string) => listingCalendar(l, 'https://x.kr', today, today).replace(/\r\n /g, '');
  it('두 일정 모두 들고 알림은 저마다 7일 전과 1일 전', () => {
    const s = ics(at(MOCHI, '2026-12-23'), '2026-12-23');
    expect(s.match(/DTSTART;VALUE=DATE:\d+/g)).toEqual(['DTSTART;VALUE=DATE:20270103', 'DTSTART;VALUE=DATE:20270110']);
    expect(s.match(/TRIGGER:/g)).toHaveLength(4);
    expect(s).toContain('부문 2 댓글 이벤트 23:59');
    expect(s.match(/BEGIN:VCALENDAR/g)).toHaveLength(1);
    expect(s.trimEnd().endsWith('END:VEVENT\r\nEND:VCALENDAR')).toBe(true);
  });
  it('가까운 부문만 알림이 줄고, 지난 부문은 빠지고, 마지막 부문의 번호는 전과 같다', () => {
    expect(ics(at(MOCHI, '2027-01-02'), '2027-01-02').match(/TRIGGER:/g)).toHaveLength(2);
    const ev = deadlineEvents(at(MOCHI, '2027-01-05'), 'https://x.kr', '2027-01-05');
    expect(ev.map((e) => [e.date, e.uid])).toEqual([['2027-01-10', `${MOCHI}@gonggo`]]);
  });
});

describe('AC-70-3 만든 뒤 날이 지나도 다음 부문', () => {
  it('추천 재료를 풀 때 지금 마감으로', () => {
    const rows = attachTracks([['a'], ['b']], new Map([['a', [{ label: 'x', deadline: '2027-01-03', time: '23:59' }, { label: 'y', deadline: '2027-01-10' }]]]));
    const pool = [{ deadline: '2027-01-03', deadlineTime: '23:59' }, { deadline: '2027-01-02', deadlineTime: null }];
    expect(rollRows(pool, rows, '2027-01-04', '00:10')).toMatchObject([{ deadline: '2027-01-10', deadlineTime: null, track: 'y' }, pool[1]]);
  });
  it('화면 스크립트가 마감 글자와 남은 날을 함께 바꾼다', () => {
    const el = (a: Record<string, string>, kids: Record<string, unknown> = {}) => ({
      a, textContent: '', classList: { contains: () => true, toggle() {} }, getAttribute: (k: string) => a[k] ?? null,
      setAttribute(k: string, v: string) { a[k] = v; }, removeAttribute(k: string) { delete a[k]; }, hasAttribute: (k: string) => k in a, querySelector: (q: string) => kids[q] ?? null,
    });
    const b = el({ 'data-deadline': '2020-01-03' }), w = el({});
    w.textContent = '고등부 옛날';
    const row = el({ 'data-tracks': JSON.stringify([['2020-01-03', '', '고등부 옛날'], ['2999-01-01', '18:00', '중등부 먼날']]) }, { '[data-deadline]': b, '[data-when]': w });
    const doc = { querySelectorAll: (q: string) => (q === '[data-tracks]' ? [row] : q === '[data-deadline]' ? [b] : []) };
    new Function('document', DAY_SCRIPT)(doc);
    expect(w.textContent).toBe('중등부 먼날');
    expect(b.a).toMatchObject({ 'data-deadline': '2999-01-01', 'data-deadline-time': '18:00' });
    expect(b.textContent).toMatch(/^D-\d+$/);
  });
});
