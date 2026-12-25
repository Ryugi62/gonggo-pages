// 목록 쪽 보조 — 목록 정리(비공고·시험·먼 글 제외, 같은 대회 하나)는 core listRows 한 곳(세 문 한 벌, 문 쪽 사본 없음).
// 여기는 자격 인용 그림 이모지 걷기와 연령 칩 보정만. DOM·fetch를 모른다.
import { youthOnly, dropDdayTag } from '@gonggokok/core';

/** 초·중·고·청소년만 받는 공고(core youthOnly)에는 「누구나」 칩을 달지 않는다 — 원문 「초·중·고등학생 누구나」는 그 학생 안의 누구나(12/07 웹 검수3 r1) */
export function withoutAnyoneForYouth<T extends { name: string; eligibilityQuote: string | null; tags: readonly string[] }>(l: T): T {
  return l.tags.includes('누구나') && youthOnly(l.name, l.eligibilityQuote) ? { ...l, tags: l.tags.filter((t) => t !== '누구나') } : l;
}

/** 수집 때 찍힌 마감까지 남은 날 꼬리표([D-1]·(D-3))는 이름이 아니다 — 이름에서 한 번 떼면 화면·브라우저·검색·공유 제목과 쪽 위치 줄이 다 같이 바뀐다(12/25, core dropDdayTag) */
export function withoutDdayTag<T extends { name: string }>(l: T): T {
  const name = dropDdayTag(l.name);
  return name === l.name ? l : { ...l, name };
}

/** 긁어 온 그림 이모지(💁 같은)를 걷는다 — 자격 인용은 글만 보인다 */
export const plainQuote = (s: string): string => s.replace(/[\p{Extended_Pictographic}️‍]+/gu, '').replace(/\s{2,}/g, ' ').trim();

