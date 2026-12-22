// SPEC §32 AC-116 — 자격 인용에서 내부 분석 메모를 버리고 원문 자격 문장만 남긴다. 순수.
import { findInternalJudgement } from './privacy.ts';

const MEMO_START = /AI\s*과거\s*수상작/;
const ELIG_PHRASE = /(?:참가|응모|지원|신청)\s*(?:자격|대상)\s*(?:은|는|이|:|：)\s*[^,]{2,}/;

/**
 * 메모 표지(「AI 과거 수상작 분석…」)가 있으면 그 앞부분에서 「참가 자격은 …」 문장만 남기고, 자격 문장이 없으면 통째로 버린다(null).
 * 표지가 없어도 내부 낱말(분석 결과·수상 가능성·블라인드 …)이 있으면 문단 전체가 메모라 null.
 */
export function scrubQuote(raw: string): string | null {
  let q = raw;
  const i = q.search(MEMO_START);
  if (i >= 0) {
    const head = q.slice(0, i);
    const m = head.match(ELIG_PHRASE);
    if (!m) return null;
    q = head.slice(m.index!);
  }
  q = q.replace(/[\s,，&·]+$/, '').trim();
  if (findInternalJudgement(q).length) return null;
  return q.length >= 2 ? q : null;
}

// 사이트의 참가 대상 선택지 낱말(씽굿 등) — 인용이 이 낱말뿐이고 「지역 제한·제한 없음」 같은 칸 이름이 끼거나 7개 이상이면 선택지 목록을 통째로 긁은 것(12/22 웹 검수 r1)
const OPTION = /^(?:어린이|유아|초등학생|중학생|고등학생|청소년|동\s*연령대(?:\s*청소년)?|대학생|대학원생|일반인|직장인|외국인|기업|단체|공무원|군인|제한\s*없음|지역\s*제한|기타|누구나)$/;
const META = /지역\s*제한|제한\s*없음/;
/** 자격 인용이 사이트 선택지 목록뿐인가 — 그렇다면 자격 안내가 아니라 빈칸 목록이다 */
export function isOptionListQuote(q: string): boolean {
  const parts = q.replace(/동\s+연령대/g, '동연령대').split(/\s*[,，·\/]\s*|\s+/).filter(Boolean).map((x) => x.replace('동연령대', '동 연령대'));
  const merged: string[] = [];
  for (const p of parts) { const last = merged[merged.length - 1]; if (last && OPTION.test(`${last} ${p}`) && !OPTION.test(p)) merged[merged.length - 1] = `${last} ${p}`; else merged.push(p); }
  if (merged.length < 3 || !merged.every((x) => OPTION.test(x))) return false;
  return merged.some((x) => META.test(x)) || merged.length >= 7;
}

/** 선택지 목록 인용 정리 — 「제한 없음」이 있으면 그 말만(원문 부분 문자열), 「지역 제한」처럼 어느 지역인지 모르는 조건이 끼면 버린다(null). 목록이 아니면 그대로. */
export function tidyOptionList(q: string): string | null {
  if (!isOptionListQuote(q)) return q;
  if (/지역\s*제한/.test(q)) return null;
  const m = q.match(/제한\s*없음/);
  return m ? m[0] : null;
}
