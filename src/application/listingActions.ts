// §65 공고를 고른 다음의 부가 기능 — 공고별 팀원 찾기·초안 편집기 주소와 행 목록. 판정·글자는 여기 한 곳.
import type { PublicListing } from '../domain/listing.ts';
import { alarmDays, alarmNote, calAddIntent } from '../domain/ics.ts';

export const teamHref = (slug: string): string => `/team/?g=${encodeURIComponent(slug)}`;
export const boardRow = (slug:string): ActionRow => ({
  kind:'board', label:'이 공고 팀원 찾기', sub:'모집 중인 팀을 보거나 직접 팀원을 모집해요', href:'/team/?board=1&g='+encodeURIComponent(slug),
});
export const draftHref = (slug: string): string => `/start/draft/?g=${encodeURIComponent(slug)}`;


/** 상세 할 일 묶음의 행 — 팀원 → (팀 대회) 후보 → 캘린더 → 요건 검토(core draftGate에 걸린 공고). 초안은 주 버튼이 맡아 행이 없다 */
export interface ActionRow { kind: 'board' | 'team' | 'draft' | 'review' | 'ics'; label: string; sub: string; href: string; /** 누른 것을 세는 주소 */ intent?: string }
export function actionRows(a: { slug: string; team: boolean; gate: string | null; deadline?: string | null; today?: string }): ActionRow[] {
  const out: ActionRow[] = [boardRow(a.slug)];
  if (a.team) out.push({ kind: 'team', label: '이 공고 후보 보기', sub: '이 공고로 필요한 분야 후보를 봐요', href: teamHref(a.slug) });
  if (a.deadline && /^\d{4}-\d{2}-\d{2}$/.test(a.deadline)) out.push({
    kind:'ics', label:'캘린더에 마감 넣기 · 일정 파일', sub:alarmNote(alarmDays(a.deadline, a.today ?? a.deadline)), intent:calAddIntent(a.slug),
    href:'/cal/g/'+encodeURIComponent(a.slug)+'.ics',
  });
  if (a.gate) out.push({ kind: 'review', label: '요건 검토', sub: '원문 자격·제출물·규정을 하나씩 확인해요', href: draftHref(a.slug) });
  return out;
}
/** 이 기기에 쓰던 초안이 있을 때만 맨 앞에 */
export const resumeRow = (slug: string): ActionRow => ({ kind: 'draft', label: '내 초안 이어 쓰기', sub: '이 기기에 쓰던 초안을 열어요', href: draftHref(slug) });
