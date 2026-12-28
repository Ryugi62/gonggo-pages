import { describe, it, expect } from 'vitest';
import { noticeDoc } from '../src/application/noticeDoc.ts';
import type { PublicListing } from '../src/domain/listing.ts';

// SPEC §111 — 앱이 받는 공고 내용 파일
const L = (o: Partial<PublicListing> = {}) => ({ slug: 'a', name: '가 공모전', category: '공모전', organizer: '나', url: 'https://a.kr', prize: null, deadline: '2027-01-05', rolling: false, eligibilityQuote: null, clauses: [], tags: [], aiUse: 'UNSTATED', constraints: {}, ...o }) as unknown as PublicListing;
const doc = (l: PublicListing, lines: string[] = [], x: object = {}) => noticeDoc({ l, closed: false, lines, audience: [], ...x });
describe('§111 공고 내용 파일', () => {
  it('AC-111-2 아무것도 없으면 빈 파일이다(칸을 지어내지 않는다)', () => expect(doc(L())).toEqual({}));
  it('AC-111-2 글을 고치지 않고 다 싣는다. 제목 줄은 ##, 이어진 빈칸만 하나로', () => {
    const lines = ['## 공모주제', '기업  PR 기획서', '## 시상 내용', ...Array.from({ length: 30 }, (_, i) => `상 ${i + 1} : 상장과 상금 ${i + 1}00만원을 드립니다`)];
    const d = doc(L(), lines);
    expect([...d.lead!, ...(d.rest ?? [])].sort()).toEqual(lines.map((x) => x.replace(/\s+/g, ' ')).sort()); expect(d.rest!.length).toBeGreaterThan(0);
  });
  it('AC-111-3 자격 글은 첫 줄도 빼지 않는다(앱에는 웹의 자격 줄이 없다)', () => expect(doc(L({ eligibilityQuote: '대학 재학생 및 휴학생 (공고일 기준) 팀당 최대 4명까지로 제한' })).who!.join(' ')).toContain('대학 재학생 및 휴학생'));
  it('AC-111-2 AI 규정과 조항은 이름, 물음, 원문. 자격 조항에는 물음이 없다', () => {
    const d = doc(L({ aiUse: 'FORBIDDEN', clauses: [{ kind: 'ONSITE', quote: '2차 심사는 대면' }, { kind: 'ELIGIBILITY', quote: '만 19세 이상 청년' }] as never, eligibilityQuote: '대학생' }));
    expect(d.clauses![0]![0]).toBe('AI 사용'); expect(d.clauses!.every((c) => c.length === (c[0] === '자격' ? 2 : 3))).toBe(true); expect(d.clauses!.at(-1)!.at(-1)).toBe('만 19세 이상 청년');
  });
  it('AC-111-2 영어 원문이면 한국어 안내가 있다', () => expect(doc(L(), ['Build an app in 48 hours.']).intro).toContain('영어 원문'));
});
