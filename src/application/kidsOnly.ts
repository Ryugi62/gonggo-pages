// 상세 「초중고 학생이 내는 공고예요」(SPEC §110 AC-110-9) — 자격 원문(인용과 공고 내용의 자격 묶음)이 그렇게 말할 때만. 하나라도 어른이 나오거나 모르면 다섯 단추. 순수.
import { schoolOnly, youthOnly } from '@gonggokok/core';
import type { Constraints } from '../domain/eligibility.ts';

const WHO = /^## .*(?:자격|대상)/, NOT_WHO = /시상|수상|심사|제외/;
/** 공고 내용 어디든 어른 부문이 있으면(자격 제목 없이 부문만 적은 콩쿠르) */
const GROWN_PART = /대학(?:부|생)|일반(?:부|인)|성인/;
/** 「대학생은 응모할 수 없음」은 어른을 받는다는 말이 아니다 */
const NOT_ALLOWED = /불가|없음|제외|없습니다/;
/** 분류칸의 「기타」는 누가 더 되는지 모른다는 말 */
const OPEN_END = /기타\s*$/;
function whoSection(body: readonly string[]): string | null {
  const at = body.findIndex((l) => WHO.test(l) && !NOT_WHO.test(l)); if (at < 0) return null;
  const end = body.findIndex((l, i) => i > at && l.startsWith('## '));
  return body.slice(at + 1, end < 0 ? undefined : end).join('\n') || null;
}
type Row = { name: string; eligibilityQuote: string | null; constraints: Constraints };
export function kidsOnly(l: Row, lines: readonly string[]): boolean {
  const body = lines.filter((x) => !(GROWN_PART.test(x) && NOT_ALLOWED.test(x)));
  if (l.constraints.unsure || !youthOnly(l.name, l.eligibilityQuote) || body.some((x) => GROWN_PART.test(x))) return false;
  const said = [l.eligibilityQuote, whoSection(body)].filter((x): x is string => !!x);
  // 자격 글이 둘이면 서로 어긋나지 않아야 한다. 「청소년」이나 분류칸은 다른 글이 분명할 때만 넘어간다
  const vague = (x: string) => OPEN_END.test(x) || /^\s*청소년\s*$/.test(x);
  const clear = said.filter((x) => !vague(x));
  return clear.length > 0 && clear.every(schoolOnly);
}
/** 인용만 보면 초중고인데 공고 내용은 어른도 받는 공고(인용이 앞줄에서 끊긴 것) — 모름으로 적어 화면과 앱이 못 낸다고 하지 않게 한다 */
export const withKidsUnsure = <T extends Row>(l: T, body: readonly string[]): T =>
  (youthOnly(l.name, l.eligibilityQuote) && schoolOnly(l.eligibilityQuote) && !kidsOnly(l, body) ? { ...l, constraints: { ...l.constraints, unsure: true } } : l);
