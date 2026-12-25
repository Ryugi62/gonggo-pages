// 12/25 정한 모양 — 제목에서 뗀 괄호 속 말을 어디에 보일지(projects/공고콕-앱인토스-2026/정한모양-괄호속말-2026-12-25.md)
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parenSlots } from '../src/application/parenSlots.ts';
import { cleanOrganizer } from '../src/domain/listingQuality.ts';
import { titleNameFull } from '@gonggokok/core';

const raw = JSON.parse(readFileSync('data/listings.json', 'utf8'));
const L: { slug: string; name: string; organizer: string | null; prize: string | null }[] = Array.isArray(raw) ? raw : raw.listings;
const bySlug = (s: string) => { const l = L.find((x) => x.slug === s); if (!l) throw new Error(s); return l; };
const of = (s: string) => { const l = bySlug(s); return parenSlots(l.name, l.organizer, l.prize); };

// 쪽 /g/ | 회색 줄 | 주최 줄 | 혜택 줄 — 정한 글 「쪽마다 나와야 하는 모양」 표 그대로
const TABLE: [string, string | null, string | null, [string, string] | null][] = [
  ['kcc-art-11-11-93b5ed88', null, '서초구립방배유스센터', null],
  ['2026-ai-ai-ahap-72fe6ad7', '대구 · 아태 AI 특화지구(AHAP) 조성 사업', null, null],
  ['2027-2027-kimes-59f8b4ba', '부산 · 국제의료기기ㆍ병원설비전시회 (2027 KIMES)', null, null],
  ['ai-12-2-18-00-24306ccb', '한양대학교', null, null],
  ['26-3-se-lh-136b8724', null, '한국토지주택공사(LH)', null],
  ['1-352c7688', null, '데이즈온(주)', null],
  ['1-761739d6', null, '주식회사 밸류아이콘 (스팟워크)', null],
  ['k-2027-15-12-13-56ef80a2', 'K-일러스트레이션페어 서울 2027', '(주)한국국제전시', null],
  ['2026-4-0b7ad668', '대전 · 이노폴리스캠퍼스 사업(원스톱 지원 센터 운영사업)', null, null],
  ['dx-3-sba-343f9f7c', null, '서울경제진흥원(SBA), 마이온컴퍼니', null],
  ['sns-1-d44d5214', null, '주식회사 밸류아이콘 (스팟워크)', null],
  ['1-20-b2091666', null, '주식회사 비누커머스 (에브리유니즈)', ['혜택', '활동비 월 20만 원']],
  ['12-21-f71609b6', '비건·할랄뷰티페어', '큐노', null],
  ['isg-16-isg-kcdc-7b2009c9', null, '(주)인터내셔널스포츠그룹(ISG), (사)한국코칭능력개발원(KCDC)', null],
  ['2026-k-da7684b3', '전북해외통상거점센터(베트남)', null, null],
  ['2027-ba1e7b79', '산업통상부 소관 산업(패키지)바우처', null, null],
  ['4-ai-01-31-2314507f', null, '세이가쿠샤코리아 주식회사', null],
  ['2026-ai-mixed-reality-ai-e588c88b', '경기 · 산업혁신기반구축사업 혼합현실(Mixed Reality) 기반 피지컬AI 자율실험 기반구축', null, null],
  ['2026-ab01967d', '울산 · 지역ㆍ산업맞춤형 일자리지원 사업(자율계정)', null, null],
  ['1-mom-dd4755c8', '맘(Mom) 편한 태교 패키지 지원', null, null],
  ['ai-1-10-00f9a71f', null, '노플랜(NOPLAN)', ['혜택', '팀당 최대 10만원']],
];

describe('괄호 속 말 — 정한 글 표 22쪽', () => {
  for (const [slug, gray, org, gain] of TABLE) {
    it(slug, () => {
      const s = of(slug);
      expect(s.gray).toBe(gray);
      expect(s.org).toBe(org);
      expect(s.gain).toEqual(gain);
    });
  }
});

describe('괄호 속 말 — 규칙', () => {
  it('마감, 접수 사이트, 우리 메모는 안 보인다', () => {
    expect(parenSlots('A 해커톤 (Devpost)', null, null).gray).toBeNull();
    expect(parenSlots('A 해커톤 (상시)', null, null).gray).toBeNull();
    expect(parenSlots('A 해커톤 (51개, 경쟁 0)', null, null).gray).toBeNull();
  });
  it('자료에 상금이 있으면 뗀 상금은 안 보이고 혜택은 보인다', () => {
    expect(parenSlots('A 공모전 (총상금 500만원)', null, '500만원').gain).toBeNull();
    expect(parenSlots('A 서포터즈 (활동비 월 20만 원)', null, '500만원').gain).toEqual(['혜택', '활동비 월 20만 원']);
    expect(parenSlots('A 공모전 (총상금 500만원)', null, null).gain).toEqual(['상금', '총상금 500만원']);
  });
  it('참가비와 작품 이름 속 돈은 혜택이 아니다', () => {
    expect(parenSlots('A 캠프 (참가비 5만원)', null, null).gain).toBeNull();
  });
  it('괄호가 제목 가운데면 지금처럼 원래 이름을 통째로 둔다', () => {
    const s = parenSlots('2027년 미국 바이오 전시회 (BIO USA 2027)한국관 참가기업 모집 공고', null, null);
    expect(s.mid).toBe(true);
    expect(s.gray).toBe('2027년 미국 바이오 전시회 (BIO USA 2027)한국관 참가기업 모집 공고');
  });
  it('제목에 남은 꾸밈말 괄호는 가운데로 안 보고 꼬리표만 회색 줄에(12/25: 2027년 (예비)마을기업)', () => {
    const s = parenSlots('[부산] 2027년 (예비)마을기업 모집 공고', null, null);
    expect(s.mid).toBe(false);
    expect(s.gray).toBe('부산');
  });
  it('주최 칸이 있으면 바꾸지 않는다(화면에만 쓴다)', () => {
    expect(of('12-21-f71609b6').org).toBe('큐노');
  });
});

describe('보다가 찾은 자료 문제', () => {
  it('목록 미노출은 주최가 아니다', () => {
    expect(cleanOrganizer('목록 미노출')).toBeNull();
    for (const s of ['g-e766b4b8', 'g-2c70879f', 'ai-dad84e20', 'ott-fe1b1195']) expect(bySlug(s).organizer).toBeNull();
  });
  it('제목 끝에 분야가 남지 않는다', () => {
    expect(titleNameFull('[고용노동부] 2026년 당진시 청년도전지원사업 분야 : 기타')).toBe('2026년 당진시 청년도전지원사업');
    expect(titleNameFull('[CCOMA] 여성 패션 브랜드 꼼마 앰버서더·서포터즈 모집 분야 : 대외활동/서포터즈')).toBe('여성 패션 브랜드 꼼마 앰버서더·서포터즈 모집');
    const left = L.filter((l) => /\s분야$/.test(titleNameFull(l.name)));
    expect(left.map((l) => l.slug)).toEqual([]);
  });
});

// 12/25 검수 r1 감점 셋: 회색 줄에 같은 말 두 번, 상금 낱말 두 번, D-로 쓴 마감
describe('검수 r1 감점 고침', () => {
  const REGION = /^(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)$/;
  const sq = (s: string) => s.replace(/[^0-9A-Za-z가-힣]/g, '').toLowerCase();
  it('회색 줄에 같은 말이 두 번 안 나온다(지역 꼬리표는 뺌)', () => {
    const bad: string[] = [];
    for (const l of L) {
      const g = parenSlots(l.name, l.organizer, l.prize);
      if (!g.gray || g.mid) continue;
      const w = g.gray.split(/ · |, /).map(sq).filter(Boolean);
      if (w.some((x, i) => w.some((y, j) => i !== j && !REGION.test(x) && y.includes(x)))) bad.push(`${l.slug} ${g.gray}`);
    }
    expect(bad).toEqual([]);
  });
  it('꼬리표 속 괄호를 뒤쪽 괄호로 안 읽는다', () => {
    expect(of('sesac-9-ai-4-58a8593b').gray).toBe('새싹(SeSAC) 강서 9기 · 서울경제진흥원 / 듀코젠');
    expect(of('etri-embedded-sw-12-11-afffc257').gray).toBe('무료교육 · 수료증 발급 · 한국전자통신연구원');
    expect(of('sm-ai-sm-x-bc5c64e0').gray).toBe('SM유니버스x코스모');
  });
  it('상금 줄 값에 상금 낱말을 또 안 쓴다', () => {
    expect(of('47-69-5-27916f45').gain).toEqual(['상금', '5천만 원']);
    expect(of('30-2027-pnr-tour-1ca01d26').gain).toEqual(['상금', '30만 원']);
  });
  it('D-1 꼴 마감은 안 보인다', () => {
    expect(of('d-1-11-c3f4bfcc').gray).toBeNull();
  });
});

// 12/25 20시 더한 7-1번 — 사람이나 팀 수만인 말은 회색 줄이 아니라 정보 줄 모집(자격 바로 다음, 혜택·상금보다 위)
describe('사람 수 줄 — 정한 글 7-1번', () => {
  const COUNT: [string, string | null, string][] = [
    ['zeropick-1-30-ce057b91', null, '30명'],
    ['1-100-23b2eacc', '온라인', '선착순 100명'],
    ['1-2-3-0cbdfe8b', '서울 관악구', '3명'],
  ];
  it.each(COUNT)('%s', (slug, gray, count) => {
    const s = of(slug);
    expect(s.gray).toBe(gray);
    expect(s.count).toBe(count);
  });
  it('꼴: 앞에 선착순·총·최대·약, 끝에 내외·이내·모집, 팀도', () => {
    for (const [p, c] of [['총 10팀', '총 10팀'], ['00명 내외', null], ['약 20명 이내', '약 20명 이내'], ['최대 5팀 모집', '최대 5팀 모집'], ['1,000명', '1,000명']] as const) {
      expect(parenSlots(`시험 체험단 (${p})`, '주최', null).count).toBe(c);
    }
  });
  it('수가 둘 이상이면 한 줄에 쉼표로', () => {
    const s = parenSlots('시험 체험단 (1차 30명, 2차 20명)', '주최', null);
    expect(s.count).toBe('1차 30명, 2차 20명');
    expect(s.gray).toBe(null);
  });
  it('0명, 숫자 없는 명은 안 보인다(회색 줄에도)', () => {
    for (const p of ['0명', '○명', 'O명']) {
      const s = parenSlots(`시험 체험단 (${p})`, '주최', null);
      expect(s.count).toBe(null);
      expect(s.gray).toBe(null);
    }
  });
  it('돈 말이 섞이면 혜택(팀당 최대 10만원)', () => {
    const s = parenSlots('시험 공모전 (팀당 최대 10만원)', '주최', null);
    expect(s.count).toBe(null);
    expect(s.gain).toEqual(['혜택', '팀당 최대 10만원']);
  });
  it('전체 쪽에서 회색 줄에 사람 수가 남은 곳 0', () => {
    const left = L.map((l) => [l.slug, parenSlots(l.name, l.organizer, l.prize)] as const)
      .filter(([, s]) => !s.mid && s.gray && /(?:^|[,·]\s*)(?:선착순|총|최대|약)?\s*\d[\d,]*\s*(?:명|팀)(?:\s*(?:내외|이내|모집))?(?=\s*(?:[,·]|$))/.test(s.gray));
    expect(left.map(([s]) => s)).toEqual([]);
  });
});
