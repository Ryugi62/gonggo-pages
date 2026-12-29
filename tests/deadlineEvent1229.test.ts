// 12/29 — 해외 해커톤에서 행사 날을 신청 마감으로 적은 것과, 주최가 신청 칸을 앞당겨 이미 닫힌 것을 주최 쪽 날짜로
import { describe, it, expect } from 'vitest';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { withTrack } from '../src/domain/tracks.ts';
import { handDeadline } from './_handDeadline.ts';

const all = readListings('data/listings.json').listings;
const at = (part: string) => all.find((l) => l.url.includes(part))!;

describe('신청 마감은 행사 날이 아니라 주최가 적은 신청 마감', () => {
  it.each([
    ['hacklytics2027', '2027-01-21'], ['makeuoft.ca', '2027-01-22'], ['ellehacks.com', '2027-01-04'], ['ruhackhers.org', '2027-02-20'], ['goathacks-2027', '2027-02-26'],
    ['wehackutd.com', '2027-04-17'], ['hack-with-gdg-s4', '2027-01-26'], ['innovateherhacks', '2026-12-20'], ['uottahack.ca', '2026-12-20'],
    ['uofthacks.com', '2026-12-02'], ['nwhacks.io', '2026-12-23'],
  ])('%s 는 %s', (part, d) => expect(at(part).deadline).toBe(handDeadline(at(part).url, d)));
  it.each(['hackcanada.org', 'posts/91780', 'innovateherhacks', 'uottahack.ca', 'uofthacks.com', 'nwhacks.io'])('%s 는 열린 공고가 아니다', (part) => expect(isOpen(at(part), '2026-12-29')).toBe(false));
  it('HackIllinois는 우선 신청이 지나면 일반 신청을 보인다', () => {
    const l = at('hackillinois.org'), t = readDeadlineTracks().get(l.url);
    expect(withTrack(l, t, '2026-12-29')).toMatchObject({ deadline: '2027-01-15', track: '우선 신청' });
    expect(withTrack(l, t, '2027-01-16')).toMatchObject({ deadline: '2027-01-29', track: '일반 신청' });
  });
  it('YG 오디션 투어는 한 줄이다', () => expect(all.filter((l) => /2027 YG AUDITION TOUR/.test(l.name)).map((l) => l.slug)).toEqual(['2027-yg-audition-tour-9e030444']));
});
