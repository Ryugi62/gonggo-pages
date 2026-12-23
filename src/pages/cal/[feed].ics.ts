import { calendarFeeds, generatedAt, today } from '../../adapters/site/data.ts';
import { deadlineEvents, serializeCalendar } from '../../domain/ics.ts';

// 구독 피드(SPEC §11 C2) — /cal/<slug>.ics
export function getStaticPaths() {
  return calendarFeeds.map((f) => ({ params: { feed: f.slug }, props: { f } }));
}

export function GET({ props, site }: { props: { f: (typeof calendarFeeds)[number] }; site: URL }) {
  const base = site.href.replace(/\/$/, '');
  const body = serializeCalendar({ name: props.f.name, events: props.f.items.flatMap((l) => deadlineEvents(l, base, today, { brief: true })), stamp: generatedAt });
  return new Response(body, { headers: { 'Content-Type': 'text/calendar; charset=utf-8' } });
}
