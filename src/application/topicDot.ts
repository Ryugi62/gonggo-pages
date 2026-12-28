// 초안과 준비 틀 제목 왼쪽 주제 색 점(SPEC §110) — 공개 상세 JSON의 주제로 칠한다. 못 받으면 회색 그대로
import { SHELF_COLOR, isShelfTopic } from '@gonggokok/core';
import { shelfDetailUrl } from './homeShelf.ts';
export async function paintTopicDot(slug: string, dots: Iterable<HTMLElement>): Promise<void> {
  try { const r = await fetch(shelfDetailUrl(slug)), j = r.ok ? await r.json() : null; if (isShelfTopic(j?.shelf)) for (const d of dots) d.style.setProperty('--dot', SHELF_COLOR[j.shelf as keyof typeof SHELF_COLOR]); } catch { /* 회색 점 */ }
}
