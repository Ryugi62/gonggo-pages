import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { confirmElig, isClassCell, saysAnyone, saysCollege, withoutCell } from '../src/domain/eligConfirm.ts';
import { audienceOf } from '../src/domain/bodyElig.ts';
import { LATE_HEAD, readLate, shownBodies } from '../src/adapters/bodyStore.ts';

const C = { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true } as any;
const L = (o: any = {}) => ({ name: '공모전', tags: ['누구나'], eligibilityQuote: null, constraints: C, ...o }) as any;
const see = (l: any, said: string[], narrow: string | null = null, lands: string[] = []) => { const r = confirmElig(l, said, narrow, lands); return { r, shown: audienceOf({ ...l, ...r }) }; };

describe('SPEC §67 — 「누구나」「대학생」은 원문이 그 말뿐일 때만', () => {
  it('원문이 누구나라고만 하면 누구나', () => {
    for (const s of ['누구나', '대한민국 국민 누구나', '참가 자격: 제한 없음', '나이, 성별, 국적 제한 없음', '개인 또는 3인 이내 팀 누구나']) expect(saysAnyone(s), s).toBe(true);
  });
  it('조건이 하나라도 남으면 누구나가 아니다', () => {
    for (const s of ['만 19세 이상 누구나', '창원시민 누구나', '연령 제한 없음', '국민노후에 관심 있는 교사 누구나', '누구나(기존 수상자 제외)', '미등단 신인 누구나']) expect(saysAnyone(s), s).toBe(false);
  });
  it('대학생도 전공·지역·학년이 붙으면 단정하지 않는다', () => {
    expect(saysCollege('전국 대학(원)생 누구나 (휴학생, 졸업예정자 포함)')).toBe(true);
    for (const s of ['부산 소재 대학 재학생', '간호학과 대학생', '대학교 3학년 이상 재학생']) expect(saysCollege(s), s).toBe(false);
  });
  it('확인 못 하면 화면은 대상을 적지 않고, 거르기 태그와 unsure만 남긴다', () => {
    const { r, shown } = see(L({ tags: ['대학생'] }), ['부산 소재 대학 재학생']);
    expect(shown).toEqual([]); expect(r.constraints.unsure).toBe(true); expect(r.constraints.studentOnly).toBe(false); expect(r.tags).toContain('대학생');
  });
  it('자격 칸 밖에 사람을 가리는 줄이 있으면 누구나가 아니다', () => expect(see(L(), ['누구나'], '만 39세 이하만 신청 가능').shown).toEqual([]));
  it('확인된 대학생만 studentOnly, 다른 사람도 받으면 아니다', () => {
    expect(confirmElig(L({ tags: ['대학생'] }), ['전국 대학생'], null).constraints.studentOnly).toBe(true);
    expect(confirmElig(L({ tags: ['대학생'] }), ['대학생, 일반인'], null).constraints.studentOnly).toBe(false);
  });
  it('다른 나라만 받으면 한국어로, 나라가 둘이거나 세계면 말하지 않는다', () => {
    expect(see(L({ tags: ['대학생'] }), ['Open to all college students across India.']).shown).toEqual(['인도에 있는 학교 학생만']);
    expect(see(L({ tags: ['대학생'] }), ['Open to students from India and Nepal.']).shown).toEqual([]);
    expect(see(L({ tags: ['대학생'] }), ['Open to students across India and worldwide.']).shown).toEqual([]);
  });
  it('자격 줄 밖의 「인도 550개 대학이 왔다」는 자격이 아니다', () => expect(see(L(), ['Teams of 2-4'], null, ['Last year students from 550 colleges across India joined.']).r.constraints.abroad).toBeUndefined());
  it('분류칸은 원문 문장이 아니라 화면에 싣지 않는다', () => {
    expect(isClassCell('대상 제한 없음')).toBe(true); expect(isClassCell('Eligibility: All')).toBe(true); expect(isClassCell('전국 고등학생 중 2팀')).toBe(false);
    expect(withoutCell(L({ eligibilityQuote: 'Eligibility: All', constraints: { ...C, unsure: true } })).eligibilityQuote).toBeNull();
  });
  it('두 번 돌려도 같다', () => {
    for (const s of [['부산 소재 대학 재학생'], ['누구나'], ['전국 대학생']]) { const a = L({ tags: ['대학생', '누구나'] }), b = { ...a, ...confirmElig(a, s, null) }; expect({ ...b, ...confirmElig(b, s, null) }).toEqual(b); }
  });
});

describe('SPEC §67 — 접수 뒤에 낼 날', () => {
  const b = new Map([['u', { url: 'u', lines: ['소개'], at: '' }]]);
  it('사람이 옮긴 줄을 끝에 붙이고, 끈 주소는 비운다', () => {
    expect(shownBodies(b, [{ url: 'u', lines: ['완성본 제출: 3. 5.'], checkedAt: '' }], []).get('u')!.lines).toEqual(['소개', LATE_HEAD, '완성본 제출: 3. 5.']);
    expect(shownBodies(b, [], ['u']).get('u')!.lines).toEqual([]);
  });
  it.runIf(existsSync('data/listings.json'))('같은 대회의 사본이 하나만 닫혀 있지 않다 — AMT 크리스마스 네 쪽', () => {
    const ls = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings.filter((l: any) => /AMT 크리스마스/.test(l.name));
    for (const l of ls) expect(l.deadline, l.slug).toBe('2026-12-20');
    expect(readLate().length).toBeGreaterThanOrEqual(18);
  });
});
