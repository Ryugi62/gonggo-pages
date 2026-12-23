// 공고별 초안 — 사용자 아이디어 반영·편집·재개(12/16 사용자 확장 목표, 웹 SPEC §65 · 미니앱 단위 170).
// 바뀐 정책: 옛 초안은 공고 하나에 공통 뼈대 하나(slug 캐시). 이제 지원자가 아이디어를 적으면 그 아이디어를 예시 문장의 주제로 쓰는 초안을 만든다.
// 유지한 제약: draftGate(AI 금지·평가항목 없음·비경쟁 지원사업이면 만들지 않음) · parseDraft·draftViolations 검사 · 원문 밖 사실 금지 · [내 경험] 자리 · 대필 아님.
// AI 금지 공고는 초안 대신 원문에서 읽은 요건 검토 목록(reviewChecklist)만 준다.
import type { Listing } from './listing.ts';
import type { PrepFrame } from './prepFrame.ts';
import { DRAFT_LABELS, MY_EXPERIENCE, draftCriteria, draftPrompt, type DraftSection } from './aiDraft.ts';

/** 아이디어 입력 최대 글자 */
export const DRAFT_IDEA_MAX = 300;

/** 아이디어 입력 검사 — 문제 문장(없으면 null). 연락처·링크는 받지 않는다(초안 서버로 가는 글이라 개인정보 0) */
export function draftIdeaProblem(v: string): string | null {
  const t = v.trim();
  if ([...t].length > DRAFT_IDEA_MAX) return `아이디어는 ${DRAFT_IDEA_MAX}자까지 쓸 수 있어요`;
  if (/https?:\/\/|www\./i.test(t)) return '아이디어에는 링크를 넣지 않아요';
  if (/\d{2,3}[-.\s]?\d{3,4}[-.\s]?\d{4}|@[a-z0-9-]+\.[a-z]/i.test(t)) return '아이디어에는 연락처를 넣지 않아요';
  return null;
}

/** 아이디어 반영 프롬프트 — 아이디어가 비면 옛 draftPrompt와 바이트 같음. 초안 금지(draftGate)면 빈 글(부르지 않는다) */
export function ideaDraftPrompt(l: Listing, frame: PrepFrame, idea: string): string {
  const base = draftPrompt(l, frame);
  const t = idea.trim();
  if (!base || !t) return base;
  const [head, toc] = base.split('\n[목차]\n');
  const extra = [
    ...(l.deliverable ? [`- 제출물(공고 요약): ${l.deliverable}`, '형식과 분량을 지키고 개인정보는 예시에 넣지 마세요.'] : []),
    '',
    '[지원자 아이디어 — 지원자가 적은 글, 사실 확인 안 됨]',
    t,
    '',
    '[아이디어 규칙]',
    '- 예시 문장은 위 아이디어를 주제로 써요. 아이디어에 없는 기능·수치·성과를 덧붙이지 마세요.',
    '- 아이디어가 이미 이뤄진 일처럼 쓰지 마세요(「~할 계획이에요」「~를 보여 줄 수 있어요」).',
    // 이 줄이 없으면 모델이 [내 경험] 자리에 아이디어를 채워 넣어 검사에서 버려진다(12/23 실측: 첫 모델 24번 중 3번만 통과)
    `- 모든 예시 문장에는 ${MY_EXPERIENCE} 표시를 그대로 한 번 넣어요. 아이디어나 다른 말로 바꾸거나 채우지 마세요. 아이디어는 그 자리 밖에 써요.`,
    `  꼴: - ${DRAFT_LABELS.example}: ${MY_EXPERIENCE}에서 얻은 생각으로 <아이디어의 한 부분>을 보여 줄 수 있어요`,
  ];
  return `${head}\n${extra.join('\n')}\n\n[목차]\n${toc}`;
}

export function draftOutline(frame: PrepFrame) {
  const rows = draftCriteria(frame).map(c => c.weight == null ? c.name : `${c.name} · ${c.weight}점`);
  const title = frame.source === '공식' ? '공식 심사 기준' : '분류별 추천 목차';
  return { title: `${title} ${rows.length}개`, rows };
}

export interface ReviewItem { label: string; quote: string }
const CLAUSE_REVIEW: Record<string, string> = { AI_USE: 'AI 사용', ORIGINALITY_PLEDGE: '본인 창작 서약', DUPLICATE_BENEFIT: '중복 수혜', DUPLICATE_AWARD: '중복 수상', ONSITE: '현장 참석', TEAM: '팀 구성', BUSINESS_AGE: '업력' };

/** 요건 검토 목록(AI 금지 공고 등 초안을 만들지 않는 공고) — 원문 인용만, 없는 칸은 뺀다 */
export function reviewChecklist(l: Listing, frame: Pick<PrepFrame, 'officialText'>): ReviewItem[] {
  const out: ReviewItem[] = [];
  const push = (label: string, q: string | null | undefined) => { const t = (q ?? '').trim(); if (t && !out.some((x) => x.label === label && x.quote === t)) out.push({ label, quote: t }); };
  push('자격', l.eligibilityQuote);
  push('제출물', l.deliverable);
  for (const c of l.clauses ?? []) if (c.kind !== 'ELIGIBILITY' && CLAUSE_REVIEW[c.kind]) push(CLAUSE_REVIEW[c.kind]!, c.quote);
  push('AI 사용', (l.kit as { aiBanQuote?: string | null } | null | undefined)?.aiBanQuote); // 금지 근거가 kit 원문에만 있는 공고(applyAiBan과 같은 칸)
  push('평가 항목', l.judging ?? frame.officialText);
  return out;
}

/** 초안 문서 — 이 기기에 저장해 편집·재개한다(서버 저장 없음) */
export interface DraftDoc { v: 1; slug: string; idea: string; sections: DraftSection[]; updatedAt: string }
export const draftDocOf = (slug: string, idea: string, sections: readonly DraftSection[], updatedAt: string): DraftDoc => ({ v: 1, slug, idea, sections: sections.map((s) => ({ heading: s.heading, body: s.body })), updatedAt });
export function parseDraftDoc(raw: string | null): DraftDoc | null {
  if (!raw) return null;
  try {
    const o = JSON.parse(raw) as Partial<DraftDoc>;
    if (o?.v !== 1 || typeof o.slug !== 'string' || typeof o.idea !== 'string' || typeof o.updatedAt !== 'string' || !Array.isArray(o.sections)) return null;
    const sections = o.sections.filter((s): s is DraftSection => !!s && typeof s.heading === 'string' && typeof s.body === 'string');
    return { v: 1, slug: o.slug, idea: o.idea, sections, updatedAt: o.updatedAt };
  } catch { return null; }
}


/** 홈은 최근 문서의 키만 보관한다. 아이디어 원문은 공고별 편집기 저장소에만 있다. */
export const LAST_DRAFT_KEY = 'gonggo-last-draft-v1';
export type DraftResume = { slug:string; kind:'idea'|'draft' };
const draftSlug = /^[a-zA-Z0-9_-]{1,160}$/;
export function latestDraft(read:(key:string)=>string|null, key:(slug:string)=>string):DraftResume|null {
  try {
    const slug=read(LAST_DRAFT_KEY);
    if(!slug || !draftSlug.test(slug))return null;
    const doc=parseDraftDoc(read(key(slug)));
    if(!doc || doc.slug!==slug || draftIdeaProblem(doc.idea))return null;
    if(doc.sections.length)return {slug, kind:'draft'};
    return doc.idea.trim() ? {slug, kind:'idea'} : null;
  } catch { return null; }
}

export function rememberDraft(doc:DraftDoc, key:(slug:string)=>string, write:(key:string,value:string)=>boolean):boolean {
  if(!draftSlug.test(doc.slug) || draftIdeaProblem(doc.idea))return false;
  try {
    if(!write(key(doc.slug),JSON.stringify(doc)))return false;
  } catch { return false; }
  if(doc.idea.trim() || doc.sections.length){
    try { write(LAST_DRAFT_KEY,doc.slug); } catch { /* 홈 링크가 없어도 편집 내용은 저장됐다. */ }
  }
  return true;
}
