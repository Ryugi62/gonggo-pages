// 12/22 검수 r1 웹 입구 데이터 막힘 4건 중 웹 쪽 3건(제목 자기 끼움·「공모사업 … 멘토 모집」 분류·자격 선택지 목록 인용)
import { describe, it, expect } from 'vitest';
import { scrubTitle } from '../src/domain/titleScrub.ts';
import { refineCategory } from '../src/domain/listingQuality.ts';
import { isOptionListQuote, tidyOptionList } from '../src/domain/quoteScrub.ts';
import { mergeListings } from '../src/application/mergeListings.ts';

const mk = (o: any) => ({
  slug: 's', name: 'x', category: '공모전', kind: '공모', deadline: '2026-12-30', deadlineTime: null, rolling: false,
  url: 'https://x.test/s', organizer: null, prize: null, eligibilityQuote: null, tags: [],
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false }, clauses: [], aiUse: 'UNSTATED', ...o,
}) as any;

describe('제목 자기 끼움 복구', () => {
  it('제목 가운데에 같은 제목이 통째로 끼어든 꼴을 원래 제목으로', () => {
    expect(scrubTitle('CICA 미술관 국제전 “Nature 202CICA 미술관 국제전 “Nature 2027” 공모7” 공모').name).toBe('CICA 미술관 국제전 “Nature 2027” 공모');
  });
  it('정상 제목·반복 낱말 제목은 그대로', () => {
    for (const t of ['CICA 미술관 국제전 “Nature 2027” 공모', '노래 노래 노래 공모전', '아아', 'AI AI 해커톤']) expect(scrubTitle(t).name).toBe(t);
  });
});

describe('§109 오디션으로 뽑는 장학생 모집', () => {
  it('공모전으로 들어와도 장학으로 둔다', () => {
    expect(refineCategory('공모전', '2027 빛의소리 영아티스트 오디션 장학생 모집 (~12/31)')).toBe('장학');
    expect(refineCategory('공모전', '[한국증권금융 꿈나눔재단] 희망 Dream Next 2027 음악영재 선발 오디션 (SEED 2기 장학생 모집)')).toBe('장학');
  });
  it('장학생을 뽑는 글이 아니면 그대로', () => {
    for (const n of ['뮤즈월드음악 전국장학콩쿠르', '신인 가수 오디션', '장학생 선발 논문 공모전']) expect(refineCategory('공모전', n), n).toBe('공모전');
    expect(refineCategory('공모전', '장학생 모집 홍보 서포터즈 모집')).toBe('대외활동');
  });
});

describe('「공모사업」 모집 글 분류', () => {
  it('공모사업의 멘토 모집은 대외활동', () => {
    expect(refineCategory('공모전', '2차 사랑의 열매 공모사업 마음한켠 또토링 멘토 모집')).toBe('대외활동');
  });
  it('공모전·작품 모집은 그대로 공모전', () => {
    expect(refineCategory('공모전', '청소년 사진 공모전 작품 모집')).toBe('공모전');
    expect(refineCategory('공모전', '지역 공모사업 아이디어 공모전')).toBe('공모전');
  });
});

describe('자격 선택지 목록 인용', () => {
  it('사이트 대상 선택지를 통째로 옮긴 인용은 자격 인용이 아니다', () => {
    expect(isOptionListQuote('대학생, 대학원생, 일반인, 지역 제한, 기타')).toBe(true);
    expect(isOptionListQuote('어린이 초등학생 중학생 고등학생 동 연령대 청소년 대학생 대학원생 일반인 제한 없음')).toBe(true);
  });
  it('실제 자격 문장·짧은 대상 목록은 그대로', () => {
    expect(isOptionListQuote('대학생, 대학원생, 일반인')).toBe(false);
    expect(isOptionListQuote('대학생, 대학원생, 일반인, 기타')).toBe(false);
    expect(isOptionListQuote('● 참가 자격 - 전 세계의 작가, 학자, 연구자 및 예술가를 대상')).toBe(false);
    expect(isOptionListQuote('전국 대학생 및 대학원생(휴학생 포함), 기타 청년 누구나')).toBe(false);
  });
  it('「제한 없음」 목록은 그 말만, 「지역 제한」이 낀 목록은 버린다', () => {
    expect(tidyOptionList('어린이 초등학생 중학생 고등학생 동 연령대 청소년 대학생 대학원생 일반인 제한 없음')).toBe('제한 없음');
    expect(tidyOptionList('대학생, 대학원생, 일반인, 지역 제한, 기타')).toBeNull();
    expect(tidyOptionList('대학생, 대학원생, 일반인')).toBe('대학생, 대학원생, 일반인');
  });
  it('공개 목록에서 그 인용과 그 인용에서 나온 칩을 함께 뺀다', () => {
    const [l] = mergeListings([], [mk({ eligibilityQuote: '대학생, 대학원생, 일반인, 지역 제한, 기타', tags: ['대학생', '누구나'], constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true } })]);
    expect(l.eligibilityQuote).toBeNull();
    expect(l.tags).toEqual([]);
    expect(l.constraints.open).toBe(false);
  });
});

// 12/22 15:02 검수 r2 — 원문 대조(요즘것들·링커리어·올콘)로 모임·교육 프로젝트·대외활동·포럼·청년 프로그램 5건 모두 공모전 아님
describe('모임·교육·행사 글 분류(검수 r2)', () => {
  it('원문이 공모가 아닌 5건은 대외활동', () => {
    for (const n of ['✍️글쓰기 모임 [낙서장]', '한국대학생인재협회 11주 MD실무프로젝트', '한국대학생인재협회 무스펙도 가능한 인사HR 대외활동 11주', '제16차 미래 건강전략 포럼', '인천 혼밥하는 자취생 주목! 요리하고 맛있게 먹는 청년 프로그램'])
      expect(refineCategory('공모전', n)).toBe('대외활동');
  });
  it('공모·작품을 내는 글은 그대로 공모전', () => {
    for (const n of ['청년 프로그램 아이디어 공모전', '포럼 슬로건 공모', '글쓰기 모임 수필 작품 모집', '대학생 교육 콘텐츠 경진대회', '2027 신춘문예'])
      expect(refineCategory('공모전', n)).toBe('공모전');
  });
});
describe('모임 글 경계(검수 r2 전수)', () => {
  it('동아리원·소모임·워크숍 참가자 모집은 대외활동, 버그바운티는 공모전', () => {
    expect(refineCategory('공모전', '부산 영화, 전시회 동아리 보고 나누다 에서 동아리원 모집')).toBe('대외활동');
    expect(refineCategory('공모전', 'AI로 만드는 나만의 책 20대 창작 소모임 어쩌다 작가 상시모집')).toBe('대외활동');
    expect(refineCategory('공모전', 'HackerOne 공개 바운티 프로그램(222개)')).toBe('공모전');
    expect(refineCategory('공모전', '2027 서울공예박물관 시민소통 공예프로그램 전시 작가 공모')).toBe('공모전');
  });
});

// 12/22 15:13 검수 r3 — 원문 대조: 11주 마케터 실무 활동(올포영 KAT 50기)·국비 교육 과정(K-디지털트레이닝)·리빙랩 참여자 모집(지역밀착형)은 대외활동,
// 오퍼레이션 키노는 작품 제작·지원작 선정·시상이 있는 영상 공모라 공모전 그대로. 부산 AI 영상은 원문 마감이 두 곳 다 12/23인데 옛 사본만 12/24로 남아 두 줄.
describe('교육·실무 활동 글 분류(검수 r3)', () => {
  it('원문이 공모가 아닌 글은 대외활동', () => {
    for (const n of [
      '[전공무관! 무스펙 탈출!] 인스타그램부터 유튜브까지, 11주 만에 실전 브랜드 마케터 도전!',
      '인스타그램부터 유튜브까지, 11주 만에 실전 브랜드 마케터 도전!',
      '비전공자도 가능한 3D 콘텐츠 제작 과정, 내일배움카드로 시작하세요',
      '「2026 지역밀착형 사회문제 해결지원 프로젝트」',
      '한국대학생인재협회 | AI 왕초보도 가능! AI로 영업·마케팅 프로젝트 직접 실행! 실무경험부터 포트폴리오까지',
      '[미래에셋금융서비스] MVP 금융스쿨 Winter과정(~12/31)',
      '가구설계 및 제작기술인 양성과정',
    ]) expect(refineCategory('공모전', n), n).toBe('대외활동');
  });
  it('단체·학교에 돈을 주는 펀드는 지원사업', () => {
    expect(refineCategory('공모전', '[2026 아마존 코리아 커뮤니티 펀드] 인천·울산 비영리단체·학교·대학·도서관 프로젝트 지원 (최대 1,400만 원)')).toBe('지원사업');
  });
  it('작품을 내는 공모·대회는 그대로 공모전', () => {
    for (const n of ['[부산국제단편영화제] 오퍼레이션 키노 16기 참가자 모집', '교육 과정 개선 아이디어 공모전', '청년 지원 프로젝트 슬로건 공모', '11주 챌린지 영상 경진대회', '포트폴리오 작품 공모'])
      expect(refineCategory('공모전', n), n).toBe('공모전');
  });
});
describe('옛 사본 마감 정합(검수 r3)', () => {
  it('새 목록에 없는 옛 공고가 새 공고와 괄호 밖 이름이 같고 마감이 3일 안이면 새 마감을 따른다', () => {
    const prev = [mk({ slug: 'old', name: '[부산과학기술대학교·KNN] 2026 부산 미래 직업·평생교육 AI 영상 공모전', deadline: '2026-12-24', url: 'https://w.test/1' })];
    const fresh = [mk({ slug: 'new', name: '2026 부산 미래 직업·평생교육 AI 영상 공모전 (부산과기대·KNN)', deadline: '2026-12-23', url: 'https://t.test/2' })];
    const out = mergeListings(prev, fresh);
    expect(out.find((l) => l.slug === 'old')!.deadline).toBe('2026-12-23');
  });
  it('이름이 다르거나 마감이 멀면 옛 값 그대로', () => {
    const prev = [mk({ slug: 'a', name: '제6회 인천공항 여행 공모전', deadline: '2026-11-30', url: 'https://w.test/a' }), mk({ slug: 'b', name: '부산 영상 공모전', deadline: '2026-12-01', url: 'https://w.test/b' })];
    const fresh = [mk({ slug: 'c', name: '제7회 인천공항 여행 공모전', deadline: '2026-11-29', url: 'https://t.test/c' }), mk({ slug: 'd', name: '부산 영상 공모전', deadline: '2026-12-20', url: 'https://t.test/d' })];
    const out = mergeListings(prev, fresh);
    expect(out.find((l) => l.slug === 'a')!.deadline).toBe('2026-11-30');
    expect(out.find((l) => l.slug === 'b')!.deadline).toBe('2026-12-01');
  });
});
describe('옛 사본 마감 정합 — 이른 날(검수 r3)', () => {
  it('새 공고가 하루 늦으면 새 공고를 옛 사본의 이른 날로(링커리어 원문 02-24)', () => {
    const prev = [mk({ slug: 'old', name: '(18만원-돈의 설계자 시즌1) 웹툰 캐릭터 & 네이밍 공모전', deadline: '2027-02-24', url: 'https://l.test/1' })];
    const fresh = [mk({ slug: 'new', name: '웹툰 캐릭터 & 네이밍 공모전 [돈의 설계자]', deadline: '2027-02-25', url: 'https://w.test/2' })];
    const out = mergeListings(prev, fresh);
    expect(out.map((l) => l.deadline)).toEqual(['2027-02-24', '2027-02-24']);
  });
  it('둘 다 새 공고면 건드리지 않는다', () => {
    const fresh = [mk({ slug: 'x', name: '부산 미래 직업 AI 영상 공모전', deadline: '2026-12-23', url: 'https://a.test/1' }), mk({ slug: 'y', name: '부산 미래 직업 AI 영상 공모전!', deadline: '2026-12-24', url: 'https://b.test/2' })];
    expect(mergeListings([], fresh).map((l) => l.deadline)).toEqual(['2026-12-23', '2026-12-24']);
  });
});
describe('옛 사본 마감 정합 — 괄호가 가르는 행사(검수 r3)', () => {
  it('괄호 밖 한글이 6자 미만이면 엮지 않는다', () => {
    const prev = [mk({ slug: 'old', name: 'BrandStorm - Prelims(Chandigarh)', deadline: '2027-01-08', url: 'https://u.test/1' })];
    const fresh = [mk({ slug: 'new', name: 'BrandStorm - Prelims(Delhi)', deadline: '2027-01-07', url: 'https://u.test/2' })];
    expect(mergeListings(prev, fresh).find((l) => l.slug === 'old')!.deadline).toBe('2027-01-08');
  });
});
describe('옛 사본 마감 정합 — 「참여자 모집」 꼬리(검수 r3)', () => {
  it('이름 끝 「참여자 모집」만 다른 옛 사본도 이른 날로(위비티 원문 12/27)', () => {
    const prev = [mk({ slug: 'old', name: '2026 지역밀착형 사회문제 해결지원 프로젝트 참여자 모집', deadline: '2026-12-28', url: 'https://w.test/1' })];
    const fresh = [mk({ slug: 'new', name: '2026 지역밀착형 사회문제 해결지원 프로젝트', deadline: '2026-12-27', url: 'https://t.test/2' })];
    expect(mergeListings(prev, fresh).find((l) => l.slug === 'old')!.deadline).toBe('2026-12-27');
  });
});
