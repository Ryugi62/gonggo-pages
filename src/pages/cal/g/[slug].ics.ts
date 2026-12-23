import { allListings as listings, generatedAt, today, nowHM } from '../../../adapters/site/data.ts';
import { listingCalendar, calendarDays, calendarPath } from '../../../domain/ics.ts';
import type { PublicListing } from '../../../domain/listing.ts';
import { isOpen } from '../../../domain/freshness.ts';

// 공고 1건 마감 일정(SPEC §11 C1) — /cal/g/<slug>.ics, 7일 전과 1일 전 아침 9시 알림(§69)
export function getStaticPaths() {
  // 며칠 안에 알림이 달라지는 열린 공고는 그날부터 쓸 파일도 함께(§72) — 창의 글과 파일이 늘 같게
  return listings.filter((l) => l.deadline).flatMap((l) => {
    const days = isOpen(l, today, nowHM) ? calendarDays(l, today) : [today];
    return days.map((day) => ({ params: { slug: calendarPath(l.slug, days, day).slice('/cal/g/'.length, -'.ics'.length) }, props: { l, day } }));
  });
}

export function GET({ props, site }: { props: { l: PublicListing; day: string }; site: URL }) {
  const base = site.href.replace(/\/$/, '');
  const body = listingCalendar(props.l, base, props.day, generatedAt);
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
}
