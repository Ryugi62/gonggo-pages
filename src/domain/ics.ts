import type { PublicListing } from './listing.ts';

// 마감 캘린더 루프(SPEC §11) — RFC 5545 직렬화와 캘린더 링크. 순수 함수(I/O 없음).

import { nextDay, serializeCalendar, type DeadlineEvent } from '@gonggokok/core/calendar';
import { tracksLeft, trackPrefix, trackLine, dueText, type DeadlineTrack } from './tracks.ts';
import { isOpen } from './freshness.ts';
import { josa } from './josa.ts';
export { nextDay, escapeText, foldLine, serializeCalendar, type DeadlineEvent, type CalendarInput } from '@gonggokok/core/calendar';
const compact = (d: string) => d.replace(/-/g, '');

export function detailUrl(site: string, slug: string): string {
  return `${site.replace(/\/$/, '')}/g/${slug}/?from=cal`;
}

/** 일정 이름의 부문 — 공고 이름과 가운데 점으로 갈라 이어 읽히지 않게, 부문이 이름 끝말과 같으면 또 붙이지 않는다(12/24 「1차 신청 신청자 서」) */
const trackTail = (name: string, track?: string | null): string => {
  if (!track) return '';
  return name.trim().split(/\s+/).at(-1) === track.trim() ? '' : ` · ${track}`;
};

export function deadlineEvent(l: PublicListing, site: string, opts: { brief?: boolean } = {}): DeadlineEvent | null {
  if (!l.deadline) return null;
  const url = detailUrl(site, l.slug);
  const when = `${trackPrefix(l)}${l.deadline}${l.deadlineTime ? ' ' + l.deadlineTime : ''}`;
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
    summary: `[마감] ${l.name}${trackTail(l.name, l.track)}${l.deadlineTime ? ' ' + l.deadlineTime : ''}`,
    description,
    url,
  };
}

/** 알림 = 며칠 전 아침 9시(SPEC §69). 그 아침이 오늘이거나 지났으면 넣지 않는다 — 받는 때에 이미 지난 알림이 되지 않게 */
export const alarmDays = (deadline: string, today: string): number[] => {
  const left = (Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000;
  return [7, 1].filter((n) => left > n);
};
/** 부문마다 마감이 다르면 안 지난 부문마다 일정 하나씩(§70). 마지막 부문은 전부터 쓰던 일정 번호를 이어 써 다시 받아도 겹치지 않는다 */
export function deadlineEvents(l: PublicListing, site: string, today: string, opts: { brief?: boolean } = {}): DeadlineEvent[] {
  const { tracks } = l;
  if (!tracks) { const ev = deadlineEvent(l, site, opts); return ev ? [ev] : []; }
  return tracksLeft(tracks, today).map((t) => {
    const ev = deadlineEvent({ ...l, deadline: t.deadline, deadlineTime: t.time ?? null, track: t.label }, site, opts)!;
    return t === tracks[tracks.length - 1] ? ev : { ...ev, uid: `${l.slug}-${t.deadline}@gonggo` };
  });
}
/** 공고 하나의 일정 파일 — 알림은 일정마다 제 마감에서 센다 */
export function listingCalendar(l: PublicListing, site: string, today: string, stamp: string): string {
  const files = deadlineEvents(l, site, today).map((ev) => serializeCalendar({ name: `[마감] ${l.name}`, events: [ev], stamp, alarmMornings: alarmDays(ev.date, today) }));
  const cut = (s: string) => s.slice(s.indexOf('BEGIN:VEVENT'), s.indexOf('END:VCALENDAR'));
  return files[0]!.replace(cut(files[0]!), () => files.map(cut).join(''));
}
const FILE_NOTE = '일정 파일을 열면 담겨요';
/** 화면의 알림 글 — 파일에 든 알림과 늘 같다 */
export const alarmNote = (days: readonly number[]): string => (days.length === 2 ? '7일 전과 하루 전 아침 9시에 알려 줘요' : days.length ? '하루 전 아침 9시에 알려 줘요' : FILE_NOTE);
type Due = Pick<PublicListing, 'deadline' | 'deadlineTime'> & { track?: string; tracks?: readonly DeadlineTrack[] };
const plusDays = (d: string, n: number): string => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const alarmsAt = (l: Due, day: string): { label: string; days: number[] }[] =>
  (l.tracks ? tracksLeft(l.tracks, day) : [{ label: '', deadline: l.deadline! }]).map((t) => ({ label: t.label, days: alarmDays(t.deadline, day) }));
/** 만든 날 뒤로 며칠 안에 담길 일정이나 알림이 달라지는 날들(첫 칸 = 만든 날). 그날마다 파일을 따로 만들어 창의 글과 파일이 늘 같다(SPEC §72) */
export const CALENDAR_AHEAD = 3;
export function calendarDays(l: Due, today: string): string[] {
  const out = [today];
  if (!l.deadline) return out;
  const last = l.tracks?.at(-1)?.deadline ?? l.deadline;
  for (let n = 1, was = JSON.stringify(alarmsAt(l, today)); n <= CALENDAR_AHEAD; n++) {
    const day = plusDays(today, n); if (day > last) break;
    const now = JSON.stringify(alarmsAt(l, day)); if (now !== was) out.push(day);
    was = now;
  }
  return out;
}
const fileDayOf = (days: readonly string[], today: string): string => days.filter((d) => d <= today).at(-1) ?? days[0]!;
export const calendarPath = (slug: string, days: readonly string[], today: string): string => {
  const day = fileDayOf(days, today);
  return `/cal/g/${slug}${day === days[0] ? '' : `.${compact(day)}`}.ics`;
};
export interface CalendarChoice { when: string; google: string; googleNote: string; fileDay: string; file: string; fileNote: string }
const GOOGLE_NOTE = '알림은 구글 캘린더 설정을 따라요';
/** 고르는 창에 적을 것 — 여는 날 기준. 접수가 끝났으면 null */
export function calendarChoice(l: PublicListing, days: readonly string[], today: string, hm?: string, site = ''): CalendarChoice | null {
  if (!l.deadline) return null;
  const left = l.tracks ? tracksLeft(l.tracks, today, hm) : [{ label: '', deadline: l.deadline, time: l.deadlineTime }];
  const first = left[0]!;
  if (!isOpen({ deadline: first.deadline, deadlineTime: first.time, rolling: false }, today, hm)) return null;
  const fileDay = fileDayOf(days, today), all = alarmsAt(l, fileDay);
  const kinds = [...new Set(all.map((a) => a.days.length))];
  const when = (n: number) => (n === 2 ? '7일 전과 하루 전' : '하루 전');
  const note = kinds.length === 1 ? (kinds[0] ? alarmNote(all[0]!.days) : '')
    : `${kinds.filter(Boolean).map((n) => `${josa(all.filter((a) => a.days.length === n).map((a) => a.label).join(', '), '은/는')} ${when(n)}`).join(', ')} 아침 9시에 알려 줘요`;
  return {
    when: `${l.tracks ? `${trackLine(left, today)} 마감` : dueText(l, today)}을 담아요.`,
    google: googleAddUrl(deadlineEvent({ ...l, deadline: first.deadline, deadlineTime: first.time ?? null, ...(l.tracks ? { track: first.label } : {}) }, site)!),
    googleNote: left.length > 1 ? `${first.label} 마감만 담겨요. ${GOOGLE_NOTE}` : GOOGLE_NOTE,
    fileDay, file: calendarPath(l.slug, days, today), fileNote: `${FILE_NOTE}${note ? `. ${note}` : ''}`,
  };
}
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
