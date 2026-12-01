// 해외 필터 이음 — 판단(해외 대회 여부·교환학생/해외취업 태그·근거 낱말)은 전부 공용 core(앱·미니앱과 같은 코드).
// 여기는 목록 행·필터 화면이 쓰는 이름·slug 표와 공개 공고 → core 입력 옮기기만.
import { isAbroad, abroadTags, ABROAD_TAGS, type AbroadTagEvidence } from '@gonggokok/core';

export interface AbroadInput { name: string; eligibilityQuote: string | null; category?: string }
export interface ExtraTag { name: string; slug: string; blurb: string }

/** 목록 칩·필터에 쓰는 이름 → 주소용 slug (대상 태그 slug와 겹치지 않는다) */
export const EXTRA_TAGS: readonly ExtraTag[] = [
  { name: '해외', slug: 'abroad', blurb: '해외·국제·글로벌 대회' },
  { name: ABROAD_TAGS.exchange, slug: 'exchange', blurb: '교환학생·유학·어학연수·해외 교류와 이어지는 공고' },
  { name: ABROAD_TAGS.job, slug: 'abroad-job', blurb: '해외 인턴·해외 취업과 이어지는 공고' },
];

export function extraTagNames(l: AbroadInput): string[] {
  const names: string[] = [];
  if (isAbroad(l)) names.push('해외');
  for (const t of abroadTags(l)) names.push(t.tag);
  return names;
}
export const extraTagSlugs = (l: AbroadInput): string[] =>
  extraTagNames(l).map((n) => EXTRA_TAGS.find((t) => t.name === n)!.slug);

/** 상세 화면 근거 줄 — 태그 + 공고 이름·자격 문장 인용 */
export const abroadNotes = (l: AbroadInput): AbroadTagEvidence[] => abroadTags(l);
