import { describe, expect, it } from 'vitest';
import { applyDeadlineFix, notInList, type DeadlineFix } from '../src/application/deadlineFix.ts';
import { mergeListings } from '../src/application/mergeListings.ts';
import { closedEarly, noticeIds } from '../src/domain/closedEarly.ts';
import { dropShutNew, savedOpenIds } from '../scripts/open-list.ts';
import { isClosed, isOpen } from '../src/domain/freshness.ts';
import { searchDescription } from '../src/domain/searchLanding.ts';
import { isGoogleIndexableListing } from '../src/domain/googleIndex.ts';
import { axisFacts } from '../src/domain/readFacts.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import type { PublicListing } from '../src/domain/listing.ts';

const U = 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000127315', today = '2026-12-25';
const file = readListings('data/listings.json').listings;
const base = file.find((l) => l.url.includes('bizinfo.go.kr'))!;
const mk = (p: Partial<PublicListing>): PublicListing => ({ ...base, slug: 't', name: '강원 관광사업체 경영안정자금 지원계획 공고', url: U, deadline: null, deadlineTime: null, rolling: true, ...p });
const cell = (why: string) => `<li>\n<span class="s_title">조기마감 사유</span>\n<div class="txt">${why}</div></li>`;
const fix = (reported: string | null): DeadlineFix => ({ url: U, reported, deadline: null, quote: '조기마감 사유: 조기종료 자동처리', checkedAt: today, closed: true });

describe('§82 원문이 일찍 닫힌 공고', () => {
  it('조기마감 사유 칸만 읽는다', () => {
    expect(closedEarly(U, cell('조기종료 자동처리'))).toBe('조기마감 사유: 조기종료 자동처리');
    expect(closedEarly(U, cell(' '))).toBe('조기마감 사유: 적힌 것 없음');
    expect(closedEarly(U, '<p>예산 소진 시 조기마감될 수 있음</p>')).toBeNull();
    expect(closedEarly('https://linkareer.com/activity/1', cell('x'))).toBeNull();
  });
  it('열린 목록에 없는 열린 공고만 고른다', () => {
    const page = '<a href="?pblancId=PBLN_000000000000001" title="가 페이지 이동">';
    expect(noticeIds(page)).toEqual(['PBLN_000000000000001']);
    const listed = mk({ slug: 'a', url: U.replace(/\d+$/, '000000000000001') }), done = mk({ slug: 'b', url: U.replace(/\d+$/, '2'), rolling: false, deadline: '2026-12-01' });
    expect(notInList([listed, done, mk({}), mk({ slug: 'c', url: 'https://linkareer.com/activity/1' })], new Set(noticeIds(page)), today).map((l) => l.slug)).toEqual(['t']);
  });
  it('상시도 날짜 있는 것도 끝난 공고가 되고 날짜를 지어내지 않는다', () => {
    for (const l of [mk({}), mk({ rolling: false, deadline: '2026-12-31' })]) {
      const [x] = applyDeadlineFix([l], new Map([[U, fix(l.deadline)]]));
      expect([x!.deadline, x!.rolling, isOpen(x!, today), isClosed(x!, today)]).toEqual([null, false, false, true]);
      expect(searchDescription(x!)).toContain('접수 끝남');
      expect(searchDescription(x!)).not.toContain('상시');
      expect(axisFacts(x!, today).polish).toContain('이미 끝난 공고');
      expect(isGoogleIndexableListing(x!, today)).toBe(false);
    }
  });
  it('아침 수집이 같은 공고를 상시로 다시 가져와도 끝난 그대로다', () => {
    const fixes = new Map([[U, fix(null)]]), prev = applyDeadlineFix([mk({})], fixes);
    const again = (fresh: PublicListing[]) => mergeListings(applyDeadlineFix(prev, fixes), applyDeadlineFix(fresh, fixes), [], { keepPrev: true })[0]!;
    for (const x of [again([]), again([mk({})]), again([mk({ deadline: '2027-03-01', rolling: false })])]) expect(isOpen(x, today)).toBe(false);
  });
  it('§84 끝난 것을 확인한 공고는 처음 들어올 때 쪽을 만들지 않고, 이미 실린 쪽은 남긴다', () => {
    const fixes = new Map([[U, fix(null)]]), other = mk({ slug: 'b', url: U.replace(/\d+$/, '2') });
    expect(dropShutNew([mk({}), other], [], fixes).map((l) => l.slug)).toEqual(['b']);
    expect(dropShutNew([mk({}), other], [mk({})], fixes).map((l) => l.slug)).toEqual(['t', 'b']);
  });
  it('AC-82-4 수집기가 오늘 끝까지 읽은 목록만 이어 쓴다', () => {
    const f = (o: object) => savedOpenIds(JSON.stringify({ date: today, whole: true, ids: ['PBLN_1'], ...o }), today);
    expect([...f({})!]).toEqual(['PBLN_1']);
    for (const o of [{ whole: false }, { date: '2026-12-24' }, { ids: [] }]) expect(f(o)).toBeNull();
    expect(savedOpenIds('{', today)).toBeNull();
  });
  it('실린 자료: 닫혔다고 확인한 공고는 하나도 열려 있지 않다', () => {
    const shut = [...readDeadlineFixes('data/deadline-fix.jsonl').values()].filter((f) => f.closed);
    expect(shut.length).toBeGreaterThan(30);
    const by = new Map(file.map((l) => [l.url, l]));
    expect(shut.filter((f) => by.has(f.url) && isOpen(by.get(f.url)!, today)).map((f) => f.url)).toEqual([]);
    expect(file.filter((l) => !l.deadline && !l.rolling && !shut.some((f) => f.url === l.url)).map((l) => l.slug)).toEqual([]);
  });
});
