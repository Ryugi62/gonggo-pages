import { allListings as listings, generatedAt, today } from '../../../adapters/site/data.ts';
import { alarmDays, deadlineEvent, serializeCalendar } from '../../../domain/ics.ts';
import type { PublicListing } from '../../../domain/listing.ts';

// 공고 1건 마감 일정(SPEC §11 C1) — /cal/g/<slug>.ics, 7일 전과 1일 전 아침 9시 알림(§69)
export function getStaticPaths() {
  return listings.filter((l) => l.deadline).map((l) => ({ params: { slug: l.slug }, props: { l } }));
}

export function GET({ props, site }: { props: { l: PublicListing }; site: URL }) {
  const base = site.href.replace(/\/$/, '');
  const body = serializeCalendar({ name: `[마감] ${props.l.name}`, events: [deadlineEvent(props.l, base)], stamp: generatedAt, alarmMornings: alarmDays(props.l.deadline!, today) });
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
}
