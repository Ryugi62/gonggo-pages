// SPEC §111 — 상세의 글(공고 내용, 자격, 심사 기준, 낼 것, 규정)을 한 곳에서 셈한다. 상세 쪽과 앱이 받는 공고 내용 파일이 같은 값을 쓴다. 순수.
import type { PublicListing } from '../domain/listing.ts';
import { CLAUSE_LABEL, dedupeClauses } from '../domain/clause.ts';
import { eligibilityText, eligQuoteShown, quoteLines, tidyQuote } from '../domain/displayText.ts';
import { aiUseSentence, CLAUSE_QUESTION } from '../domain/searchLanding.ts';
import { detailBodyBlocks, englishIntro, foldLines, isEnglishBody, splitBody, whoLineOf, type DetailBodyInput } from './detailBody.ts';
import { takeWho } from './detailSections.ts';
import { plainQuote } from './listClean.ts';

export interface NoticeInput { l: PublicListing; closed: boolean; /** 원문에서 옮긴 줄 */ lines: readonly string[]; /** 확인된 대상 꼬리표 */ audience: readonly string[]; kit?: DetailBodyInput['kit']; prep?: DetailBodyInput['prep'] }
export function noticeParts({ l, closed, lines, audience, kit, prep }: NoticeInput) {
  const eligRaw = eligibilityText(l); // 인용이 없으면 찾은 ELIGIBILITY 조항 문장(SPEC §36 AC-151)
  const cut = closed ? { lead: [], rest: [], who: null } : splitBody(lines, eligRaw); // §66 원문에서 옮긴 공고 내용 — 서른 줄까지 보이고 넘으면 접는다
  const all = [...cut.lead, ...cut.rest], bodyWho = closed ? undefined : whoLineOf(all);
  // 12/28 웹 상세 — 자격 칸이 비었는데 본문에 자격 묶음이 있으면 그 묶음을 「나도 낼 수 있나요」 바로 아래로 옮긴다(같은 글은 한 번만)
  const moved = !closed && !eligRaw && !cut.who ? takeWho(all, bodyWho) : { who: [], left: [] };
  const body = moved.who.length ? { ...foldLines(moved.left), who: moved.who } : cut;
  const eligAll = body.who?.join('\n') ?? eligQuoteShown({ ...l, tags: audience }); // §42 AC-184 칩과 같은 낱말뿐이면 인용 숨김 · 23회차 r1 짧은 인용이 칩(자격 값)과 같은 말뿐이면 「누구나」 되풀이라 숨김 — 칩에 없는 말이 남으면 싣는다(displayText.eligQuoteShown 한 곳)
  return {
    eligRaw, body, eligAll, bodyWho,
    /** 자격 묶음을 옮기기 전의 공고 내용 전부 */
    full: all,
    /** 자격 글 줄마다 — 상세는 자격 줄에 이미 보인 첫 줄을 빼고 싣는다 */
    whoAll: eligAll ? (body.who ?? quoteLines(tidyQuote(plainQuote(eligAll)))) : [],
    // 자격 인용과 같은 문장(말줄임만 다른 경우 포함)은 조항 판독에서 한 번 더 싣지 않는다
    clauses: dedupeClauses(l.clauses, eligRaw),
    bodyEn: isEnglishBody([...body.lead, ...body.rest]),
    bodyBlocks: closed ? [] : detailBodyBlocks({ quote: [eligRaw, ...all].filter(Boolean).join('\n') || null, kit, prep }), // §64 고유 본문 블록(공통 행 위)
  };
}

/** 앱이 상세를 열 때 받는 공고 내용. 제목 줄은 「## 」로 시작한다. 없는 칸은 키가 없다 */
export interface NoticeDoc { intro?: string; lead?: string[]; rest?: string[]; who?: string[]; summary?: string[]; criteria?: string[]; prep?: string[]; facts?: string[]; clauses?: string[][] }
const flat = (s: string): string => s.replace(/\u2060/g, '').replace(/\s+/g, ' ').trim();
export function noticeDoc(input: NoticeInput, pf?: { audience: string; work: string; check: string }): NoticeDoc {
  const { l, lines } = input, p = noticeParts(input), out: NoticeDoc = {};
  const put = (k: Exclude<keyof NoticeDoc, 'intro' | 'clauses'>, v: readonly string[]) => { const x = v.map(flat).filter(Boolean); if (x.length) out[k] = x; };
  if (p.bodyEn) out.intro = flat(englishIntro({ organizer: l.organizer, category: l.category, abroad: l.constraints.abroad, lines, whoBelow: !!p.whoAll.length || !!p.bodyWho }));
  put('lead', p.body.lead); put('rest', p.body.rest); put('who', p.whoAll);
  for (const b of p.bodyBlocks) put(b.kind, b.lines);
  if (pf) put('facts', [pf.audience, pf.work, pf.check]);
  const cl = [
    ...(l.aiUse !== 'UNSTATED' ? [[CLAUSE_LABEL.AI_USE, CLAUSE_QUESTION.AI_USE, aiUseSentence(l.aiUse)]] : []),
    ...p.clauses.map((c) => [CLAUSE_LABEL[c.kind], ...(c.kind !== 'ELIGIBILITY' && c.kind !== 'AI_USE' ? [CLAUSE_QUESTION[c.kind]] : []), c.quote]),
  ].map((c) => c.map(flat));
  if (cl.length) out.clauses = cl;
  return out;
}
