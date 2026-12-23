// SPEC §70 — 부문(회차·지역)마다 마감이 다른 공고. 아직 안 지난 가장 이른 마감을 그 공고의 마감으로 쓴다. 순수.
import { deadlineTimeOf, isOpen } from './freshness.ts';
import { formatDate } from './format.ts';

export interface DeadlineTrack { label: string; deadline: string; time?: string | null }

const open = (t: DeadlineTrack, today: string, hm?: string) => isOpen({ deadline: t.deadline, deadlineTime: t.time, rolling: false }, today, hm);
/** 이른 차례로 늘어놓은 부문 가운데 지금 보일 하나 — 다 지났으면 마지막 부문 */
export const currentTrack = (tracks: readonly DeadlineTrack[], today: string, hm?: string): DeadlineTrack => tracks.find((t) => open(t, today, hm)) ?? tracks[tracks.length - 1]!;
/** 캘린더에 담을 부문 — 안 지난 것 모두(다 지났으면 마지막 하나) */
export const tracksLeft = (tracks: readonly DeadlineTrack[], today: string, hm?: string): DeadlineTrack[] => {
  const left = tracks.filter((t) => open(t, today, hm));
  return left.length ? left : tracks.slice(-1);
};

type Dated = { deadline: string | null; deadlineTime?: string | null; track?: string; tracks?: readonly DeadlineTrack[] };
export function withTrack<T extends Dated>(l: T, tracks: readonly DeadlineTrack[] | undefined, today: string, hm?: string): T {
  if (!tracks?.length) return l;
  const t = currentTrack(tracks, today, hm);
  return { ...l, deadline: t.deadline, deadlineTime: t.time ?? null, track: t.label, tracks };
}

/** 공용 core가 만든 「마감: 2027-01-08」 줄(점검표, 팀 카드)에 부문 이름을 넣는다 */
export const nameDue = (text: string, track?: string): string => (track ? text.replace(/^마감: (?=\d)/m, () => `마감: ${track} `) : text);

/** 마감 글자 앞에 붙는 부문 이름 */
export const trackPrefix = (l: { track?: string }): string => (l.track ? `${l.track} ` : '');

/** 목록 글자 — 「고등부 2027년 1월 8일(금), 중등부 1월 24일(일)」. 둘째 날짜는 시각을 빼고 첫 날짜와 해가 같으면 해도 뺀다. 셋째부터는 「외 N개」 */
export function trackLine(left: readonly DeadlineTrack[], today: string): string {
  const [a, b] = left as [DeadlineTrack, DeadlineTrack?];
  const time = deadlineTimeOf(a.time);
  return `${a.label} ${formatDate(a.deadline, today)}${time ? ` ${time}` : ''}${b ? `, ${b.label} ${formatDate(b.deadline, a.deadline)}` : ''}${left.length > 2 ? ` 외 ${left.length - 2}개` : ''}`;
}
type Due = { deadline: string | null; deadlineTime?: string | null; tracks?: readonly DeadlineTrack[] };
/** 목록 행의 마감 글자 한 곳 — 서버가 그리는 목록과 찾기·저장 목록이 같은 글자를 쓴다 */
export function dueText(l: Due, today: string, hm?: string): string {
  if (!l.deadline) return '상시 모집';
  if (l.tracks?.length) return `${trackLine(tracksLeft(l.tracks, today, hm), today)} 마감`;
  const time = deadlineTimeOf(l.deadlineTime);
  return `${formatDate(l.deadline, today)}${time ? ` ${time}` : ''} 마감`;
}
/** 상세 마감 줄 밑에 한 줄씩 — 첫 줄 뒤에 남은 부문 모두. i = 부문 차례(날이 지나면 DAY_SCRIPT가 걷는다) */
export function trackRest(l: Due, today: string, hm?: string): { i: number; text: string }[] {
  if (!l.tracks) return [];
  const [first, ...rest] = tracksLeft(l.tracks, today, hm);
  return rest.map((t) => {
    const time = deadlineTimeOf(t.time);
    // 좁은 폰에서 날짜와 시각이 두 줄로 갈리지 않게 한 덩어리로(모찌가드 320, 12/23)
    const when = `${formatDate(t.deadline, first!.deadline)}${time ? ` ${time}` : ''}`.replace(/(월) (\d+일)\(/, '$1\u00a0$2\u2060(').replace(/ (\d\d:\d\d)$/, '\u00a0$1');
    return { i: l.tracks!.indexOf(t), text: `${t.label} ${when}까지` };
  });
}

/** 화면을 만든 뒤 날이 지나면 DAY_SCRIPT가 다음 부문으로 바꿀 재료 — [마감일, 시각, 그때 보일 글자]. 상세는 첫 줄(시각은 따로 묶어 「23:」과 「59」가 갈라지지 않게), 목록은 남은 부문까지 */
export function trackData(l: Dated, today: string, detail: boolean): string | undefined {
  if (!l.tracks) return undefined;
  return JSON.stringify(l.tracks.map((t, i, all) => [t.deadline, deadlineTimeOf(t.time) ?? '', detail ? `${t.label} ${formatDate(t.deadline, today)}` : trackLine(all.slice(i), today)]));
}

/** 추천 재료(pool.json) 18번째 칸 — 부문별 [마감일, 시각, 이름] */
export const POOL_TRACKS_AT = 17;
export function attachTracks(rows: readonly unknown[][], tracks: ReadonlyMap<string, readonly DeadlineTrack[]>): unknown[][] {
  return rows.map((r) => {
    const t = tracks.get(String(r[0]));
    if (!t) return r;
    const out = [...r];
    while (out.length < POOL_TRACKS_AT) out.push(null);
    out[POOL_TRACKS_AT] = t.map((x) => [x.deadline, x.time ?? null, x.label]);
    return out;
  });
}
/** 화면이 추천 재료를 풀 때 지금 부문으로 고친다 */
export function rollRows<T extends Dated>(pool: T[], rows: readonly unknown[][], today: string, hm: string): T[] {
  return pool.map((l, i) => {
    const raw = rows[i]?.[POOL_TRACKS_AT];
    if (!Array.isArray(raw)) return l;
    return withTrack(l, raw.map(([deadline, time, label]: [string, string | null, string]) => ({ label, deadline, time })), today, hm);
  });
}
