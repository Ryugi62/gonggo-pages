// 날짜별 사람 방문 장부 — 순수. 접속 기록은 언젠가 지워지므로 하루 숫자를 따로 남긴다. 주소(IP)는 적지 않는다.
import { countLandings, kstDay, type CountOptions } from './visitCount.ts';

export interface DayRow {
  day: string;
  visitors: number;
  pageviews: number;
  bySource: Record<string, number>;
  byCampaign: Record<string, number>;
  /** 그날 0시부터 24시까지 기록이 다 있었나 */
  scope: '온종일' | '일부';
  measuredAt: string;
}

const HEAD = '날짜,사람,페이지뷰,유입원별,글마다(utm_campaign),기록 범위,잰 때';
const SLACK = 30 * 60; // 자정 앞뒤 30분 안에 줄이 있으면 그날 끝까지 기록이 있는 것으로 본다

export function dayRows(text: string, o: CountOptions, measuredAt: string): DayRow[] {
  let first = Infinity;
  let last = -Infinity;
  const seen = new Set<string>();
  for (const m of text.matchAll(/"ts":(\d+(?:\.\d+)?)/g)) {
    const ts = Number(m[1]);
    first = Math.min(first, ts);
    last = Math.max(last, ts);
    seen.add(kstDay(new Date(ts * 1000)));
  }
  const { days } = countLandings(text, o);
  return [...seen].filter((d) => d >= o.since).sort().map((day) => {
    const start = Date.parse(`${day}T00:00:00+09:00`) / 1000;
    const full = first <= start + SLACK && last >= start + 86400 - SLACK;
    return { day, ...(days[day] ?? { visitors: 0, pageviews: 0, bySource: {}, byCampaign: {} }), scope: full ? '온종일' : '일부', measuredAt };
  });
}

/** 온종일 잰 줄은 일부만 남은 기록으로 덮지 않는다. 둘 다 일부면 사람이 많은 쪽을 남긴다. */
export function mergeLedger(old: DayRow[], fresh: DayRow[]): DayRow[] {
  const byDay = new Map(old.map((r) => [r.day, r]));
  for (const r of fresh) {
    const p = byDay.get(r.day);
    const keep = p && r.scope === '일부' && (p.scope === '온종일' || p.visitors > r.visitors);
    if (!keep) byDay.set(r.day, r);
  }
  return [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day));
}

const pack = (o: Record<string, number>) => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(' · ');
const unpack = (s: string) => Object.fromEntries(s.split(' · ').filter(Boolean).map((x) => { const i = x.lastIndexOf(' '); return [x.slice(0, i), Number(x.slice(i + 1))]; }));

export const renderLedger = (rows: DayRow[]): string =>
  [HEAD, ...rows.map((r) => [r.day, r.visitors, Number.isNaN(r.pageviews) ? '' : r.pageviews, pack(r.bySource), pack(r.byCampaign), r.scope, r.measuredAt].join(','))].join('\n') + '\n';

/** 빈 칸은 모르는 값 — 0으로 바꾸지 않는다 */
export function parseLedger(text: string): DayRow[] {
  return text.split('\n').slice(1).filter((l) => l.trim()).map((l) => {
    const [day, visitors, pageviews, src, camp, scope, measuredAt] = l.split(',');
    return { day, visitors: Number(visitors), pageviews: pageviews ? Number(pageviews) : NaN, bySource: unpack(src), byCampaign: unpack(camp), scope: scope as DayRow['scope'], measuredAt };
  });
}
