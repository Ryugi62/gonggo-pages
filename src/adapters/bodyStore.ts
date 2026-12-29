import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { joinSpread } from '../domain/spreadLabel.ts';
import { putBorrowed } from '../application/mergeSame.ts';

/** data/body.jsonl — 원문에서 옮긴 공고 내용(SPEC §66). 줄이 없는 행(lines: [])은 「원문을 봤지만 옮길 글이 없음」 */
/** narrow: 자격 칸 밖에서 사람을 가리는 원문 줄(§67) · who: 원문이 말하는 자격(판정용) · limit: 영어 원문이 낼 수 있는 사람을 좁히는 정도 */
/** hand: 사람이 원문을 보고 옮긴 글 — 규칙이 바뀌어 다시 읽어도(REDO) 덮지 않는다 */
export interface BodyRow { url: string; lines: string[]; at: string; hand?: true; who?: string[]; limit?: 'only' | 'student'; narrow?: string }
export const BODY_PATH = 'data/body.jsonl';

export function readBodies(path = BODY_PATH): Map<string, BodyRow> {
  const m = new Map<string, BodyRow>();
  if (!existsSync(path)) return m;
  for (const l of readFileSync(path, 'utf8').split('\n')) if (l.trim()) { const r = JSON.parse(l) as BodyRow; m.set(r.url, r); }
  return m;
}
/** data/body-late.jsonl — 접수 뒤에 꼭 내야 하는 날을 옮기는 규칙이 놓친 공고. 사람이 원문을 열어 그 줄을 그대로 옮긴 것(SPEC §67) */
export const LATE_PATH = 'data/body-late.jsonl';
export const LATE_HEAD = '## 접수 뒤 일정';
export interface LateRow { url: string; lines: string[]; /** 내용을 못 옮긴 공고 — 원문의 소개 줄 */ intro?: string[]; checkedAt: string }
export function readLate(path = LATE_PATH): LateRow[] {
  return existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as LateRow) : [];
}
/** data/body-borrow.jsonl — 같은 공고를 합칠 때 사라진 쪽의 글에만 있던 줄(SPEC §69) */
export const BORROW_PATH = 'data/body-borrow.jsonl';
export interface BorrowRow { url: string; lines: string[]; from: string[] }
export const readBorrow = (path = BORROW_PATH): BorrowRow[] => (existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as BorrowRow) : []);
/** 화면이 쓰는 공고 내용 = 자동으로 옮긴 글 + 합친 쪽에서 가져온 줄 + 사람이 옮긴 접수 뒤 날짜. off: 새 칸을 끈 주소 */
export function shownBodies(bodies = readBodies(), late = readLate(), off: readonly string[] = readOff(), borrow = readBorrow()): Map<string, BodyRow> {
  const m = new Map(bodies);
  for (const r of borrow) { const b = m.get(r.url); if (b?.lines.length) m.set(r.url, { ...b, lines: putBorrowed(b.lines, r.lines) }); }
  for (const r of late) {
    const b = m.get(r.url) ?? { url: r.url, lines: [], at: r.checkedAt };
    const base = b.lines.length ? b.lines : r.intro ?? [];
    const add = r.lines.filter((l) => !base.includes(l));
    if (base.length && add.length) m.set(r.url, { ...b, lines: [...base, LATE_HEAD, ...add] });
  }
  for (const u of off) { const b = m.get(u); if (b) m.set(u, { ...b, lines: [] }); }
  return m;
}
/** data/body-off.json — 확실하지 않아 새 칸을 끈 공고(주소와 까닭) */
export const OFF_PATH = 'data/body-off.json';
export const readOff = (path = OFF_PATH): string[] => (existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as { url: string }[]).map((x) => x.url) : []);
export function writeBodies(rows: Iterable<BodyRow>, path = BODY_PATH): void {
  writeFileSync(path, [...rows].sort((a, b) => (a.url < b.url ? -1 : 1)).map((r) => JSON.stringify({ ...r, lines: r.lines.map(joinSpread), ...(r.who ? { who: r.who.map(joinSpread) } : {}) }))   /* §113 벌어진 이름표 */.join('\n') + '\n');
}
/** data/clause-quote.jsonl — 사람이 줄여 옮긴 문장의 원래 문장(§128). 모음은 원문 그대로라고 말하므로 원래 문장으로 바꿔 읽고, 못 찾은 것(quote: null)은 뺀다. 상세의 공고 내용은 그대로다 */
export interface ClauseQuote { url: string; said: string; quote: string | null; src: string; at: string }
export const CLAUSE_QUOTE_PATH = 'data/clause-quote.jsonl';
export const readClauseQuotes = (path = CLAUSE_QUOTE_PATH): ClauseQuote[] => (existsSync(path) ? readFileSync(path, 'utf8').split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l) as ClauseQuote) : []);
export function clauseLines(bodies = shownBodies(), rows = readClauseQuotes()): (url: string) => readonly string[] {
  const m = new Map<string, ClauseQuote[]>();
  for (const r of rows) m.set(r.url, [...(m.get(r.url) ?? []), r]);
  return (url) => {
    const lines = bodies.get(url)?.lines ?? [], fix = m.get(url);
    return fix ? lines.flatMap((l) => { const f = fix.find((x) => l.includes(x.said)); return !f ? [l] : f.quote ? [f.quote] : []; }) : lines;
  };
}
/** 원문에서 못 찾은 조항 인용도 모음이 읽지 않게 뺀다 */
export const withoutUnfound = <T extends { url: string; clauses: { quote: string }[] }>(rows = readClauseQuotes()) => {
  const off = new Set(rows.filter((r) => r.quote === null).map((r) => `${r.url}|${r.said}`));
  return (l: T): T => (l.clauses.some((c) => off.has(`${l.url}|${c.quote}`)) ? { ...l, clauses: l.clauses.filter((c) => !off.has(`${l.url}|${c.quote}`)) } : l);
};
