// 주최 글에 더 이른 마감이 따로 적힌 공고(12/23) — 신청이 먼저 닫히거나 꼭 내야 하는 과제가 먼저 끝난다
import { describe, it, expect } from 'vitest';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { handDeadline } from './_handDeadline.ts';
import { withTrack } from '../src/domain/tracks.ts';

const all = readListings('data/listings.json').listings;
const tracks = readDeadlineTracks();
const of = (slug: string) => all.find((l) => l.slug === slug)!;

describe('더 이른 마감을 맨 위에', () => {
  it.each([
    ['yesm-memesis-meme-making-09fc2c31', '2027-01-10'],
    ['yesm-pa-writo-essay-writing-competition-2dae3f5c', '2026-12-31'],
    ['yesm-fiscal-pix-photography-competition-cd12374d', '2027-01-23'],
    ['the-capitalist-2027-22a6cda5', '2026-12-25'],
    ['incursion-1-0-one-reality-infinite-possibilities-7e1e32b9', '2027-01-09'],
    ['cyber-cypher-6-0-d7bfb975', '2027-01-15'],
    ['nvisionx-27-poster-presentation-b5a5e2a9', '2027-01-04'],
    ['strategy-storm-2027-89a7afd7', '2026-12-21'],
    ['brandstorm-prelims-ahemdabad-a5f626ba', '2026-12-27'],
    ['ideastorm-prelims-chandigarh-1b9d2844', '2027-01-01'],
    ['craft-n-code-bihar-d05c29a3', '2026-12-30'],
    ['dex-duel-2027-f7a70b56', '2027-01-05'],
    ['2027-global-scaling-challenge-13ba6ac7', '2027-02-10'],
    ['hacksmart-2-0-hackathon-96b73182', '2026-12-31'],
  ])('%s 는 %s', (slug, d) => expect(of(slug).deadline).toBe(handDeadline(of(slug).url, d)));
  it('Tech Eximius는 12/25 필수 과제가 먼저, 그 뒤 프로젝트 제출', () => {
    const l = of('tech-eximius-3-0-0047b3cd'), at = (t: string) => withTrack(l, tracks.get(l.url), t);
    expect(at('2026-12-23')).toMatchObject({ deadline: '2026-12-25', track: '필수 과제' });
    expect(at('2026-12-26')).toMatchObject({ deadline: '2027-01-24', track: '과제 낸 팀 제출' });
  });
  it.each([
    ['edc-s-blueprint-7-o-47462ffa', [['자이푸르', '2027-01-24'], ['다른 지역', '2027-01-31'], ['첸나이', '2027-02-06']]],
    ['india-got-spot-1-0-dc099183', [['필수 과제', '2026-12-25'], ['과제 낸 팀 제출', '2027-02-10']]],
    ['gamejam-e21ec6a1', [['소개 영상', '2027-01-20'], ['게임 제출', '2027-01-25']]],
    ['2027-d3e2361e', [['1월 경연', '2027-01-21'], ['2월 경연', '2027-02-18'], ['3월 경연', '2027-03-25'], ['4월 경연', '2027-04-22'], ['5월 경연', '2027-05-20'], ['6월 경연', '2027-06-24'], ['7월 경연', '2027-07-22'], ['8월 경연', '2027-08-26'], ['9월 경연', '2027-09-23'], ['10월 경연', '2027-10-28'], ['11월 경연', '2027-11-25'], ['12월 경연', '2027-12-16']]], // 12/24 2027년 12회차 쪽으로 합침, 주최가 경연 2일 전 마감으로 바꿈
  ])('%s 부문별 마감', (slug, want) => expect(tracks.get(of(slug).url)!.map((t) => [t.label, t.deadline])).toEqual(want));
});
