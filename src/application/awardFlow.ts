// SPEC §52 빈칸 6 — 수상했어요 → 후기 틀. 판단·문장은 core buildAwardReview, 여기는 수상명 고르기·링크 만들기만.
// 뼈대만 만들고 문장은 이용자가 직접 쓴다. 게시도 이용자가 직접(공고콕이 대신 올리지 않는다).
import { buildAwardReview, buildPrepFrame, matchesQuery, type PrepFrame } from '@gonggokok/core';
import { BACK_LABEL } from './picksNav.ts';

export const CUSTOM_AWARD = '직접 입력';
export const AWARD_CHOICES = ['대상', '최우수상', '우수상', '장려상', '입선', CUSTOM_AWARD] as const;
export const AWARD_CUSTOM_MAX = 20;

/** 고른 수상명(직접 입력이면 적은 글) — 복사할 수 없는 상태면 null */
export function resolveAward(choice: string | null, custom: string): string | null {
  if (!choice || !(AWARD_CHOICES as readonly string[]).includes(choice)) return null;
  if (choice !== CUSTOM_AWARD) return choice;
  const t = [...custom.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, AWARD_CUSTOM_MAX).join('').trim();
  return t || null;
}

interface AwardPick { slug: string; name: string; organizer?: string | null; category: string; deadline: string | null; past?: true }

/** 지난 대회 색인 한 줄 — [slug, 이름, 마감일]만(웹 23회차 r1: 받은 상은 끝난 대회에서 나오는데 풀은 열린 공고뿐이었다) */
export type PastRow = readonly [string, string, string];
const DAY = 86_400_000;
/** 빌드 때 만든다: 마감이 오늘보다 앞이고 days일 안인 공고의 이름·slug·마감일(최근 마감 순, 같은 이름·마감은 한 줄) */
export function pastIndexOf(listings: readonly { slug: string; name: string; deadline: string | null; rolling?: boolean }[], today: string, days = 365): PastRow[] {
  const t = Date.parse(`${today}T00:00:00Z`);
  const seen = new Set<string>();
  const out: PastRow[] = [];
  for (const l of listings) {
    if (!l.deadline || l.rolling || l.deadline >= today) continue;
    const d = Date.parse(`${l.deadline}T00:00:00Z`);
    if (!Number.isFinite(d) || t - d > days * DAY) continue;
    const key = `${l.name}|${l.deadline}`;
    if (seen.has(key)) continue;
    seen.add(key); out.push([l.slug, l.name, l.deadline]);
  }
  return out.sort((a, b) => (a[2] < b[2] ? 1 : a[2] > b[2] ? -1 : 0));
}
/** 화면이 받은 past.json을 후보 꼴로 푼다 — 깨진 줄은 거른다 */
export function decodePast(raw: unknown): AwardPick[] {
  if (!Array.isArray(raw)) return [];
  const out: AwardPick[] = [];
  for (const r of raw) if (Array.isArray(r) && typeof r[0] === 'string' && typeof r[1] === 'string' && typeof r[2] === 'string') out.push({ slug: r[0], name: r[1], deadline: r[2], category: '', organizer: null, past: true });
  return out;
}
/** 지난 대회 행 보조 줄 — 「12월 1일 마감」(해가 다르면 연도 앞에) */
export function pastLine(deadline: string, today: string): string {
  const [y, m, d] = deadline.split('-').map(Number);
  return `${deadline.slice(0, 4) !== today.slice(0, 4) ? `${y}년 ` : ''}${m}월 ${d}일 마감`;
}

/** 「어느 대회에서 받았나요?」 후보 — 검색어가 없으면 이 기기에서 연 대회(최근순) → 저장한 대회(중복·풀에 없는 것 제외), 있으면 지난 대회(최근 마감 순)가 앞, 그 뒤 풀에서 core 검색 규칙(matchesQuery)으로 */
export function awardCandidates<T extends AwardPick>(pool: readonly T[], opened: readonly string[], saved: readonly string[], query: string, limit = 30, past: readonly AwardPick[] = []): (T | AwardPick)[] {
  const q = query.trim();
  // 23회차 r1: 풀은 열린 공고뿐 — 지난 대회 색인(past)을 앞에 합친다(받은 상은 대부분 끝난 대회)
  if (q) return [...past.filter((l) => matchesQuery(l.name, q, l.organizer)).sort((a, b) => ((a.deadline ?? '') < (b.deadline ?? '') ? 1 : (a.deadline ?? '') > (b.deadline ?? '') ? -1 : 0)), ...pool.filter((l) => matchesQuery(l.name, q, l.organizer))].slice(0, limit);
  const bySlug = new Map(pool.map((l) => [l.slug, l] as const));
  const order = [...[...opened].reverse(), ...saved];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const s of order) { const l = bySlug.get(s); if (l && !seen.has(s)) { seen.add(s); out.push(l); } }
  return out.slice(0, limit);
}

/** 후기 틀 뼈대용 준비 틀 — 사용 기록(무료 1개)을 건드리지 않는다. 찾기로 고른 아무 대회나 후기 틀이 열려야 해서(웹 11회차 r1: 연 대회만 고를 수 있던 길) */
export const reviewFrameOf = (l: Parameters<typeof buildPrepFrame>[0], today: string): PrepFrame => buildPrepFrame(l, today);

/** 목록에 없는 대회 — 적은 이름만으로 만드는 일반 후기 틀의 slug·주소 표시(`?n=이름`) */
export const NAMED_SLUG = 'named';
export const NAMED_MAX = 40;
/** 적은 이름 정리(꺾쇠 제거·공백 접기·40자) — 비면 null */
export function cleanNamed(raw: string): string | null {
  const t = [...raw.replace(/[<>]/g, '').replace(/\s+/g, ' ').trim()].slice(0, NAMED_MAX).join('').trim();
  return t || null;
}
/** 적은 이름만 있는 틀 — 대회 정보는 지어내지 않는다(이름 말고 전부 비움) */
export function namedReviewFrame(name: string, today: string): PrepFrame {
  const l = {
    slug: NAMED_SLUG, name, category: '공모전', deadline: null, deadlineTime: null, rolling: false, url: '',
    organizer: null, prize: null, eligibilityQuote: null,
    constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true },
    clauses: [], aiUse: 'UNSTATED', judging: null, deliverable: null,
  } as unknown as Parameters<typeof buildPrepFrame>[0];
  return buildPrepFrame(l, today);
}

/** 고르기 검색어를 주소 ?q=에 둔다 — 적은 이름 틀에서 뒤로 와도 검색칸·결과가 되살아난다(웹 19회차 r1) */
export function pickQueryOf(search: string): string {
  return cleanNamed(new URLSearchParams(search).get('q') ?? '') ?? '';
}
/** 지금 주소의 검색 문자열에서 q만 바꾼다(비면 지움) — 다른 값은 그대로 */
export function pickSearchWith(search: string, q: string): string {
  const p = new URLSearchParams(search);
  const t = cleanNamed(q);
  if (t) p.set('q', t); else p.delete('q');
  const s = p.toString();
  return s ? `?${s}` : '';
}

/** 후기 틀 화면 뒤로 — 실제로 돌아갈 곳과 같은 글자(공고 없이 열렸으면 내 정보, 고르기에서 왔으면 고르기, 아니면 준비 틀) */
export function reviewBackOf(slug: string, from?: string | null): { label: string; href: string } {
  if (!slug && from !== 'pick') return { label: BACK_LABEL, href: '/me/' };
  if (from === 'pick') return { label: BACK_LABEL, href: '/start/review/' };
  return { label: BACK_LABEL, href: `/start/frame/?g=${encodeURIComponent(slug)}` };
}

/** 블로그에 붙여도 # 기호가 안 남게 — 제목은 그대로, 절 머리는 · (■는 체크박스처럼 읽혀 뺐다, 웹 19회차 r1) */
const plain = (md: string): string => md.split('\n').map((l) => (l.startsWith('## ') ? `· ${l.slice(3)}` : l.startsWith('# ') ? l.slice(2) : l)).join('\n');

export const reviewDraft = (f: PrepFrame, award: string, origin: string): string => {
  const named = f.slug === NAMED_SLUG;   // 적은 이름만 있는 틀은 준비 틀·원문 주소가 없다 — 홈 주소, 원문은 직접 적기
  const text = plain(buildAwardReview(f, { award, frameUrl: named ? origin : `${origin}/start/frame/?g=${encodeURIComponent(f.slug)}` }));
  return named ? text.replace(/^- 공고 원문: $/m, '- 공고 원문: (직접 적기 — 공고 주소)') : text;
};
