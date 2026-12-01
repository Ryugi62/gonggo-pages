// SPEC §43 — 목록 필터 상태(대상 여러 개 OR · 마감 기간). 주소 ?t=a,b&d=7 와 서로 바꾼다. 순수(I/O·DOM 모름).
export type Due = 7 | 30 | null;
export interface ListFilter { tags: string[]; due: Due }
export const DUE_OPTIONS: readonly { value: Due; label: string }[] = [
  { value: null, label: '전체' }, { value: 7, label: '7일 안에 마감' }, { value: 30, label: '30일 안에 마감' },
];

export function parseFilter(search: string): ListFilter {
  const q = new URLSearchParams(search);
  const tags = (q.get('t') ?? '').split(',').map((s) => s.trim()).filter((s) => /^[a-z0-9-]+$/.test(s));
  const d = Number(q.get('d'));
  return { tags: [...new Set(tags)], due: d === 7 || d === 30 ? d : null };
}

export function filterQuery(f: ListFilter): string {
  const parts: string[] = [];
  if (f.tags.length) parts.push(`t=${f.tags.join(',')}`);
  if (f.due) parts.push(`d=${f.due}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

/** 적용 수 배지 = 고른 대상 수 + (기간 1) */
export const activeCount = (f: ListFilter): number => f.tags.length + (f.due ? 1 : 0);

const DAY = 86_400_000;
/** 행 하나가 필터에 맞나 — rowTagSlugs: 행의 대상 slug들, deadline: YYYY-MM-DD|null, today: YYYY-MM-DD */
export function matches(f: ListFilter, rowTagSlugs: readonly string[], deadline: string | null, today: string): boolean {
  if (f.tags.length && !f.tags.some((t) => rowTagSlugs.includes(t))) return false;
  if (f.due) {
    if (!deadline) return false;
    const days = Math.round((Date.parse(`${deadline}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / DAY);
    if (days < 0 || days > f.due) return false;
  }
  return true;
}

/** 칩 하나 누르기 = 그 대상을 켜고 끈다 */
export function toggleTag(f: ListFilter, slug: string): ListFilter {
  return { ...f, tags: f.tags.includes(slug) ? f.tags.filter((t) => t !== slug) : [...f.tags, slug] };
}
