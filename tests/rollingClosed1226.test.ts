import { describe, expect, it } from 'vitest';
import { applyDeadlineFix } from '../src/application/deadlineFix.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { isOpen } from '../src/domain/freshness.ts';
import type { PublicListing } from '../src/domain/listing.ts';
import { PAUSED_QUOTE, REOPEN_QUOTE, allforyoungGone, reopenTargets, rollingTargets, superteamPaused, youthClosedQuote, youthId, youthStates } from '../scripts/rolling-closed-lib.ts';

// SPEC §85 — 기업마당 밖 상시 공고도 원문이 끝났으면 닫는다(12/26 203개를 열어 42개 닫음, 2개 날짜 바로잡음)
const today = '2026-12-26';
const file = readListings('data/listings.json').listings;
const base = file[0]!;
const mk = (p: Partial<PublicListing>): PublicListing => ({ ...base, slug: 't', deadline: null, deadlineTime: null, rolling: true, ...p });
const YC = 'https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/20260923005400113574?isNew=N';
const ST = 'https://earn.superteam.fun/grants/solana-foundation-india-grants';

describe('§85 상시 공고 원문 다시 보기', () => {
  it('온통청년은 찾기 목록 한 번으로 정책마다 신청 상태를 읽고 마감만 닫는다', () => {
    expect(youthId(YC)).toBe('20260923005400113574');
    expect(youthId('https://linkareer.com/activity/1')).toBeNull();
    const m = youthStates(JSON.stringify({ searchResult: { youthpolicy: [{ DOCID: '1', APLY_PRD_SE_CD: '마감' }, { DOCID: '2', APLY_PRD_SE_CD: '상시' }] } }))!;
    expect(youthClosedQuote(m.get('1'))).toContain('마감');
    expect(youthClosedQuote(m.get('2'))).toBeNull();
    expect(youthClosedQuote(undefined)).toBeNull(); // 목록에 없다는 것만으로는 닫지 않는다
    expect(youthStates('<html>')).toBeNull();
    expect(youthStates(JSON.stringify({ searchResult: { youthpolicy: [] } }))).toBeNull();
  });
  it('슈퍼팀은 그 지원금 자기 칸의 isPaused만 읽는다(옆 지원금 칸은 안 본다)', () => {
    const own = (slug: string, paused: boolean) => `{"slug":"${slug}","title":"x","isActive":true,"isPaused":${paused}}`;
    const html = `<script>self.__next_f.push([1,"${own('other', false).replace(/"/g, '\\"')} ${own('solana-foundation-india-grants', true).replace(/"/g, '\\"')}"])</script>`;
    expect(superteamPaused(html, 'solana-foundation-india-grants')).toBe(true);
    expect(superteamPaused(html, 'other')).toBe(false);
    expect(superteamPaused(html, 'nope')).toBeNull();
  });
  it('요즘것들은 404 쪽 제목까지 맞을 때만 지워진 글로 본다', () => {
    expect(allforyoungGone(404, '<title>404 - 요즘것들 | 요즘것들</title>')).toContain('404');
    expect(allforyoungGone(404, '<title>잠시 후 다시</title>')).toBeNull();
    expect(allforyoungGone(200, '<title>404 - 요즘것들</title>')).toBeNull();
    expect(allforyoungGone(500, '')).toBeNull();
  });
  it('다시 볼 공고는 열린 상시 공고 가운데 읽을 수 있는 곳뿐이다', () => {
    const ls = [mk({ slug: 'a', url: YC }), mk({ slug: 'b', url: ST }), mk({ slug: 'c', url: 'https://www.allforyoung.com/posts/1' }),
      mk({ slug: 'd', url: 'https://linkareer.com/activity/1' }), mk({ slug: 'e', url: YC.replace('113574', '9'), rolling: false, deadline: '2026-12-01' })];
    expect(rollingTargets(ls, today).map((l) => l.slug)).toEqual(['a', 'b', 'c']);
  });
  it('지원 멈춤으로 닫은 슈퍼팀 공고만 다시 열 후보가 된다', () => {
    const closed = mk({ slug: 'p', url: ST, rolling: false });
    const fixes = new Map([[ST, { url: ST, reported: null, deadline: null, quote: PAUSED_QUOTE, checkedAt: today, closed: true as const }]]);
    expect(reopenTargets([closed, mk({ slug: 'q', url: ST + 'x', rolling: false })], fixes).map((l) => l.slug)).toEqual(['p']);
    const [x] = applyDeadlineFix([closed], new Map([[ST, { url: ST, reported: null, deadline: null, quote: REOPEN_QUOTE, checkedAt: today }]]));
    expect([x!.rolling, isOpen(x!, today)]).toEqual([true, true]);
  });
});

describe('§85 12/26 원문을 열어 본 결과가 실제 자료에 있다', () => {
  const fixes = readDeadlineFixes('data/deadline-fix.jsonl');
  const fixed = applyDeadlineFix(file, fixes);
  const by = (u: string) => fixed.find((l) => l.url === u)!;
  const CLOSED = [
    'https://www.bss.or.kr/business-apply/11st-hope-shopping-win-win-loan-recruit-2026/', // 신청 기간 ~11/17, 접수 마감
    'https://www.allforyoung.com/posts/87772', // 기장읍성 산책 10/9~10/11
    'https://www.thinkcontest.com/thinkgood/user/outside/view.do?contest_pk=113470', // 글 없음
    'https://allforyoung.com/posts/91239', 'https://allforyoung.com/posts/91101', // 404
    'https://www.superookie.com/activities/6ac4ade1b5af7a5a4a0aeea4', 'https://www.superookie.com/activities/6a2fbab93e60060836542552', // 지난 공고
    'https://earn.superteam.fun/grants/korea-grants', ST, // Applications Paused
  ];
  it('끝난 공고는 열린 공고로 안 나온다', () => {
    for (const u of CLOSED) expect([u, isOpen(by(u), today)]).toEqual([u, false]);
    expect(isOpen(by('https://earn.superteam.fun/grants/startup-accelerator-grant'), today)).toBe(true); // 지원 받는 중
    const yc = fixed.filter((l) => l.url.includes('youthcenter.go.kr') && l.rolling);
    expect(yc.length).toBe(92); // 12/26 온통청년 원문 92개 모두 상시
  });
  it('모음 사이트에 날짜가 있어도 주최 쪽이 상시라고 한 두 쪽은 상시 그대로다', () => {
    // 아름다운가게 주최 신청 쪽은 기간 제한 없음(12/24), 생성형 AI 교육 신청 폼은 12/26에도 열려 있음
    for (const u of ['https://www.wevity.com/?c=find&gub=1&gbn=view&ix=112777', 'https://www.superookie.com/activities/6a4313ed54d45962c9641ea9'])
      expect([u, by(u).rolling, isOpen(by(u), today)]).toEqual([u, true, true]);
  });
});
