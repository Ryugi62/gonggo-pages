// SPEC §129 — 온통청년이 마감으로 바꿔 닫은 상시 공고를, 온통청년이 다시 받기 시작하면 연다. 순수.
import { createHash } from 'node:crypto';
import type { DeadlineFix } from '../src/application/deadlineFix.ts';
import type { PublicListing } from '../src/domain/listing.ts';
import type { YouthPolicy } from './youth-apply-lib.ts';
import { youthFields } from './youth-fields.ts';
import { youthClosedQuote, youthId } from './rolling-closed-lib.ts';

export const YOUTH_REOPEN_QUOTE = '온통청년 신청기간: 상시 (다시 받음)';
/** 닫을 때의 온통청년 글 지문(text). 다시 열 때 글이 바뀌었는지 본다 */
export type YouthFix = DeadlineFix & { text?: string };
export const youthText = (p: YouthPolicy): string => createHash('sha1').update(JSON.stringify(youthFields(p))).digest('hex').slice(0, 12);

/** 온통청년의 마감 표시만 보고 닫은 것. 글 속 기간이나 주최 글로 닫은 것, 사람이 닫은 것은 근거 문장이 달라 빠진다 */
export const youthReopenTargets = (listings: readonly PublicListing[], fixes: ReadonlyMap<string, DeadlineFix>): PublicListing[] =>
  listings.filter((l) => !l.rolling && l.deadline === null && !!youthId(l.url) && !!fixes.get(l.url)?.closed && fixes.get(l.url)!.quote === youthClosedQuote('마감'));
/** 적힌 날짜가 지나 끝난 온통청년 공고. 온통청년이 같은 주소에 새 날짜를 적어도 옛 날짜가 남아 안 열린다 */
export const youthPastTargets = (listings: readonly PublicListing[], today: string): PublicListing[] => listings.filter((l) => !l.rolling && !!l.deadline && l.deadline < today && !!youthId(l.url));
const isoDay = (s: string | undefined): string | null => { const m = /^(\d{4})(\d{2})(\d{2})$/.exec(s?.trim() ?? ''); return m ? `${m[1]}-${m[2]}-${m[3]}` : null; };
/** 사람이 원문을 보고 더 이른 날로 고친 것은, 온통청년 칸이 그때 그대로면 다시 받는 것이 아니다 */
export const sameAsFixed = (p: YouthPolicy, fix: DeadlineFix | undefined): boolean => !!fix && !fix.closed && fix.reported === (p.APLY_PRD_SE_CD === '상시' ? null : isoDay(p.APLY_PRD_END_YMD));

/** always = 상시로 다시 받음 · dated = 날짜가 붙어 다시 받음 · null = 아직 안 받음 */
export function youthAgain(p: YouthPolicy | undefined, today: string): 'always' | 'dated' | null {
  const day = (s: string | undefined) => (/^\d{8}$/.test(s?.trim() ?? '') ? s!.trim() : null), now = today.replaceAll('-', '');
  if (!p || (day(p.APLY_PRD_BGNG_YMD) ?? '') > now) return null;
  if (p.APLY_PRD_SE_CD === '상시') return 'always';
  return p.APLY_PRD_SE_CD === '진행중' && (day(p.APLY_PRD_END_YMD) ?? '') >= now ? 'dated' : null;
}

/** 날짜가 붙어 다시 열린 것의 고침 줄. 매일 회차는 이미 실린 쪽의 옛 값을 지켜서, 수집한 행의 날짜만으로는 안 열린다 */
export const youthOpenFix = (l: Pick<PublicListing, 'url' | 'deadline'>, p: YouthPolicy, how: 'always' | 'dated', today: string): DeadlineFix => ({
  url: l.url, reported: l.deadline, deadline: how === 'always' ? null : isoDay(p.APLY_PRD_END_YMD), checkedAt: today,
  quote: how === 'always' ? YOUTH_REOPEN_QUOTE : `온통청년 신청기간: ${p.APLY_PRD_BGNG_YMD?.trim() ?? ''}~${p.APLY_PRD_END_YMD!.trim()} (다시 받음)`,
});

/** 글이 바뀌었으면 이름, 자격, 공고 내용을 새 글로. 그대로면 null(사람이 고친 것을 지킨다). 주소(slug)는 안 바꾼다 */
export function youthRenewed(l: PublicListing, p: YouthPolicy, fix: YouthFix | undefined): { listing: PublicListing; lines: string[] } | null {
  if (l.deadline === null && (!fix?.text || fix.text === youthText(p))) return null; // 날짜가 지났던 것은 온통청년이 날짜를 새로 적은 것이라 새 글로 읽는다
  const { lines, ...cells } = youthFields(p), { formOnly: _, ...rest } = l as PublicListing & { formOnly?: true };
  return { listing: { ...rest, ...cells } as PublicListing, lines };
}
