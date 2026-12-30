import { termTime } from '../src/domain/deadlineYear.ts';

type Row = { name: string; url: string; deadline: string | null };
export function conflicts(rows: Row[]) {
  const groups = new Map<string, Map<string, string>>();
  for (const l of rows) {
    const key = l.name.replace(/\s/g, '');
    if (!l.deadline || !/[가-힣]/.test(key)) continue;
    const group = groups.get(key) ?? new Map<string, string>();
    if (!group.has(l.url)) group.set(l.url, l.deadline);
    groups.set(key, group);
  }
  const out = new Map<string, string[]>();
  for (const group of groups.values()) {
    const dates = [...new Set(group.values())];
    if (dates.length < 2) continue;
    for (const url of group.keys()) out.set(url, dates);
  }
  return out;
}

// 다른 목록 날짜는 후보일 뿐이다. 해당 글에서 모집 시각이 하나로 확인될 때만 쓴다.
export function confirmedTerm(dates: string[] | undefined, text: string) {
  const hits = (dates ?? []).flatMap(deadline => {
    const hit = termTime(deadline, text);
    return hit ? [{ deadline, ...hit }] : [];
  });
  return hits.length === 1 ? hits[0]! : null;
}
