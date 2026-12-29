// 실험 X1·X3(SPEC §19) — 상세 조항 미리보기와 조항 모음. 새 판정은 만들지 않는다:
// 이미 판독된 AI 사용·중복 조항 중 「원문 인용의 방향이 판독과 일치하는 것」만 근거로 쓴다.
import type { PublicListing } from './listing.ts';
import type { Clause, ClauseKind } from './clause.ts';
import { CLAUSE_LABEL } from './clause.ts';
import { aiAllowQuote, aiBanSentence, duplicateQuote } from './bodyClause.ts';
import { aiPolishOnly } from '@gonggokok/core';

export interface AiEvidence { verdict: 'ALLOWED' | 'FORBIDDEN'; quote: string }
export type DupStance = 'ALLOW' | 'LIMIT';
export interface DupEvidence { stance: DupStance; kind: ClauseKind; quote: string }

const AI_TERM = /생성형|인공지능|ChatGPT|챗\s*GPT|\bAI\b|AI(?=[\s가-힣-])/i;
const NEGATION = /\b(?:no|not|never|without|prohibit\w*|ban\w*|disqualif\w*)\b|불가|금지|않|없|제외/i;
const POSITIVE = /허용|활용\s*가능|사용\s*가능|이용\s*가능|사용할\s*수\s*있|활용할\s*수\s*있|allowed|permitted|encouraged/i;
const FORBID = /불가|금지|않|제외|not\s+allowed|prohibited|banned|disqualif|no\s+[^.]{0,30}AI/i;
const INTERNAL_NOTE = /저작\s*모드|컷\(|판독|메모/;

export function aiEvidence(l: PublicListing): AiEvidence | null {
  if (l.aiUse === 'UNSTATED') return null;
  for (const c of l.clauses) {
    if (c.kind !== 'AI_USE' || INTERNAL_NOTE.test(c.quote) || !AI_TERM.test(c.quote)) continue;
    if (l.aiUse === 'ALLOWED' && POSITIVE.test(c.quote) && !NEGATION.test(c.quote)) return { verdict: 'ALLOWED', quote: c.quote };
    if (l.aiUse === 'FORBIDDEN' && FORBID.test(c.quote)) return { verdict: 'FORBIDDEN', quote: c.quote };
  }
  return null;
}

const DUP_ALLOW = /중복\s*(?:지원|신청|수혜|참여|응모)[^.,;]{0,6}가능/;
const DUP_LIMIT = /불가|제한|제외|취소|환수|박탈|경력\s*없음|금지/;

function dupStance(c: Clause): DupStance | null {
  if (c.kind !== 'DUPLICATE_AWARD' && c.kind !== 'DUPLICATE_BENEFIT') return null;
  if (DUP_LIMIT.test(c.quote)) return 'LIMIT';
  if (DUP_ALLOW.test(c.quote)) return 'ALLOW';
  return null;
}

export function duplicateEvidence(l: PublicListing): DupEvidence | null {
  for (const c of l.clauses) {
    const stance = dupStance(c);
    if (stance) return { stance, kind: c.kind, quote: c.quote };
  }
  return null;
}

export const PREVIEW_QUOTE_MAX = 70;
const clip = (q: string) => (q.length > PREVIEW_QUOTE_MAX ? `${q.slice(0, PREVIEW_QUOTE_MAX).trimEnd()}…` : q);
export const PREVIEW_HEAD = '이 공고의 AI 사용·중복수상 조항';

/** 근거 0이면 null — 허위로 채우지 않는다 */
export function clausePreview(l: PublicListing): string | null {
  const ai = aiEvidence(l);
  const dup = duplicateEvidence(l);
  if (!ai && !dup) return null;
  const parts: string[] = [];
  if (ai) parts.push(`AI 사용 ${ai.verdict === 'ALLOWED' ? '허용' : '금지'} 「${clip(ai.quote)}」`);
  if (dup) parts.push(`${CLAUSE_LABEL[dup.kind]} ${dup.stance === 'ALLOW' ? '가능' : '제한'} 「${clip(dup.quote)}」`);
  return `${PREVIEW_HEAD} — ${parts.join(' · ')}`;
}

export interface CollectionItem { listing: PublicListing; quote: string; label: string }
const byDeadline = (a: CollectionItem, b: CollectionItem) => (a.listing.deadline ?? '9999').localeCompare(b.listing.deadline ?? '9999');

/** §128 — 공고 내용에서 AI를 써도 된다고 적은 공고는 목록·상세·모음이 같은 판정을 읽게 여기 한 곳에서 붙인다. 이미 허용·금지로 읽힌 공고는 그대로 */
export function withBodyAi<T extends Pick<PublicListing, 'aiUse' | 'clauses' | 'url'>>(l: T, lines: readonly string[]): T {
  if (l.aiUse !== 'UNSTATED') return l;
  const quote = aiAllowQuote(lines);
  return quote ? { ...l, aiUse: 'ALLOWED', clauses: [...l.clauses.filter((c) => c.kind !== 'AI_USE'), { kind: 'AI_USE', quote, source: l.url }] } : l;
}

/** §128 — 모음이 읽는 원문: 금지 문장(kit.aiBanQuote)과 공고 내용 줄 */
export interface ClauseSources { ban: (slug: string) => string | null | undefined; body: (url: string) => readonly string[] }
const NO_SOURCES: ClauseSources = { ban: () => null, body: () => [] };

/** 원문을 옮기며 남은 글머리 기호(`&bull;`, 이모지 꼬리)는 말이 아니라 뗀다 */
const noBullet = (q: string) => q.replace(/^(?:&bull;|&middot;|&#8226;|[•·\uFE0F\s])+/i, '');

export function clauseCollections(ls: PublicListing[], from: ClauseSources = NO_SOURCES) {
  const ai = { allowed: [] as CollectionItem[], forbidden: [] as CollectionItem[] };
  const duplicate = { allow: [] as CollectionItem[], limit: [] as CollectionItem[] };
  for (const l of ls) {
    const lines = from.body(l.url), ban = from.ban(l.slug);
    // 다듬기만 되는 공고는 목록에 「AI는 다듬기만 돼요」로 나오므로 「금지」 모음에 넣지 않는다
    const said = l.aiUse === 'FORBIDDEN' ? ban || aiBanSentence(lines) : l.aiUse === 'ALLOWED' ? aiAllowQuote(lines) : null;
    const a = l.aiUse === 'FORBIDDEN' && ban && aiPolishOnly(ban) ? null
      : said ? { verdict: l.aiUse as AiEvidence['verdict'], quote: said } : aiEvidence(l);
    if (a) (a.verdict === 'ALLOWED' ? ai.allowed : ai.forbidden).push({ listing: l, quote: noBullet(a.quote), label: CLAUSE_LABEL.AI_USE });
    const d = duplicateEvidence(l) ?? duplicateQuote(lines);
    if (d) (d.stance === 'ALLOW' ? duplicate.allow : duplicate.limit).push({ listing: l, quote: noBullet(d.quote), label: CLAUSE_LABEL[d.kind] });
  }
  for (const g of [ai.allowed, ai.forbidden, duplicate.allow, duplicate.limit]) g.sort(byDeadline);
  return { ai, duplicate };
}

export const COLLECTION_PATHS = ['/clauses/ai/', '/clauses/duplicate/'] as const;
