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

interface AwardPick { slug: string; name: string; organizer?: string | null; category: string; deadline: string | null }
/** 「어느 대회에서 받았나요?」 후보 — 검색어가 없으면 이 기기에서 연 대회(최근순) → 저장한 대회(중복·풀에 없는 것 제외), 있으면 풀 전체에서 core 검색 규칙(matchesQuery)으로 */
export function awardCandidates<T extends AwardPick>(pool: readonly T[], opened: readonly string[], saved: readonly string[], query: string, limit = 30, today?: string): T[] {
  const q = query.trim();
  // 17회차 r1: today를 주면 마감이 지난 대회만(수상했다는 맥락 — 아직 마감 전·상시 대회는 후보에서 뺀다)
  const done = today ? pool.filter((l) => !!l.deadline && l.deadline < today) : pool;
  if (q) return done.filter((l) => matchesQuery(l.name, q, l.organizer)).slice(0, limit);
  const bySlug = new Map(done.map((l) => [l.slug, l] as const));
  const order = [...[...opened].reverse(), ...saved];
  const seen = new Set<string>();
  const out: T[] = [];
  for (const s of order) { const l = bySlug.get(s); if (l && !seen.has(s)) { seen.add(s); out.push(l); } }
  return out.slice(0, limit);
}

/** 후기 틀 뼈대용 준비 틀 — 사용 기록(무료 1개)을 건드리지 않는다. 찾기로 고른 아무 대회나 후기 틀이 열려야 해서(웹 11회차 r1: 연 대회만 고를 수 있던 길) */
export const reviewFrameOf = (l: Parameters<typeof buildPrepFrame>[0], today: string): PrepFrame => buildPrepFrame(l, today);

/** 후기 틀 화면 뒤로 — 실제로 돌아갈 곳과 같은 글자(공고 없이 열렸으면 내 정보, 고르기에서 왔으면 고르기, 아니면 준비 틀) */
export function reviewBackOf(slug: string, from?: string | null): { label: string; href: string } {
  if (!slug) return { label: BACK_LABEL, href: '/me/' };
  if (from === 'pick') return { label: BACK_LABEL, href: '/start/review/' };
  return { label: BACK_LABEL, href: `/start/frame/?g=${encodeURIComponent(slug)}` };
}

/** 블로그에 붙여도 # 기호가 안 남게 — 제목은 그대로, 절 머리는 ■ */
const plain = (md: string): string => md.split('\n').map((l) => (l.startsWith('## ') ? `■ ${l.slice(3)}` : l.startsWith('# ') ? l.slice(2) : l)).join('\n');

export const reviewDraft = (f: PrepFrame, award: string, origin: string): string =>
  plain(buildAwardReview(f, { award, frameUrl: `${origin}/start/frame/?g=${encodeURIComponent(f.slug)}` }));
