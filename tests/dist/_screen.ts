// 화면과 같은 자격 자료(SPEC §67) — 확인 못 한 공고는 분류칸을 싣지 않고(withoutCell) 대상도 적지 않는다(audienceOf)
import { withoutCell } from '../../src/domain/eligConfirm.ts';
import { audienceOf } from '../../src/domain/bodyElig.ts';
import { eligQuoteShown } from '../../src/domain/displayText.ts';
export const onScreen = (ls: any[]): any[] => ls.map((l) => withoutCell(l));
export const shownElig = (l: any): string | undefined => eligQuoteShown({ ...l, tags: audienceOf(l) });
export { audienceOf };
import { eligTagNames } from '../../src/application/detailFit.ts';
/** 자격 줄에 보이는 꼬리표 이름 — 창업자는 (예비)창업자 또는 사업자(12/25 정한 모양 자격 줄) */
export const chipNames = (l: any): string[] => eligTagNames(audienceOf(l), l.constraints?.business);
/** 자격 줄 값이 원문 줄이면 그 글(바로가기·꼬리표 링크 없음), 아니면 null. 원문 줄을 보이면 아래 「누가 낼 수 있나요?」의 같은 첫 줄은 빠진다 */
export const rowQuote = (h: string): string | null => {
  const m = /<span class="il">자격<\/span><span class="iv"[^>]*>([\s\S]*?)<\/span><\/li>/.exec(h);
  if (!m || /iv-jump|iv-tag/.test(m[1]!)) return null;
  const t = m[1]!.replace(/<[^>]+>/g, '').replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim();
  return /^(?:누구나|원문에서 확인해 주세요|아래에서 자격 확인)$/.test(t) ? null : t;
};
export const reEsc = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** §112 — 자격 글(없으면 꼬리표)은 「나도 낼 수 있나요」 아래 한 번. 접수 안내·마감 쪽은 예전 자리의 h2 */
export const hasElig = (h: string): boolean => h.includes('id="elig-q"');
export const WHO_AT = /<h[23]>누가 낼 수 있나요\?<\/h[23]>/;
export const isNewDetail = (h: string): boolean => h.includes('id="can"');
