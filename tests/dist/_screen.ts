// 화면과 같은 자격 자료(SPEC §67) — 확인 못 한 공고는 분류칸을 싣지 않고(withoutCell) 대상도 적지 않는다(audienceOf)
import { withoutCell } from '../../src/domain/eligConfirm.ts';
import { audienceOf } from '../../src/domain/bodyElig.ts';
import { eligQuoteShown } from '../../src/domain/displayText.ts';
export const onScreen = (ls: any[]): any[] => ls.map((l) => withoutCell(l));
export const shownElig = (l: any): string | undefined => eligQuoteShown({ ...l, tags: audienceOf(l) });
export { audienceOf };
