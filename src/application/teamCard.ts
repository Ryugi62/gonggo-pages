// SPEC §52 빈칸 4 — 수락 뒤 「지금까지 정한 것 정리」. 문장은 core toTeamCard(연락처 없음), 여기는 어느 공고인지 고르기와 링크만.
import { isAudition, toTeamCard } from '@gonggokok/core';
import { nameDue } from '../domain/tracks.ts';

export interface TeamCardParams {
  slug: string | null;
  listing: { name: string; url: string; deadline: string | null; track?: string } | null;
  recruit: { title: string; ideaLine: string };
  me: { nickname: string; fields: string[] };
  peers: { nickname: string; fields: string[] }[];
  today: string;
  origin: string;
}

export function teamCardText(p: TeamCardParams): string {
  const card = toTeamCard({
    listingName: p.listing?.name ?? (p.recruit.title.trim() || '팀 모집'),
    listingUrl: p.listing?.url ?? p.origin,
    deadline: p.listing?.deadline ?? null,
    today: p.today,
    frameUrl: p.slug && p.listing ? (isAudition(p.listing) ? `${p.origin}/g/${encodeURIComponent(p.slug)}/` : `${p.origin}/start/frame/?g=${encodeURIComponent(p.slug)}`) : `${p.origin}/start/`,
    ideaLine: p.recruit.ideaLine,
    roles: [p.me, ...p.peers],
  });
  // 부문마다 마감이 다르면 어느 부문 마감인지(§71)
  const text = nameDue(card, p.listing?.track);
  // 공고를 못 정했으면 「공고 원문」 줄은 뺀다 — 공고콕 홈을 원문처럼 가리키지 않게
  const lines = text.split('\n');
  if (!p.listing) return lines.filter((l) => !l.startsWith('공고 원문:')).join('\n');
  // 공고 이름은 한 번만(제목은 이름 없이), 역할 아래에 아이디어
  lines[0] = '[공고콕 팀 카드]';
  lines.splice(1, 0, `공고: ${p.listing.name}`);
  const ii = lines.findIndex((l) => l.startsWith('아이디어:'));
  if (ii >= 0) {
    const [idea] = lines.splice(ii, 1);
    const last = lines.reduce((n, l, k) => (l.startsWith('- ') ? k : n), -1);
    lines.splice(last + 1, 0, idea);
  }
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
