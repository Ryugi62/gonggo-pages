// SPEC §52 빈칸 6 — 수상했어요 → 후기 틀. 판단·문장은 core buildAwardReview, 여기는 수상명 고르기·링크 만들기만.
// 뼈대만 만들고 문장은 이용자가 직접 쓴다. 게시도 이용자가 직접(공고콕이 대신 올리지 않는다).
import { buildAwardReview, type PrepFrame } from '@gonggokok/core';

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

/** 블로그에 붙여도 # 기호가 안 남게 — 제목은 그대로, 절 머리는 ■ */
const plain = (md: string): string => md.split('\n').map((l) => (l.startsWith('## ') ? `■ ${l.slice(3)}` : l.startsWith('# ') ? l.slice(2) : l)).join('\n');

export const reviewDraft = (f: PrepFrame, award: string, origin: string): string =>
  plain(buildAwardReview(f, { award, frameUrl: `${origin}/start/frame/?g=${encodeURIComponent(f.slug)}` }));
