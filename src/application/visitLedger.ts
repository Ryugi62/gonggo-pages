// 날짜별 사람 방문 장부 — 순수. 접속 기록은 언젠가 지워지므로 하루 숫자를 따로 남긴다. 주소(IP)는 적지 않는다.
import { countLandings, kstDay, type CountOptions } from './visitCount.ts';
import type { EdgeSpan } from './edgeLogs.ts';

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
/** 우리 블로그에 올린 글의 utm_campaign과 올린 날(KST). 들어온 사람이 없어도 0으로 적는다. 새 글을 올리면 여기에 한 줄 더한다. */
const POSTS: Record<string, string> = { blog_kpr24: '2026-12-23', blog_open27: '2026-12-23', blog_lotte27: '2026-12-23' };
/** 그날까지 올라간 글을 0으로 깔고 센 숫자를 얹는다 */
export const withPosts = (counted: Record<string, number>, day: string): Record<string, number> => ({
  ...Object.fromEntries(Object.entries(POSTS).filter(([, from]) => from <= day).map(([k]) => [k, 0])),
  ...counted,
});

/** span = 거르기 전 기록 파일의 첫·끝 시각. 0시 전부터 다음 날 0시 뒤까지 이어질 때만 온종일이다. */
export function dayRows(text: string, o: CountOptions, measuredAt: string, span: EdgeSpan): DayRow[] {
  const { days } = countLandings(text, o);
  const rows: DayRow[] = [];
  const end = kstDay(new Date(span.last * 1000));
  const begin = kstDay(new Date(span.first * 1000));
  for (let day = begin > o.since ? begin : o.since; day <= end;) {
    const start = Date.parse(`${day}T00:00:00+09:00`) / 1000;
    const next = start + 86400;
    const d = days[day] ?? { visitors: 0, pageviews: 0, bySource: {}, byCampaign: {} };
    rows.push({ day, ...d, byCampaign: withPosts(d.byCampaign, day), scope: span.first <= start && span.last >= next ? '온종일' : '일부', measuredAt });
    day = kstDay(new Date(next * 1000));
  }
  return rows;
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
