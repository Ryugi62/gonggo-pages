// SPEC §73 — 공유 그림(대화방에 뜨는 1200×630)에 적는 글과 파일 이름. 순수.
import { titleNameFull } from '@gonggokok/core';
import type { PublicListing } from './listing.ts';
import { deadlineTimeOf, isOpen } from './freshness.ts';
import { dDay, formatDate } from './format.ts';
import { tokenHash } from './tokenHash.ts';
import { tracksLeft } from './tracks.ts';
import { bundleFeed, bundleTitle, type Bundle } from './bundle.ts';

export interface OgCard { slug: string; label: string; name: string; host: string | null; due: string; track: string | null }
/** 마감된 공고, 다른 화면, 그림을 못 만든 때 쓰는 공통 그림 */
export const OG_COMMON = '/og.png';
/** 모양(글자 크기, 자리, 색)을 바꾸면 올린다 — 대화방에 남은 옛 그림 대신 새 파일 이름이 나간다 */
const SHAPE = 2;
/** 이보다 먼 마감에는 해를 적는다 — 「11월 30일」이 지난 날로 읽히지 않게 */
const YEAR_FROM_DAYS = 183;

/** 주최 이름 속 한자·가나 괄호는 뺀다 — 「Ise-Shima Art Company (株式会社…), 일본」 */
export const hostForOg = (host: string | null): string | null =>
  host && host.replace(/\s*[(（][^()（）]*[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}][^()（）]*[)）]/gu, '').replace(/ +/g, ' ').trim() || null;

export function ogCardOf(l: PublicListing, today: string, hm?: string): OgCard | null {
  if (!isOpen(l, today, hm)) return null;
  const name = titleNameFull(l.name), time = deadlineTimeOf(l.deadlineTime);
  const date = l.deadline && formatDate(l.deadline, dDay(l.deadline, today) >= YEAR_FROM_DAYS ? today : undefined);
  const when = date ? `${date}${time ? ` ${time}` : ''}` : '';
  // 부문 마감이 둘 이상 남았으면 첫 마감만 — 나란한 부문과 차례인 단계 모두에 맞는 말(정한 모양 4-1 1)
  const first = !!(l.deadline && l.tracks && tracksLeft(l.tracks, today, hm).length > 1);
  return {
    slug: l.slug, label: l.category, name,
    host: l.organizer && !name.includes(l.organizer) ? hostForOg(l.organizer) : null,   // 상세 제목 밑과 같은 규칙
    due: !when ? '상시 모집' : first ? `첫 마감 ${when}` : `${when} 마감`,
    track: (!first && l.deadline && l.track) || null,
  };
}
/** 분야 묶음 — 건수는 적지 않는다(대화방에 남은 그림이 틀린 말이 된다) */
export const ogBundleCard = (b: Pick<Bundle, 'cat' | 'slug' | 'name'>): OgCard => ({ slug: bundleFeed(b), label: '공고 모음', name: bundleTitle(b), host: '지금 접수 중인 공고를 마감 가까운 순으로', due: '', track: null });

/** 적는 글이 하나라도 바뀌면 이름이 바뀐다 */
export const ogImagePath = (c: OgCard): string => `/og/${c.slug}-${tokenHash(JSON.stringify([SHAPE, c.label, c.name, c.host, c.track, c.due]))}.png`;
