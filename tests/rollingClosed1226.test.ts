import { shownBodies } from '../src/adapters/bodyStore.ts';
import { describe, expect, it } from 'vitest';
import { applyDeadlineFix } from '../src/application/deadlineFix.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { isOpen } from '../src/domain/freshness.ts';
import type { PublicListing } from '../src/domain/listing.ts';
import { PAUSED_QUOTE, REOPEN_QUOTE, allforyoungGone, reopenTargets, rollingTargets, superteamPaused, youthClosedQuote, youthId, youthStates, eventPast, windowPast, chungbukPast, youthPages, pageText } from '../scripts/rolling-closed-lib.ts';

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
      mk({ slug: 'd', url: 'https://www.antler.co/location/korea' }), mk({ slug: 'e', url: YC.replace('113574', '9'), rolling: false, deadline: '2026-12-01' })];
    expect(rollingTargets(ls, today).map((l) => l.slug)).toEqual(['a', 'b', 'c']);
  });
  it('온통청년 글에 적힌 행사 날이 모두 지났으면 끝난 것이다', () => {
    expect(eventPast('❍ 일     시 : 2026. 10. 02.(금) 13:00 ~ 17:00   ※ 개막식 14:00', today)).toContain('2026. 10. 02');
    expect(eventPast('일 시 : 2027. 1. 5.(화) 13:00', today)).toBeNull();
    expect(eventPast('❍ 일시 : 2026. 10. 2. ~ 2027. 1. 5.', today)).toBeNull(); // 아직 안 끝남
    expect(eventPast('일시 : 2026. 10. 2. ~ 12. 31.', today)).toBeNull();
    expect(eventPast('연중 계속', today)).toBeNull();
  });
  it('신청 기간의 끝날이 모두 지났을 때만 닫는다(상시·끝날 없음이 하나라도 있으면 둔다)', () => {
    expect(windowPast('접수기간 2026-04-20 ~ 2026-04-30 주관기관명', today)).toContain('2026-04-30');
    expect(windowPast('접수시작일 25.03.05 접수마감일 25.03.21 공고일', today)).toContain('25.03.21');
    expect(windowPast('접수기간 : 2025.3.5.(수) ~ 3.21.(금) 14:00 까지', today)).toContain('3.21');
    expect(windowPast('접수기간 2026-09-10 ~ 2026-12-31 D-5', today)).toBeNull();
    expect(windowPast('접수기간 2026-09-10 ~ 2026-12-31', '2027-01-01')).toContain('2026-12-31');
    expect(windowPast('접수기간 2026.10.29 ~ 모집 시 마감 활동기간 26.10 ~ 26.11', today)).toBeNull();
    expect(windowPast('모집기간 : 2026. 4. 15.(수) ~ 마감 시까지', today)).toBeNull();
    expect(windowPast('접수기간 2026-02-01 ~ 2026-03-01 신청기간 상시', today)).toBeNull();
    expect(windowPast('접수기간 2026-02-01 ~ 2026-03-01 접수기간 2026-12-01 ~ 2027-01-20', today)).toBeNull();
    expect(windowPast('접수기간 2026년 10월 07일 ~ 2027년 01월 07일', today)).toBeNull();
    expect(windowPast('접수기간 2026.12.20 ~ 1.10', today)).toBeNull(); // 해를 넘기는 끝날
  });
  it('충북 청년포털 신청시기는 달까지만 적혀 있어도 끝난 때를 읽는다', () => {
    const q = (s: string) => chungbukPast(`사업내용 신청시기 및 방법 시기 ${s} 방법 누리집 더 자세한`, today);
    expect(q('2026. 2. 2. ~ 12. 11. ※ 예산 소진 시 조기 마감될 수 있음')).toContain('12. 11');
    expect(q('2026. 5월 ~ 6월 ※ 세부일정')).toContain('6월');
    expect(q(': 참여자 모집(2026년 2월 ~ 3월중) / 정책제안(연중)')).toContain('3월');
    expect(q('신청자 모집 및 선정(3~5월), 사업 운영(6~11월)')).toContain('3~5월');
    expect(q('청년 추진기획단 모집(2~3월), 행사 개최(9월)')).toContain('2~3월');
    for (const s of ['연중', '상시', '2026. 4월 ~ 예산소진 시까지', '2026. 2. ~', '2026. 2. ~ 12. ※ 패키지', '모집 일정 추후 공지', '보호종료 예정 또는 보호종료 이후']) expect([s, q(s)]).toEqual([s, null]);
  });
  it('주관 기관 쪽은 첫 화면을 빼고 읽는다', () => {
    const row = (a: string, b: string) => ({ DOCID: '1', APLY_URL_ADDR: '', REF_URL_ADDR1: a, REF_URL_ADDR2: b });
    expect(youthPages(row('https://www.sjtp.or.kr/', 'https://sjtp.or.kr/bbs/board.php?bo_table=business01&wr_id=1951'))).toEqual(['https://sjtp.or.kr/bbs/board.php?bo_table=business01&wr_id=1951']);
    expect(youthPages(row('www.moe.go.kr', 'https://www.chungbuk.go.kr/www/index.do'))).toEqual([]);
    expect(youthPages(row('https://www.work24.go.kr/cm/main.do', ''))).toEqual([]);
    expect(pageText('<style>x</style><p>접수기간&nbsp;<b>2026</b></p><!-- 옛 글 -->')).toBe('접수기간 2026');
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
    'https://pms.ripc.org/www/main.do', // 첫 화면뿐, 이름으로 찾음: 경남 IP창업존 34기 7/8 끝 (AC-85-8)
    'https://www.prosports.or.kr/news/m01/main', // 공지 목록뿐, 구단별 채용 45건 모두 마감 (AC-85-8)
    'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000126286', // 창원 지식재산진흥 추가모집: 창원산업진흥원 원문 종료(12/25 닫은 117942의 뒤 글)
    'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000128187', // 경남 2차 ICT 정보보호 추가모집: 경남테크노파크 원문이 만료된 게시글(12/25 닫은 123682의 뒤 글)
    'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000127870', // 안산 기술코칭 추가모집: 경기테크노파크 접수 기간 11/24 12:00 끝(기업마당은 예산 소진시까지)
    'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000127988', // 강원 ICT 정보보호 재공고: 강원테크노파크가 완료로 표시
  ];
  it('끝난 공고는 열린 공고로 안 나온다', () => {
    for (const u of CLOSED) expect([u, isOpen(by(u), today)]).toEqual([u, false]);
    const grant = 'https://earn.superteam.fun/grants/startup-accelerator-grant';
    expect(isOpen(by(grant), today)).toBe(!fixes.get(grant)?.closed); // 지원 받는 중, 회차가 멈춤을 보고 닫으면 그때부터 끝남
  });
  it('온통청년은 상시라고 적혀 있어도 글과 주관 기관 쪽에서 끝난 것은 닫혀 있다(12/26 92개 가운데 19개)', () => {
    const yc = file.filter((l) => l.url.includes('youthcenter.go.kr') && fixes.get(l.url)?.closed && fixes.get(l.url)!.checkedAt === today);
    expect(yc.filter((l) => /박람회|결혼지원금|무용경연대회|도정참여단|젊은작가|청년 축제|재능나눔|정책제안 지원|지역과학문화|OTT/.test(l.name)).length).toBe(10);
    expect(yc.length).toBeGreaterThanOrEqual(19);
    for (const l of yc) expect([l.name, isOpen(by(l.url), today)]).toEqual([l.name, false]);
  });
  it('강원 ICT 정보보호 재공고는 닫혔으니 모집 중이라는 말을 덧붙이지 않는다', () => {
    const t = (shownBodies().get('https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000127988')?.lines ?? []).join('\n');
    expect(t).not.toMatch(/모집 중/);
  });
  it('모음 사이트에 날짜가 있어도 주최 쪽이 상시라고 한 두 쪽은 상시 그대로다', () => {
    // 아름다운가게 주최 신청 쪽은 기간 제한 없음(12/24), 생성형 AI 교육 신청 폼은 12/26에도 열려 있음
    for (const u of ['https://www.wevity.com/?c=find&gub=1&gbn=view&ix=112777', 'https://www.superookie.com/activities/6a4313ed54d45962c9641ea9'])
      { const live = !fixes.get(u)?.closed; expect([u, by(u).rolling, isOpen(by(u), today)]).toEqual([u, live, live]); } // 끝난 근거가 적힌 것만 닫힌다
  });
});
