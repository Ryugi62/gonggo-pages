import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { badgeShut, decodePage, hostClosed, hostTargets, hostUrl, isDetail, liveUrl, nearShut, noticeId, shutSentence, titleShut } from '../scripts/host-closed-lib.ts';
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
    expect([isDetail('https://gdtp.or.kr/post/3113'), isDetail('https://www.a.kr/')]).toEqual([true, false]);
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
