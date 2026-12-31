// SPEC §110 AC-110-11 — 받는다고만 말하는 공고만 「낼 수 있어요」. 못 내요는 그대로.
import { describe, expect, it } from 'vitest';
import { canApply } from '../src/application/canApply.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';
import { openBody } from './_openBody.ts';
import { withWelcome } from '../src/application/welcomed.ts';

const none = { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false, unsure: true };
const row = (name: string, eligibilityQuote: string) => ({ slug: 's', name, category: '공모전', eligibilityQuote, constraints: none, clauses: [] }) as never as Parameters<typeof canApply>[0];
const say = (l: Parameters<typeof canApply>[0], situation: string) => canApply(l, { situation }, l.eligibilityQuote).line;
describe('AC-110-11 받는다고만 말할 때 낼 수 있어요', () => {
  it('대학 재학생 및 휴학생만 적힌 공고 — 대학생은 낼 수 있어요, 직장인은 전과 같은 답', () => {
    const q = '대학 재학생 및 휴학생 (공고일 기준)', l = row('KPR 대학생 PR 아이디어 공모전', q), w = withWelcome(l as never, ['## 참가자격', q]) as typeof l;
    expect(say(l, 'student')).toBe('공고문에서 확인해 주세요');
    expect(say(w, 'student')).toBe('낼 수 있어요');
    expect(say(w, 'worker')).toBe(say(l, 'worker'));
  });
  it('본문에 나이 조건이 있으면 그대로 둔다', () => {
    const l = row('성악 콩쿠르', '대상 제한 없음');
    expect(withWelcome(l as never, ['일반부 (만 45세 이하)'])).toBe(l);
  });
  it('천강문학상: 첨부 공고문에만 있던 지난 수상자 제한을 실으면 다섯 답 모두 확인(12/28 검수)', () => {
    const l = readListings(LISTINGS_PATH).listings.find((x) => x.slug === '17-a3539b44')!;
    expect(l.eligibilityQuote).toContain('2회 이상 수상한 자는 동일 부문에 응모할 수 없음');
    const o = openBody(l.slug); if (o) expect(withWelcome(l as never, o.body.lines)).toBe(l);
  });
});
