import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { badgeShut, decodePage, hostClosed, hostTargets, hostUrl, isDetail, liveUrl, nearShut, noticeId, rowShut, saysWindow, shutSentence, softPast, titleShut, supportPast } from '../scripts/host-closed-lib.ts';
import { applyDeadlineFix } from '../src/application/deadlineFix.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { isOpen } from '../src/domain/freshness.ts';

// SPEC §98 — 기업마당에는 예산 소진시까지로 열려 있는데 주최 쪽은 끝난 상시 공고(12/27 717개를 모두 열어 봄)
const today = '2026-12-27', BIZ = 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000120303';
const file = readListings('data/listings.json').listings, fixes = readDeadlineFixes('data/deadline-fix.jsonl');

describe('§98 주최 쪽 상태 읽기', () => {
  it('기업마당 상세에서 출처 바로가기 주소를 뽑고, 강원경제진흥원 옛 글은 옮긴 곳에서 연다', () => {
    expect(noticeId(BIZ)).toBe('PBLN_000000000120303');
    expect(hostUrl('<a href="https://a.kr/v?x=1&amp;y=2" target="_blank" class="b" id="barogagi" title="출처 바로가기">')).toBe('https://a.kr/v?x=1&y=2');
    expect(hostUrl('<a href="javascript:void(0)" id="barogagi">')).toBeNull();
    expect(liveUrl('https://gwep.or.kr/bbs/board.php?wr_id=1')).toBe('https://old.gwep.or.kr/bbs/board.php?wr_id=1');
  });
  it('주최가 스스로 낸 상태 칸을 읽는다(그 누리집 것만)', () => {
    const t = '<p>금융 및 보험 접수마감 2026 강원특별자치도청 수출 보험료 지원 접수기간 2026-03-26 ~ 2026-12-31</p>';
    expect(badgeShut('https://tradesupport.gwd.go.kr/portal/v?busi_seq=723', t)).toContain('접수마감');
    expect(badgeShut('https://www.example.kr/v?x=1', t)).toBeNull();
    expect(badgeShut('https://www.gntp.or.kr/biz/applyInfo/3810', "<script>alert('이미 공고 일자가 만료된 게시글 입니다.');</script>")).toContain('만료된 게시글'); // 알림창으로만 말한다
    expect(badgeShut('https://www.gepa.kr/?vid=2175', '<p>참여기업 모집공고 종료 담당자 이</p>')).toContain('종료');
    expect(badgeShut('https://www.gepa.kr/?vid=2175', '<p>참여기업 모집공고 진행중 담당자 이</p>')).toBeNull();
  });
  it('상태가 그림이나 자기 칸에만 있는 곳도 읽는다(12/27 검수에서 놓친 것)', () => {
    const itp = (a: string) => `<dt><span>진행상태</span></dt><dd><img src="/i/icon_txt_03.png" alt="${a}"></dd><dt><span>마감일</span></dt><dd>2026-10-19</dd>`;
    expect(badgeShut('https://itp.or.kr/intro.asp?seq=1', itp('마감'))).toContain('마감');
    expect(badgeShut('https://itp.or.kr/intro.asp?seq=1', itp('진행중'))).toBeNull();
    expect(badgeShut('https://www.jbtp.or.kr/v?x=1', '<p>상태 :마감 마감일 :2026-07-24 18:00</p>')).toContain('2026-07-24');
    expect(badgeShut('https://www.jbtp.or.kr/v?x=1', '<p>상태 :접수중 마감일 :2027-01-31 18:00</p>')).toBeNull();
    expect(badgeShut('https://ggbaro.kr/apply/biz-announce.do?bizId=2026-004-01', '<h3>사업정리 지원사업 공고</h3><span>접수마감</span><a>공고안내 및 신청 서식 받기</a>')).toContain('접수마감');
    expect(badgeShut('https://kotra.or.kr/x?dtlBizMntNo=26RP001', '<button>신청마감</button><button>목록보기</button>')).toContain('신청마감');
    expect(badgeShut('https://www.sbiz24.kr/#/pbanc/591', '<p>접수 기간이 마감 되었습니다.</p>')).toContain('마감');
  });
  it('목록에만 있는 끝남 표시는 우리 글 줄 것만 읽는다', () => {
    const a = '[경남] 김해시 2026년 중소기업 수출보험료 지원사업 공고';
    expect(rowShut(['819 2026년 중소기업 수출보험료 지원사업 공고 김해의생명산업진흥원 09-16 접수완료 934'], a)).toContain('접수완료');
    expect(rowShut(['819 2026년 중소기업 수출보험료 지원사업 공고 김해의생명산업진흥원 09-16 접수중 934'], a)).toBeNull();
    expect(rowShut(['사업안내 종료 2026년도 노동존중 기업 모집 안내 2026-06-26 1,187 회'], '[대구] 2026년 노동존중 기업 모집 공고')).toContain('종료');
    const u = '[울산] 2026년 울산자유무역지역 역량강화 기업지원사업 참여기업 모집 공고'; // 군산·마산 것이 옆 줄에 있다
    expect(rowShut(['「2026년 마산자유무역지역 역량강화 기업지원사업」 닥터FTZ 모집 마감', '2026년 자유무역지역 역량강화 기업지원사업 수혜기업 모집 공고 2026-04-10 ~ 2026-05-15 마감'], u)).toBeNull();
    expect(rowShut(['종료 「2026년 김천시 중소기업 기숙사 임차비 지원사업」추가모집 공고'], '[경북] 영천시 2026년 중소기업 기숙사 임차비 지원사업 참여기업 모집 공고')).toBeNull();
    const k = '[강원] 2026년 K-브랜드분쟁 대응전략 지원사업 수시 공고(강원연계)', kr = '[수시_강원연계] 2026년 K-브랜드분쟁 대응전략 지원사업 수시 공고 관리자';
    expect(rowShut([`${kr} 2026-07-01 완료`, `${kr} 2026-04-01 진행중`], k)).toBeNull(); // 같은 이름이 여럿이고 하나는 받는 중
    expect(rowShut(['2026년 AX얼라이언스 산·학·연 종합프로그램 지원 수혜기업 모집 공고 마감'], '[전북] 군산시 2026년 2차 AX얼라이언스 산ㆍ학ㆍ연 종합프로그램 지원 수혜기업 모집 공고')).toBeNull(); // 1차 글
    expect(rowShut(['마감 임박 기타 화성특례시 중소기업지원센터 제품 홍보관 참여기업 모집 D-3 진행중'], '[경기] 화성시 2026년 중소기업지원센터 제품 홍보관 참여기업 모집 공고')).toBeNull();
  });
  it('종료 공고를 따로 올린 곳은 그 글로 닫되 다른 차수와 반기의 종료 공고는 안 읽는다', () => {
    const n = '[강원] 속초시 2026년 하반기 단체관광객 유치보상제 운영 공고';
    expect(rowShut(['16 속초시 공고 2026년 하반기 속초시 단체관광객 유치보상제 운영 공고 관광과 2026-07-01', '18 속초시 공고 제2026-1162호 2026년 하반기 속초시 단체관광객 유치보상제 운영 종료 공고 관광과 2026-11-10'], n)).toContain('종료 공고');
    expect(rowShut(['속초시 공고 2026년 상반기 속초시 단체관광객 유치보상제 운영 종료 공고 관광과 2026-05-10'], n)).toBeNull();
  });
  it('그냥 받은 글에 접수 기간이 없으면 브라우저로 다시 열 것으로 가른다', () => {
    expect([saysWindow('<p>접수기간 : 2026-01-02 ~ 소진시까지</p>'), saysWindow('<p>상시 모집</p>')]).toEqual([true, true]);
    expect([saysWindow('<dt>접수기간</dt><dd></dd><p>문의처</p>'), saysWindow('<p>글 목록</p>')]).toEqual([false, false]);
  });
  it('접수 기간 칸이 지났으면 닫고, 달마다 새로 받거나 소진시까지면 둔다', () => {
    const u = 'https://h.kr/view?id=11';
    expect(hostClosed(u, '무엇', '접수기간 2026-11-10 11:00 ~ 2026-12-23 17:00 지역', today)).toContain('2026-12-23');
    expect(hostClosed(u, '무엇', '접수일정 2026년 3월 23일 ~ 2026년 6월 17일', today)).toContain('6월 17일');
    expect(hostClosed(u, '무엇', '모집기간 2026-02-02 ~ 2026-02-28 5. 모집기간 : 월별 공고, 수시 접수', today)).toBeNull();
    expect(hostClosed(u, '무엇', '신청기간 : 2026. 1. 5. ~ 자금 소진 시까지', today)).toBeNull();
    expect(hostClosed(u, '숙련기능인력 추천', '신청기간 2026-01-30 ~ 2026-02-20 담당부서 고용추천과 전환추천 신청접수는 상시모집합니다', today)).toBeNull(); // 네 공고를 묶은 글
    expect(hostClosed(u, '인재양성 참여기업 상시모집 공고', '접수기간 2026-09-01 ~ 2026-11-07 제목', today)).toBeNull();
    expect(hostClosed(u, '비대면 홍보 상시 모집', '※ 본 사업은 2026년 10월 21일 기준으로 마감되었습니다.', today)).toContain('마감되었습니다');
    expect(hostClosed(u, '무엇', '접수기간 필수 2026-06-09 ~ 2026-10-08 15:00:00 사업기간 접수 기간 `26.06.05(금) ~ 수시', today)).toBeNull(); // 칸과 본문이 다르면 둔다
    expect(hostClosed(u, '무엇', '접수기간 2026-09-01 ~ 2027-02-28', today)).toBeNull();
    expect(hostClosed('https://pms.ripc.org/smallbiz/', '무엇', '접수기간 2026-01-01 ~ 2026-02-01', today)).toBeNull(); // 첫 화면은 여러 사업이 섞임
    expect([isDetail('https://gdtp.or.kr/post/3113'), isDetail('https://www.a.kr/'), isDetail('https://www.sbiz24.kr/#/pbanc/591')]).toEqual([true, false, true]);
  });
  it('달까지만 적은 끝날과 수시모집 끝날도 지났으면 닫고, 하나라도 열려 있으면 둔다(12/27 검수에서 놓친 넷)', () => {
    for (const s of ['접수기간 : 2026. 1월 ~ 9월(자금 소진 시까지)', '(신청기간) 2026. 3.~11.(사업비 소진 시까지) (사업기간) 2026. 3.~12.', '지원기간 : 2026. 1. ~ 11. (당해 연도 예산 소진 시까지)', 'ㅇ ~ `26.11.15 : 수시모집, 기업선정 ㅇ ~ `26.11.30 : 결과보고서 작성'])
      expect([s, softPast(`<p>${s}</p>`, today) !== null]).toEqual([s, true]);
    for (const s of ['신청기간 : 2026. 3. ~ 12.(예산 소진 시까지)', '신청기간 : 2026. 3. ~ 예산 소진 시까지', '신청기간 : 공고일 ~ 소진시까지 지원기간 : 2026. 1. ~ 11.', '접수기간 2026-09-01 ~ 2027-02-28 신청기간 : ~26. 11월', '접수기간 2026. 11. ~ 2.', '신청기간 : 2025. 3. ~ 11.', '접수기간 : 1차 2026. 3. ~ 4.', '지원기간 : 12개월', '지원기간 : 2026년 1월 ~ 12월 4. 지원내용', '접수기간 2026-01-20(화) ~ 예산 소진시까지 신청 기간 : 2026. 1. 20.(화) ~ 2026. 2. 11.'])
      expect([s, softPast(`<p>${s}</p>`, today)]).toEqual([s, null]);
  });
  it('해가 바뀌어도 지난해 12월에 끝난 것은 닫는다', () => {
    expect(softPast('신청기간 : 2026. 3. ~ 12.(예산 소진 시까지)', '2027-01-02')).toContain('12.');
    expect(softPast('신청기간 : 3. ~ 12.(예산 소진 시까지)', '2027-01-02')).toBeNull();
  });
  it('글 제목에 붙은 끝남 표시만 읽고 다른 글의 표시와 마감일은 안 읽는다', () => {
    const n = '[강원] 춘천시 2026년 지식재산 국내분쟁 비용지원 사업 모집 연장 공고';
    expect(titleShut('<h1>2026년 춘천시 지식재산 국내분쟁 비용지원 사업 모집 연장 공고 (마감)</h1>', n)).toContain('마감');
    expect(titleShut('<h1>[접수마감] 2026년 춘천시 지식재산 국내분쟁 비용지원 사업 모집 공고</h1>', n)).toContain('접수마감');
    expect(titleShut('<title>[마감]2026년 용인 다통해 서포터즈 지원사업 안내</title>', '[경기] 용인시 2026년 다통해 서포터즈 지원사업')).toContain('[마감]');
    expect(titleShut('<title>2026년 용인 다통해 서포터즈 안내(예산 소진 시 마감)</title>', '[경기] 다른 이름의 사업 공고문')).toBeNull();
    for (const h of ['춘천시 지식재산 국내분쟁 비용지원 사업 모집 공고 (마감일 12/31)', '춘천시 지식재산 국내분쟁 비용지원 사업 공고(예산 소진 시 마감)', '춘천시 지식재산 국내분쟁 비용지원 사업 공고 다음글 (마감) 다른 사업', '이전글 [마감] 춘천시 지식재산 국내분쟁 비용지원 사업'])
      expect([h, titleShut(`<p>${h}</p>`, n)]).toEqual([h, null]);
  });
  it('제목을 조금 다르게 적은 글의 표시도 읽되 다른 차수와 옆 글은 안 읽는다', () => {
    const n = '[제주] 제주우수제품품질인증(JQ) 인증기업 시험성적서 비용 지원 참여기업 모집 공고';
    expect(nearShut('<p>등록일 : 2026.07.16 (마감) 2026년 제주우수제품품질인증(JQ) 인증업체 시험성적서 비용 지원 참여기업 모집</p>', n)).toContain('(마감)');
    expect(nearShut('<p>[공고 제2026-105호] 2026년 경북 로케이션 제작지원 추가공고(종료) by 미디어융합팀</p>', '2026년 경북 로케이션 제작지원 사업 추가 공고')).toContain('(종료)');
    expect(nearShut('<p>(마감) 제주우수제품품질인증(JQ) 인증업체 시험성적서 비용 지원 1차 참여기업 모집</p>', n)).toBeNull();
    expect(nearShut('<p>이전 글 [모집마감] 제주우수제품품질인증(JQ) 인증업체 시험성적서 비용 지원</p>', n)).toBeNull();
    expect(nearShut('<p>[모집마감] 2026년 제주자원 활용 창업 컨설팅 지원사업 모집</p>', n)).toBeNull();
  });
  it('끝났다고 알린 문장만 읽고 끝날 수 있다는 문장은 안 읽는다', () => {
    expect(shutSentence('<p>2026년 사업예산이 소진되어 해당 사업 접수가 마감되었음을 안내드립니다</p>')).toContain('마감되었음');
    expect(shutSentence('<p>※예산 소진으로 인한 조기 모집 종료</p>')).toContain('조기 모집 종료');
    for (const s of ['예산 소진으로 인한 조기 모집 종료 가능', '예산 소진 시 조기 마감될 수 있습니다', '예산 소진으로 사업이 종료될 수 있음', '접수가 마감되었습니다라고 뜨는 경우']) expect([s, shutSentence(s)]).toEqual([s, null]);
  });
  it('euc-kr 쪽도 읽는다', () => {
    const b = new Uint8Array([...new TextEncoder().encode('<meta charset="euc-kr">'), 0xb8, 0xb6, 0xb0, 0xa8]);
    expect(decodePage(b)).toContain('마감');
    expect(decodePage(new TextEncoder().encode('<script charset="euc-kr"></script>사업이 마감'))).toContain('사업이 마감'); // 끼운 스크립트의 글자 이름에 속지 않는다
  });
  it('지원이 끝나는 날을 못 박은 글은 그 날이 지나면 끝이다(12/27 세 번째 검수에서 놓침)', () => {
    const d = '2026-12-27';
    expect(supportPast('<p>신청기간 2026년 8월 10일(월) ~ 예산 소진시까지 지원 완료 시점 ※ 2026년 10월 31일까지 (기한 내 모든 지원)</p>', d)).toContain('10월 31일까지');
    expect(supportPast('<p>(지원기간) 협약일로부터 2026.10.30. 까지 (접수기간) 2026. 7. 2.(목) ~ 사업비 소진 시까지</p>', d)).toContain('2026.10.30');
    for (const s of ['사업기간 2026. 3. 1. ~ 소진시까지', '사업기간 선정일로부터 2026년 12월 31일까지', '지원기간 협약일로부터 2026.10.30.까지 / 2차 지원기간 협약일 ~ 2027.2.28.', '지원기간 선정 후 3개월 이내', '사업기간 2024. 10. 30.까지', '사업기간 : 선정일 ~ ‘25. 12. 31까지'])
      expect([s, supportPast(`<p>${s}</p>`, d)]).toEqual([s, null]);
  });
  it('목록 줄에 마감되었습니다라고 적는 곳(서울시50플러스)', () => {
    const n = '[서울] 2026년 중장년 경력 인재 지원(채용형) 참여기업 모집 공고', r = "경력인재지원 중장년 경력 인재 지원(채용형) 참여기업 모집 모집기간 : 2026-02-03~2026-12-31";
    expect(rowShut([`${r} 마감되었습니다`], n)).toContain('마감되었습니다');
    expect(rowShut([`${r} 마감되었습니다`, `${r} 접수중`], n)).toBeNull();
  });
  it('매일 회차가 주최 쪽을 다시 보고 주소를 저장한다', () => {
    if (!existsSync('.github/workflows/daily.yml')) return;
    const wf = readFileSync('.github/workflows/daily.yml', 'utf8');
    expect(wf.indexOf('node scripts/check-host.ts')).toBeGreaterThan(wf.indexOf('node scripts/check-closed.ts'));
    expect(wf.indexOf('node scripts/check-host.ts')).toBeLessThan(wf.indexOf('node scripts/export.ts'));
    expect(wf).toMatch(/git add .*data\/host-source\.json/);
  });
});

describe('§98 12/27 주최 쪽에서 끝난 것이 실제 자료에서 닫혀 있다', () => {
  const now = applyDeadlineFix(file, fixes);
  const shut = [...fixes.values()].filter((f) => f.closed && f.reported === null && /^주최 쪽 · /.test(f.quote) && noticeId(f.url));
  it('닫은 공고는 열린 공고로 안 나온다', () => {
    expect(shut.length).toBeGreaterThanOrEqual(10);
    for (const f of shut) { const l = now.find((x) => x.url === f.url); if (l) expect([l.name, isOpen(l, today)]).toEqual([l.name, false]); }
  });
  it('주최 주소는 다시 볼 공고 거의 모두에 있다', () => {
    const src = JSON.parse(readFileSync('data/host-source.json', 'utf8')) as Record<string, string>, t = hostTargets(now, today);
    expect(t.filter((l) => src[noticeId(l.url)!]).length / t.length).toBeGreaterThan(0.9);
  });
});
