// 「낼 수 있어요」라고 말해도 되는 답(SPEC §110 AC-110-11) — 자격 글과 공고 내용이 함께 그 사람을 받는다고 말하는지는 core welcomeFrom 한 곳. 여기서 한 번 채우면 상세, 추천 자료, 독립 앱이 같은 값을 읽는다. 순수.
import { welcomeFrom } from '@gonggokok/core';
import type { Constraints } from '../domain/eligibility.ts';

export function withWelcome<T extends { name: string; eligibilityQuote: string | null; constraints: Constraints }>(l: T, body: readonly string[]): T {
  const welcome = welcomeFrom(l.name, l.eligibilityQuote, body);
  return welcome.length ? { ...l, constraints: { ...l.constraints, welcome } } : l;
}
