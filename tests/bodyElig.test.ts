// SPEC §66 AC-66-19 — 분류칸 「제한 없음」보다 원문 자격(12/23 직접 눌러 보다 발견: 1919 오디션 「누구나」 ↔ 「남성 20대~40대」)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { alsoOthers, audienceOf, eligFromBody, listTargets, tidyElig } from '../src/domain/bodyElig.ts';
import { readBodies } from '../src/adapters/bodyStore.ts';

const run = (lines: string[], head = '지원자격', tags = ['대학생', '누구나']) => eligFromBody({ name: '공모', tags }, ['## 주제', '자유', `## ${head}`, ...lines, '## 시상', '100만원']);

describe('원문 자격이 분류보다 먼저', () => {
  it.each([
    ['남성 20대~40대/여성 20대~30대 초반'], ['중·고등학교 미술 선생님'], ['제주도민 누구나'], ['만 19~29세 서울/경기 청년 누구나'],
    ['전국 대학교 재학생 및 휴학생 전공 및 학년 제한 없음'], ['20대 (직장인 / 대학생 무관), 수도권 거주'],
  ])('「%s」는 누구나가 아니다', (x) => { const e = run([x])!; expect(e.tags).not.toContain('누구나'); expect(e.eligibilityQuote).toBe(x); expect(e.constraints.open).toBe(false); });
  it.each([
    ['누구나'], ['만 14세 이상 개인 또는 팀'], ['국적, 성별, 학력, 나이 제한 없음'], ['대한민국 국내 거주 누구나'], ['유치부, 초등부, 중.고등부, 일반'],
    ['- 만 19세 이상 성인 누구나! - SNS를 쓰는 분'], ['국내 거주자 누구나 참여 가능, 만 14세 미만은 법정대리인 동의 후 참여'],
  ])('「%s」는 그대로 둔다', (x) => expect(run([x])).toBeNull());
  it('나이만 판정에 쓴다', () => expect(run(['만 19세 이상 34세 이하의 청년'])).toMatchObject({ tags: ['청년'], constraints: { minAge: 19, maxAge: 34, studentOnly: false, business: null } }));
  it('「대학생은 응모할 수 없음」을 대학생 공고라 하지 않는다', () => expect(run(['전국 초, 중, 고등학생. (대학생은 응모할 수 없음)'])!.tags).toEqual([]));
  it('성인이 드는 청소년 나이는 인용을 비우고 나이로 판정한다', () => expect(run(['9세 ~ 24세 이하 청소년'])).toMatchObject({ eligibilityQuote: null, constraints: { minAge: 9, maxAge: 24 } }));
  it('시상·유의 묶음은 자격이 아니다', () => expect(run(['청년 1명'], '수상 대상')).toBeNull());
  it('이미 다른 분류인 공고는 건드리지 않는다', () => expect(run(['전국 대학생'], '지원자격', ['대학생', '창업자'])).toBeNull());
  it('「대학생(휴학생 제외)」는 대학생 공고다', () => expect(run(['참여 대학생(휴학생 제외) 4인 이내'])!.tags).toEqual(['대학생']));
});

it('실린 자료 전수: 원문 자격과 어긋나는 「누구나」 0', () => {
  const b = readBodies();
  const bad = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings.filter((l: { url: string; name: string; tags: string[]; eligibilityQuote: string | null }) => audienceOf(l).includes('누구나') && eligFromBody(l, b.get(l.url)?.lines ?? [], b.get(l.url)?.who));
  expect(bad.map((l: { slug: string }) => l.slug)).toEqual([]);
});

// 12/23 독립 채점 세 건의 막힘 — 자격이 좁거나 넓게 나오고, 기계 값이 그대로 보임
describe('채점에서 나온 자격 꼴 (12/23)', () => {
  const l = (tags: string[], eligibilityQuote: string | null, name = '공모') => ({ name, tags, eligibilityQuote });
  it('기계가 적은 칸은 사람 말로 — 0~99999는 빼고 「Unstop 필터」는 뗀다', () => {
    expect(tidyElig('연령 0~99999 · 학력 제한없음 · 취업 제한없음 · 도내 중독자 및 가족 등')).toBe('학력 제한없음 · 취업 제한없음 · 도내 중독자 및 가족 등');
    expect(tidyElig('연령 19~39 · 학력 제한없음')).toBe('연령 19~39세 · 학력 제한없음');
    expect(tidyElig('Unstop 필터 Engineering Students, Law')).toBe('Eligibility: Engineering Students, Law');
    expect(tidyElig('연령 0~99999')).toBeNull(); expect(tidyElig('만 19~39세 청년')).toBe('만 19~39세 청년');
  });
  it('나이나 대상이 적힌 정책은 「누구나」가 아니고, 아이 나이로 어른을 막지 않는다', () => {
    expect(eligFromBody(l(['청년', '누구나'], '연령 19~39세 · 학력 제한없음 · 취업 제한없음'), [])).toMatchObject({ tags: ['청년'], constraints: { minAge: 19, maxAge: 39 } });
    expect(eligFromBody(l(['누구나'], '연령 1~6세 · 학력 제한없음'), [])).toMatchObject({ tags: [], constraints: { minAge: null, maxAge: null } });
    expect(eligFromBody(l(['누구나'], '학력 제한없음 · 취업 제한없음'), [])).toBeNull();
  });
  it('싣지 못한 묶음에 나이가 있어도 읽는다(oda 만 19~34세)', () => expect(eligFromBody(l(['누구나'], '대상 제한 없음'), ['공모전을 엽니다'], ['만 19세~34세 청년 (개인 또는 팀)'])).toMatchObject({ tags: ['청년'], constraints: { minAge: 19, maxAge: 34 } }));
  it('유의사항에만 적힌 장애 요건도 자격이다, 인식 개선 공모는 아니다', () => {
    const line = '장애인복지법 제32조 규정에 의한 지적장애인 또는 자폐성장애인';
    expect(eligFromBody(l(['누구나'], '제한없음', '발달장애인 미술공모전'), ['## 공통 유의사항', line])).toMatchObject({ eligibilityQuote: line, tags: [] });
    expect(eligFromBody(l(['누구나'], '제한없음', '장애인 인식개선 공모전'), ['## 유의사항', line])).toBeNull();
  });
  it('대학생 말고도 받으면 「대학생 등」, 대학생만이면 그대로', () => {
    for (const q of ['대학생 및 대구시민 30명', '20대 (직장인 / 대학생 무관)', '대학생, 대학원생, 졸업 후 3년 이내', '부산·경남 지역 거주자 및 지역 대학생', '청소년, 대학생', '강원특별자치도민 도내 대학 재학생(휴학생 포함)']) expect(audienceOf(l(['대학생', '신입생'], q)), q).toEqual(['대학생 등']);
    for (const q of ['전국 대학생', '대학생(졸업생 제외)', '재학생, 졸업예정자', '청소년 자원봉사에 관심있는 대학생', '서울 거주 대학생 강북구민 우대', '대학 재학생 중 대전 거주자 또는 대전 소재 대학 학생']) expect(alsoOthers(q), q).toBe(false);
  });
  it('자격 칸이 「대학생」뿐이면 원문 자격을 옮긴다(LOTTE)', () => expect(eligFromBody(l(['대학생'], '대학생'), [], ['대학생, 대학원생, 졸업 후 3년 이내 지원자'])).toMatchObject({ tags: ['대학생'], eligibilityQuote: '대학생, 대학원생, 졸업 후 3년 이내 지원자', constraints: { studentOnly: false } }));
  it('자격 칸에만 적힌 나이도 본다', () => expect(eligFromBody(l(['청년', '누구나'], '- 전 세계 만 14세 ~ 26세 (학생 여부 무관)'), [])!.tags).not.toContain('누구나'));
  it('「모든 사람에게 열려 있다」는 누구나다', () => expect(eligFromBody(l(['누구나'], null), [], ['이 조에 명시된 사람을 제외하고 모든 사람에게 열려 있습니다. 거주지 기준 미성년자는 동의가 필요합니다'])).toBeNull());
});
describe('영어 공고는 분류칸보다 원문 자격 문장이 먼저 (12/23 실조작 검수)', () => {
  const f = (tags: string[], q: string, said: string[]) => eligFromBody({ name: 'x', tags, eligibilityQuote: q }, [], said);
  it('DSA WAR: 「All」인데 원문은 대학생', () => {
    expect(f([], 'Eligibility: All', ['Open to all college students across India.'])).toMatchObject({ eligibilityQuote: 'Open to all college students across India.', tags: ['대학생'] });
  });
  it('모두 받으면 「대학생」으로 줄이지 않고, 자격이 없는 줄이면 건드리지 않는다', () => {
    expect(f(['대학생'], 'Eligibility: Undergraduate', ['Eligibility: Open to ALL'])).toMatchObject({ eligibilityQuote: 'Open to ALL', tags: ['누구나'] });
    expect(f(['대학생'], 'Eligibility: Undergraduate', ['Participation is open to teams of 2 members only.'])).toBeNull();
  });
  it('「대학생 등」은 다른 사람도 받을 때만', () => {
    const a = (q: string) => audienceOf({ tags: ['대학생'], eligibilityQuote: q });
    expect(a('Eligibility: Undergraduate, Fresher')).toEqual(['대학생 등']);
    expect(a('Open to college students. Working professionals are not eligible.')).toEqual(['대학생']);
    expect(audienceOf({ tags: [], eligibilityQuote: 'Eligibility: All' })).toEqual([]); // 분류칸은 원문 문장이 아니다(§67)
  });
  it('「Students only」면 「누구나」가 아니고, 원문이 전 국민이면 제목의 「청년」이 아니다', () => {
    expect(f(['대학생', '누구나'], 'Ages 13+ only · Students only', [])?.tags).toEqual(['대학생']);
    expect(f(['청년'], '', ['전 국민 / 개인 또는 2~3인 팀'])?.tags).toEqual(['누구나']);
    expect(f(['누구나'], '대상 제한 없음', ['시각예술분야에서 활동중인 작가', '개인전 또는 단체전 1회 이상 참가자'])?.tags).toEqual([]);
  });
});

it('실린 자료 전수: 화면에 기계 값(0~99999·Unstop 필터) 0', () => {
  const rows = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings.filter((x: { eligibilityQuote: string | null; clauses: { quote: string }[] }) => /9{5}|Unstop\s*필터/.test([x.eligibilityQuote, ...x.clauses.map((c) => c.quote)].join('\n')));
  expect(rows).toEqual([]);
});

describe('목록 행의 대상(§67 AC-67-7) — 확인 못 한 공고는 「신입생」만 남기지 않는다', () => {
  const row = (tags: string[], constraints: { abroad?: string | null; unsure?: boolean } = {}) => listTargets({ tags, eligibilityQuote: null, constraints });
  it('확인 못 한 대학생 공고는 신입생도 적지 않고 확인된 대상만 남긴다', () => {
    expect(row(['대학생', '신입생'], { unsure: true })).toEqual([]);
    expect(row(['대학생', '청년', '신입생'], { unsure: true })).toEqual(['청년']);
  });
  it('다른 나라만 받는 공고에도 붙이지 않는다', () => {
    expect(row(['대학생', '신입생'], { abroad: '인도에 있는 학교 학생만' })).toEqual(['인도에 있는 학교 학생만']);
  });
  it('확인된 대학생 공고는 그대로', () => {
    expect(row(['대학생', '신입생'])).toEqual(['대학생', '신입생']);
    expect(listTargets({ tags: ['대학생', '신입생'], eligibilityQuote: '대학생 및 대구시민 30명' })).toEqual(['대학생 등', '신입생']);
  });
});
