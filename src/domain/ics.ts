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
