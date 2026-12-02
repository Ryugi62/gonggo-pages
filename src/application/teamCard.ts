// SPEC §52 빈칸 4 — 수락 뒤 「지금까지 정한 것 정리」. 문장은 core toTeamCard(연락처 없음), 여기는 어느 공고인지 고르기와 링크만.
import { toTeamCard } from '@gonggokok/core';

export interface TeamCardParams {
  slug: string | null;
  listing: { name: string; url: string; deadline: string | null } | null;
  recruit: { title: string; ideaLine: string };
  me: { nickname: string; fields: string[] };
  peers: { nickname: string; fields: string[] }[];
  today: string;
  origin: string;
}

export function teamCardText(p: TeamCardParams): string {
  const text = toTeamCard({
    listingName: p.listing?.name ?? (p.recruit.title.trim() || '팀 모집'),
    listingUrl: p.listing?.url ?? p.origin,
    deadline: p.listing?.deadline ?? null,
    today: p.today,
    frameUrl: p.slug && p.listing ? `${p.origin}/start/frame/?g=${encodeURIComponent(p.slug)}` : `${p.origin}/start/`,
    ideaLine: p.recruit.ideaLine,
    roles: [p.me, ...p.peers],
  });
  // 공고를 못 정했으면 「공고 원문」 줄은 뺀다 — 공고콕 홈을 원문처럼 가리키지 않게
  if (!p.listing) return text.split('\n').filter((l) => !l.startsWith('공고 원문:')).join('\n');
  const lines = text.split('\n');
  lines.splice(1, 0, `공고: ${p.listing.name}`);   // 제목 다음 줄에 공고 이름
  return lines.join('\n');
}

const MAX_SLUG = 200;
/** 어느 공고로 팀을 꾸리나 — 주소의 g > 저장해 둔 값 > 가장 최근에 연 준비 틀 */
export function pickListingSlug(search: string, stored: string | null, opened: string[]): string | null {
  const g = new URLSearchParams(search).get('g');
  if (g && g.length <= MAX_SLUG) return g;
  if (stored && stored.length <= MAX_SLUG) return stored;
  return opened.length ? opened[opened.length - 1] : null;
}
