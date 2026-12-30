// §65 공고별 초안 편집기 판정 — 순수 함수(저장소·fetch·DOM 모름). 기존 규칙을 그대로 따른다:
//  · 초안 금지 판정 = core draftGate(AI 금지·평가항목 없음·비경쟁 지원사업) → 요건 검토만(생성 0)
//  · 그 밖의 공고는 누구나 바로 쓴다(12/23 전부 무료)
export { draftOutline, rememberDraft, draftIdeaProblem, DRAFT_IDEA_MAX, reviewChecklist, draftDocOf, draftGate, NO_GHOSTWRITING, type DraftDoc } from '@gonggokok/core';

export { showDraftRetry, draftTopic, draftTools, fullDraft, rejectedDraft, draftRequest, draftSource } from '@gonggokok/core/draft-response';
export const draftKey = (slug: string): string => `gk_draft:${slug}`;
/** 전체 복사 글 — 「## 머리말」 + 본문, 항목 사이 빈 줄 */
export const docSectionsText = (sections: readonly { heading: string; body: string }[]): string => sections.map((s) => `## ${s.heading}\n${s.body}`).join('\n\n');

import { isOpen, isAudition, parseKit, parseDraftDoc as parseLocal } from '@gonggokok/core';
import { toCoreListing } from './startFlow.ts';
import type { PublicListing } from '../domain/listing.ts';

/** 요청한 공고의 상세만 사용한다. 두 판정 중 하나라도 금지면 검토만 허용한다. */
export function editorListing(input:unknown, slug:string) {
  const data=input as {slug?:string;aiUse?:string;raw?:PublicListing & {kit?:unknown;judging?:unknown;deliverable?:unknown;lending?:unknown}}|null;
  const raw=data?.raw;
  if(!raw || data?.slug!==slug || raw.slug!==slug || typeof raw.name!=='string' ||
    !['공모전','해커톤','지원사업','대외활동','장학'].includes(raw.category) || typeof raw.url!=='string' || !/^https?:\/\//i.test(raw.url))return null;
  const listing=toCoreListing(raw,undefined,raw.lending===true);
  listing.deliverable=typeof raw.deliverable==='string'?raw.deliverable:null;
  listing.judging=typeof raw.judging==='string'?raw.judging:null;
  listing.kit=parseKit(raw.kit);
  if(data.aiUse==='FORBIDDEN' || listing.kit?.aiBanQuote)listing.aiUse='FORBIDDEN';
  return listing;
}


// 추천 목록은 중복을 합치지만 저장·이용권은 요청한 공고의 식별자를 그대로 쓴다.
export function directFrameListing(input: unknown, slug: string, today: string) {
  const listing = editorListing(input, slug);
  return listing && (listing.rolling === true || (typeof listing.deadline === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(listing.deadline))) &&
    isOpen(listing, today) && !isAudition(listing) ? listing : null;
}

export function parseDraftDoc(raw:string|null) {
  const doc=parseLocal(raw);
  return doc && Number.isFinite(Date.parse(doc.updatedAt)) ? doc : null;
}

import { isOpen as openAt } from '../domain/freshness.ts';
import { kstNow } from './startFlow.ts';
export function auditionNotice(l: ReturnType<typeof editorListing>, now = kstNow()) {
  if (!l || !isAudition(l) || !openAt(l, now.today, now.hm)) return null;
  return {title: '오디션은 준비 화면이 없어요', body: '일정과 낼 것은 공고에서 볼 수 있어요.', label: '이 공고 보기', href: `/g/${encodeURIComponent(l.slug)}/`};
}
