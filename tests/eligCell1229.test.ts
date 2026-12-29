// SPEC §117 — 본문에 있는 자격을 자격 칸에도 싣는다
import { describe, expect, it } from 'vitest';
import { canApply } from '../src/application/canApply.ts';
import { toCoreListing } from '../src/application/startFlow.ts';
import { labelWho } from '../src/domain/bodyElig.ts';
import { whoSaid } from '../src/domain/bodyExtract.ts';
import { confirmElig, isClassCell } from '../src/domain/eligConfirm.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';

const all = readListings(LISTINGS_PATH).listings;
const find = (slug: string) => all.find((x) => x.slug === slug);
describe('AC-117-1 이름표가 붙은 한 줄', () => {
  it.each([
    ['[1] 모집대상: 프로그램 기획에 관심 있는 대학(원)생', '프로그램 기획에 관심 있는 대학(원)생'],
    ['지원 자격 : 3회 참여할 수 있는 대학생', '3회 참여할 수 있는 대학생'],
    ['Eligibility: College students from all over the country', 'College students from all over the country'],
  ])('%s', (line, said) => expect(labelWho(['소개 글', line])).toEqual([said]));
  it.each(['Eligibility / team size: TBC', 'Eligibility: Each team of 2 to 3', '대상 : 150만 원 (1건)', '시상 대상: 대학생', '## 모집 대상'])('자격이 아닌 줄 %s', (line) => expect(labelWho([line])).toEqual([]));
  it('Eligibility 이름표를 떼어 분류칸으로 읽히지 않는다', () => {
    const c = { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false, unsure: true };
    const q = confirmElig({ name: 'x', tags: [], eligibilityQuote: null, constraints: c } as never, ['Eligibility: Open to all college students.'], null).eligibilityQuote!;
    expect(q).toBe('Open to all college students.'); expect(isClassCell(q)).toBe(false);
  });
});
describe('AC-117-2·3 실린 자료', () => {
  it('서울YMCA 자원지도자는 대학(원)생을 자격 칸에 싣는다', () => { const l = find('ymca-15-ddc6512a'); if (!l) return; expect(l.eligibilityQuote).toContain('관심 있는 대학(원)생'); expect(l.tags).toContain('대학생'); });
  it('줄마다 나뉘고 끝까지 있다', () => { const l = find('2026-d1145ff5'); if (!l) return; expect(l.eligibilityQuote!.split('\n')).toHaveLength(6); });
  it('성인 봉사는 대학생 거르기에 남는다', () => { const l = find('1365-777815ec'); if (!l) return; expect(l.eligibilityQuote!.split('\n')[0]).toBe('성인'); expect(l.tags).toContain('대학생'); });
});
describe('AC-117-5 거꾸로 된 답 0', () => {
  const says = (slug: string, situation: string) => { const l = find(slug); return l ? canApply(l as never, { situation }, l.eligibilityQuote).line : null; };
  it.each([['ymca-15-ddc6512a', 'student'], ['1-2-3-0cbdfe8b', 'student'], ['9-a7817987', 'student'], ['3-finance-inside-1-1-7-3c795385', 'jobseeker'], ['2026-fd87947e', 'prefounder'], ['g-95b66bf5', 'worker']])('받는 사람 %s %s', (s, w) => expect(says(s, w)).not.toBe('못 내요'));
  it.each([['2026-1-400-b3861c09', 'student'], ['9-a7817987', 'founder'], ['1-2-3-0cbdfe8b', 'worker'], ['2026-6baa97f4', 'student'], ['2026-71ebb23e', 'student'], ['g-63f2e992', 'jobseeker'], ['marihacks-9a218013', 'worker']])('안 받는 사람 %s %s', (s, w) => expect(says(s, w)).not.toBe('낼 수 있어요'));
});
describe('줄인 자격 글', () => {
  it('뒤쪽의 예비창업자를 잃지 않는다(남원 특례보증)', () => { const l = find('2026-d1145ff5'); if (!l) return; const c = toCoreListing(l as never); expect(c.eligibilityQuote).toContain('청년 예비창업자'); expect(canApply(c as never, { situation: 'prefounder' }, c.eligibilityQuote).line).toBe('공고문에서 확인해 주세요'); });
});
describe('AC-117-4 딸려 오는 줄', () => {
  it('모집대상 뒤의 모집인원과 활동기간은 빼고 읽는다', () => {
    const raw = `<script id="__INITIAL_STATE__" type="application/json">${JSON.stringify({ activity: { description: '소개 글입니다.\n- 모집 대상: 부산 지역 대학생 10명\n- 활동 기간: 2027년 3월\n- 활동 혜택: 봉사시간' } })}</script>`;
    const got = whoSaid('https://www.campuspick.com/activity/view?id=1', raw); expect(got).toEqual(['부산 지역 대학생 10명']);
  });
});
