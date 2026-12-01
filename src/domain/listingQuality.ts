// SPEC §47 AC-220 — 화면에 싣기 전 데이터 정합(데이터 파일은 그대로, 읽는 곳 한 곳에서). 순수.
import type { Category, EligibilityTag } from './category.ts';
import type { PublicListing } from './listing.ts';

const ACTIVITY = /서포터즈|기자단|홍보단|홍보대사|앰배서더|엠버서더|체험단|멘티\s*모집/i;
const EVENT = /이벤트|\bEVENT\b|댓글|구독|팔로우|인증|설문/i;
const CONTEST = /공모|경진|대회|경연|어워드|챌린지|해커톤/;

/** 공모전 분류에 섞인 대외활동(서포터즈·기자단·이벤트)을 대외활동으로 */
export function refineCategory(category: Category, name: string): Category {
  if (category !== '공모전') return category;
  if (ACTIVITY.test(name)) return '대외활동';
  if (EVENT.test(name) && !CONTEST.test(name)) return '대외활동';
  return category;
}

const TITLE_DUE = /\(\s*~\s*(\d{1,2})\s*\/\s*(\d{1,2})/;
const DAY = 86_400_000;

/** 제목 「(~M/D…)」가 마감일보다 1~7일 이르면 제목 날짜, 아니면 마감일 그대로 */
export function titleDeadline(name: string, deadline: string): string {
  const m = TITLE_DUE.exec(name);
  if (!m) return deadline;
  const y = Number(deadline.slice(0, 4));
  const mm = Number(m[1]), dd = Number(m[2]);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return deadline;
  const at = (yy: number) => `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  const end = Date.parse(`${deadline}T00:00:00Z`);
  for (const cand of [at(y), at(y - 1)]) {
    const gap = (end - Date.parse(`${cand}T00:00:00Z`)) / DAY;
    if (gap >= 1 && gap <= 7) return cand;
  }
  return deadline;
}

const MEMO = /미열람|미확정|확인\s*필요|열람\s*필요|판독/;
const CORP = /(?:^|[\s(])(?:사|재|주|유|합|社)\)$/;
/** SPEC §47 AC-233 — 주최 값에 섞인 내부 메모·깨진 괄호를 걷는다. 걷고 남는 게 메모면 null */
export function cleanOrganizer(o: string | null | undefined): string | null {
  if (!o) return null;
  let t = o.split(/\s+[—–]\s+/)[0].trim();
  if (MEMO.test(t)) return null;
  // 짝 없는 여는 괄호(말줄임으로 잘린 꼬리)부터 끝까지 뗀다
  const opens = [...t].reduce((a, ch, i) => (ch === '(' ? [...a, i] : ch === ')' && a.length ? a.slice(0, -1) : a), [] as number[]);
  if (opens.length) t = t.slice(0, opens[0]).trim();
  // 짝 없는 닫는 괄호는 법인 약칭(사)·재)·(주))이 아니면 뗀다
  let depth = 0, out = '';
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '(') depth++;
    if (ch === ')') { if (depth) depth--; else if (!CORP.test(t.slice(0, i + 1))) continue; }
    out += ch;
  }
  t = out.replace(/…$/, '').trim();
  return t.length >= 2 ? t : null;
}

export function refineListing<T extends Pick<PublicListing, 'name' | 'category' | 'deadline'> & { organizer?: string | null }>(l: T): T {
  const category = refineCategory(l.category, l.name);
  const deadline = l.deadline ? titleDeadline(l.name, l.deadline) : l.deadline;
  const organizer = 'organizer' in l ? cleanOrganizer(l.organizer) : l.organizer;
  return category === l.category && deadline === l.deadline && organizer === l.organizer ? l : { ...l, category, deadline, organizer };
}

const GENERAL: readonly EligibilityTag[] = ['대학생', '청년', '누구나'];
/** 홈 마감 임박 = 대학생·청년·누구나 중 하나라도 낼 수 있는 공고 */
export const isGeneralAudience = (l: Pick<PublicListing, 'tags'>) => l.tags.some((t) => GENERAL.includes(t));
