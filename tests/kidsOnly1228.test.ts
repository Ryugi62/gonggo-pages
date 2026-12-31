// AC-110-9 — 「초중고 학생이 내는 공고예요」는 자격 원문이 그렇게 말할 때만(12/28 새 화면 검수 막힘 1)
import { describe, it, expect } from 'vitest';
import { kidsOnly, withKidsUnsure } from '../src/application/kidsOnly.ts';
import { allListings, bodyOf, today } from '../src/adapters/site/data.ts';
import { isClosed } from '../src/domain/freshness.ts';
const C = { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false };
const L = (name: string, eligibilityQuote: string | null = null) => ({ name, eligibilityQuote, constraints: { ...C } }) as never;
describe('초중고만', () => {
  it('인용이 없으면 공고 내용의 자격 묶음', () => {
    expect(kidsOnly(L('어린이기자단'), ['## 모집 대상', '부산 소재 초등 4~6학년 재학생', '## 모집 인원', '일반 300명'])).toBe(true);
    expect(kidsOnly(L('초등 교과서 설계 대회'), ['## 응모 자격', '초등학교 교사 / 예비 초등학교 교사'])).toBe(false);
    expect(kidsOnly(L('초등학교 첫걸음 수기'), [])).toBe(false);
  });
  it('인용이 앞줄에서 끊겨도 뒤에 어른 부문이 있으면 모름으로 적는다', () => {
    const l = L('콘테스트', '초등 저학년부 초등 고학년부'), body = ['## 참가자격', '초등 저학년부', '일반부'];
    expect(kidsOnly(l, body)).toBe(false); expect((withKidsUnsure(l, body) as { constraints: { unsure?: boolean } }).constraints.unsure).toBe(true);
    expect(withKidsUnsure(l, ['## 참가자격', '초등 저학년부', '대학생 응모 불가'])).toBe(l);
  });
  it('실제 공고: 검수가 짚은 20개에 안 붙는다', () => {
    const bad = '2026-42509774 1388-4-3ad2aa42 10k-4b7a8df0 2026-7c1c76be 2026-7b3ade0c 2027-11-aa3062d9 2027-22-e4d23922 2027-3a3fa917 2027-5d62fbbd 2027-7ca3a4a7 2027-a0ac3b37 g-154d7ce5 g-63ada67c g-eefc5e67 g-92607d42 g-e51dce7f g-ecf109db 2-5f39f2e8 2026-c95a8e85 50-a53020fc 8-a6648308 2027-40acf8f3'.split(' ');
    expect(allListings.filter((l) => bad.includes(l.slug) && !isClosed(l, today) && kidsOnly(l, bodyOf(l.url))).map((l) => l.slug)).toEqual([]);
  });
});
