import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { shownBodies } from '../src/adapters/bodyStore.ts';
import { textWeight } from '../src/adapters/movedFile.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';

// SPEC §69 12/24 밤 3차 — 마감이 다르게 적혔거나 한쪽이 상시라 짝 뽑기에서 빠졌던 같은 공고, 합치면서 사라진 한국어 설명
const listings = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as { slug: string; url: string; deadline: string | null; rolling: boolean; eligibilityQuote: string | null; constraints: { minAge: number | null } }[];
const moved = JSON.parse(readFileSync('data/moved.json', 'utf8')) as Record<string, { to: string }>;
const fixes = readDeadlineFixes('data/deadline-fix.jsonl');
const by = new Map(listings.map((l) => [l.slug, l]));
const today = new Date(Date.now() + 9 * 3_600_000).toISOString().slice(0, 10);
const open = (s: string) => (by.get(s)!.deadline ?? '9999') >= today; // 끝난 공고의 글은 매일 회차가 지운다
const body = (s: string) => shownBodies().get(by.get(s)!.url)?.lines.join('\n') ?? '';

describe('마감이 갈렸던 같은 공고', () => {
  const pairs: [string, string][] = [
    ['2026-168be060', '2026-208-211-3a6c813f'], // 아이쿠스 2026 겨울 유럽 드리머즈: 요즘것들 글은 제목만 여름, 내용은 208~212기 겨울. 씽굿과 요즘것들 1/20
    ['2026-884dceb0', '2026-208-211-3a6c813f'], // 아이쿠스 2026 겨울 유럽 드리머즈: 요즘것들 글은 제목만 여름, 내용은 208~212기 겨울. 씽굿과 요즘것들 1/20
    ['2026-1b106bad', '2026-208-211-3a6c813f'], // 아이쿠스 2026 겨울 유럽 드리머즈: 요즘것들 글은 제목만 여름, 내용은 208~212기 겨울. 씽굿과 요즘것들 1/20
    ['2026-3-94691afe', '2026-3-b3d4178d'], // 아이쿠스 이집트 드리머즈 3기: 1/8 출발, 씽굿 1/7
    ['1-4-c0e70ec9', 'g-d7e34350'], // 아름다운가게 대학생 자원봉사: 주최 신청 쪽에 끝나는 날이 없어 상시
    ['g-b9993733', 'g-d7e34350'], // 아름다운가게 대학생 자원봉사: 주최 신청 쪽에 끝나는 날이 없어 상시
    ['asia-case-competition-5acce32f', 'asia-case-competition-03e74462'], // 알파사이츠: 올콘 글 안에도 Application Deadline on Mar 1, 2027
    ['2-40-6479414a', '2-40-d78404f5'], // 청담불로 시즌2: 두 글 모두 상시 모집
    ['k-u-f3149e1e', 'k-u-ed8a8b88'], // K&U 앰버서더: 상시모집
    ['2-b7a895e6', '2-1b4831ce'], // 밴드 미온수 2기: 위비티 글에 12/21~12/31, 요즘것들 글은 지워짐
    ['8-27e4f319', '8-a6648308'], // 제8회 뉴스일기장 배포: 상시, 제출 마감은 2027년 3월 공지
    ['bucket-crew-2027-c9bc953d', '2027-bucket-crew-4972d2d6'], // 제주 BUCKET CREW: 상시
    ['ugc-70493a02', 'ugc-1-100-69d1c860'], // 스터디라이브 UGC: 올콘 글은 지워짐
    ['2027-1-0dacacbf', '2027-1-25-9a7bdf0b'], // 데뷔캔버스 1기: 접수 1/4~1/24, 1/31은 결과 발표일
    ['g-5819313b', '2027-season-open-call-ad2f760e'], // 메타비치 해변 초대전: 상시 접수, 2026-12-31은 해를 잘못 옮긴 것(원문 2027-12-31)
    ['2026-2027-912c56c5', '2027-d3e2361e'], // 브릴리언트 콩쿠르: 같은 대회 회차, 2027년 12회차가 다 있는 쪽
    ['2026-a3282a36', '2026-137b36bb'], // 창창 창업 멘토단: 공고 제2026-42호, 주최 쪽 종료
    ['g-3167bf86', 'g-da36767f'], // 도시재생 전문인력 양성: 국토교통부 같은 사업(1단계 20.6~25.7, 2단계 26~30)
    ['g-188c92ed', 'g-6abb8260'], // 해맑음 충청센터 대학생 멘토: 두 글 모두 충청센터, 12/31
  ];
  it.each(pairs)('%s는 사라지고 옛 주소가 %s로 간다', (gone, keep) => {
    expect(by.has(gone)).toBe(false);
    expect(by.has(keep)).toBe(true);
    expect(moved[gone]?.to).toBe(keep);
  });
  it('남긴 쪽의 마감은 원문과 같다', () => {
    const due = (s: string) => by.get(s)!.deadline;
    expect([due('asia-case-competition-03e74462'), due('2026-137b36bb'), due('2027-1-25-9a7bdf0b'), due('2026-3-b3d4178d')]).toEqual(['2027-03-01', '2026-12-06', '2027-01-24', '2027-01-07']);
    for (const s of ['g-d7e34350', '2-40-d78404f5', '8-a6648308', '2027-season-open-call-ad2f760e', 'k-u-ed8a8b88']) // 매일 회차가 끝난 근거를 적고 닫은 것만 상시가 아니다(1/1 K&U)
      expect(by.get(s)).toMatchObject({ deadline: null, rolling: !fixes.get(by.get(s)!.url)?.closed });
  });
  it('이름이 닮아도 지역이나 회차가 다르면 둘 다 남는다', () => {
    for (const s of ['g-6abb8260', '2026-21fb3eb1', 'g-adbcc619', 'g-ff67735e', 'g-6dd374d6', 'rise-3bcb8fe2', 'g-b0a7dd4e', 'g-feb67ca9']) expect(by.has(s)).toBe(true);
  });
});

describe('합치면서 사라졌던 설명', () => {
  const tw = '23-5-n-east-of-taiwan-23-5-n-international-touri-c795827c';
  it.runIf(open('23-5-n-east-of-taiwan-23-5-n-international-touri-c795827c'))('대만 관광 영상은 주제 네 가지, 규격, 상금이 한국어로 있고 중국어 줄이 없다', () => {
    const t = body(tw);
    for (const w of ['자연경관 및 생태 자원', '음식, 산업 및 지역 특색 체험', '예술, 공예 및 지역 활성화 이야기', '다양한 공동체의 생활문화', '4분 이상 8분 이내', '최소 10장 이상', 'NT$50,000']) expect(t).toContain(w);
    expect(t).not.toMatch(/[\u4e00-\u9fff]/);
    expect(by.get(tw)!.eligibilityQuote).toContain('만 20세 이상');
    expect(by.get(tw)!.constraints.minAge).toBe(20);
  });
  it.runIf(open('2027-21e2106b'))('신촌 청년푸드스토어는 모집분야와 사용료 감면이 있다', () => {
    const t = body('2027-21e2106b');
    for (const w of ['식음료, 잡화, 문화콘텐츠', '70% 감면', '컨설팅']) expect(t).toContain(w);
  });
  it('합친 열린 공고 가운데 사라진 쪽에는 글이 있는데 남은 쪽만 빈 것이 없다', () => {
    const rows = shownBodies(), slugs = new Map(listings.map((l) => [l.slug, l]));
    const empty = Object.values(JSON.parse(readFileSync('data/moved.json', 'utf8')) as Record<string, { to: string; url: string }>)
      .filter((m) => { const w = slugs.get(m.to)!; return (!w.deadline || w.deadline >= today) && !rows.get(w.url)?.lines.length && (rows.get(m.url)?.lines.join('').length ?? 0) >= 100; });
    expect(empty).toEqual([]);
  });
  it('외국어 글이 길어도 한국어 글이 이긴다', () => {
    expect(textWeight('참가 작품은 북회귀선이 지나는 대만을 다룬다'.repeat(3))).toBeGreaterThan(textWeight('我們將在台灣東部花蓮和台東地區進行拍攝'.repeat(12)));
  });
});
