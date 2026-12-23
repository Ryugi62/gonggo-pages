import type { PublicListing } from './listing.ts';

// 마감 캘린더 루프(SPEC §11) — RFC 5545 직렬화와 캘린더 링크. 순수 함수(I/O 없음).

import { nextDay, type DeadlineEvent } from '@gonggokok/core/calendar';
export { nextDay, escapeText, foldLine, serializeCalendar, type DeadlineEvent, type CalendarInput } from '@gonggokok/core/calendar';
const compact = (d: string) => d.replace(/-/g, '');

export function detailUrl(site: string, slug: string): string {
  return `${site.replace(/\/$/, '')}/g/${slug}/?from=cal`;
}

export function deadlineEvent(l: PublicListing, site: string, opts: { brief?: boolean } = {}): DeadlineEvent | null {
  if (!l.deadline) return null;
  const url = detailUrl(site, l.slug);
  const when = `${l.deadline}${l.deadlineTime ? ' ' + l.deadlineTime : ''}`;
  // 구독 피드(brief)는 마감·상금·상세 링크만 — 원문 주소·주최·안내 문장은 상세 페이지와 단건 .ics에 있다(SPEC §11 C2 1MB 상한, 2026-10-15).
  const description = opts.brief
    ? [`마감 ${when}${l.prize ? ` · ${l.prize}` : ''}`, `공고콕: ${url}`].join('\n')
    : [
        `마감 ${when}${l.prize ? ` · ${l.prize}` : ''}${l.organizer ? ` · 주최 ${l.organizer}` : ''}`,
        `자격·조항 정리(공고콕): ${url}`,
        `원문 공고: ${l.url}`,
        '지원 전 원문 공고를 꼭 확인하세요. 원문이 기준이에요.',
      ].join('\n');
  return {
    uid: `${l.slug}@gonggo`,
    date: l.deadline,
    summary: `[마감] ${l.name}${l.deadlineTime ? ' ' + l.deadlineTime : ''}`,
    description,
    url,
  };
}

/** 알림 = 며칠 전 아침 9시(SPEC §69). 그 아침이 오늘이거나 지났으면 넣지 않는다 — 받는 때에 이미 지난 알림이 되지 않게 */
export const alarmDays = (deadline: string, today: string): number[] => {
  const left = (Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  return [7, 1].filter((n) => left > n);
};
/** 화면의 알림 글 — 파일에 든 알림과 늘 같다 */
export const alarmNote = (days: readonly number[]): string => (days.length === 2 ? '7일 전과 하루 전 아침 9시에 알려 줘요' : days.length ? '하루 전 아침 9시에 알려 줘요' : '일정 파일을 열면 담겨요');
/** 캘린더에 담기를 누른 것을 세는 주소 */
export const calAddIntent = (slug: string): string => `/intent/cal/add/${slug}`;

export function googleAddUrl(ev: DeadlineEvent): string {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: ev.summary,
    dates: `${compact(ev.date)}/${compact(nextDay(ev.date))}`,
    details: ev.description,
    ctz: 'Asia/Seoul',
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

export function webcalUrl(httpsUrl: string): string {
  return httpsUrl.replace(/^https?:\/\//, 'webcal://');
}

export function googleSubscribeUrl(feedUrl: string): string {
  return `https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcalUrl(feedUrl))}`;
}
