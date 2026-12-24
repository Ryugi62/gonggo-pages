// SPEC §73 — 공유 그림(대화방에 뜨는 1200×630)에 적는 글과 파일 이름. 순수.
import { titleNameFull } from '@gonggokok/core';
import type { PublicListing } from './listing.ts';
import { deadlineTimeOf, isOpen } from './freshness.ts';
import { dDay, formatDate } from './format.ts';
import { tokenHash } from './tokenHash.ts';

export interface OgCard { slug: string; label: string; name: string; host: string | null; due: string; track: string | null }
/** 마감된 공고, 다른 화면, 그림을 못 만든 때 쓰는 공통 그림 */
export const OG_COMMON = '/og.png';
/** 모양(글자 크기, 자리, 색)을 바꾸면 올린다 — 대화방에 남은 옛 그림 대신 새 파일 이름이 나간다 */
const SHAPE = 1;
/** 이보다 먼 마감에는 해를 적는다 — 「11월 30일」이 지난 날로 읽히지 않게 */
const YEAR_FROM_DAYS = 183;

export function ogCardOf(l: PublicListing, today: string, hm?: string): OgCard | null {
  if (!isOpen(l, today, hm)) return null;
  const name = titleNameFull(l.name), time = deadlineTimeOf(l.deadlineTime);
  const date = l.deadline && formatDate(l.deadline, dDay(l.deadline, today) >= YEAR_FROM_DAYS ? today : undefined);
  return {
    slug: l.slug, label: l.category, name,
    host: l.organizer && !name.includes(l.organizer) ? l.organizer : null,   // 상세 제목 밑과 같은 규칙
    due: date ? `${date}${time ? ` ${time}` : ''} 마감` : '상시 모집',
    track: (l.deadline && l.track) || null,
  };
}
/** 분야 묶음 — 건수는 적지 않는다(대화방에 남은 그림이 틀린 말이 된다) */
export const ogBundleCard = (b: { slug: string; name: string }): OgCard => ({ slug: `contest-${b.slug}`, label: '공고 모음', name: `${b.name} 공모전`, host: '지금 접수 중인 공고를 마감 가까운 순으로', due: '', track: null });

/** 적는 글이 하나라도 바뀌면 이름이 바뀐다 */
export const ogImagePath = (c: OgCard): string => `/og/${c.slug}-${tokenHash(JSON.stringify([SHAPE, c.label, c.name, c.host, c.track, c.due]))}.png`;
