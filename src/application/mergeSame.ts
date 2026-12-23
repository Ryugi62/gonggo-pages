// SPEC §69 — 이름·주최·마감이 모두 같은 공고는 한 쪽만 남긴다. 옛 주소는 data/moved.json이 기억한다. 순수(I/O 없음).
import type { PublicListing } from '../domain/listing.ts';

/** 사라진 주소 → 남은 쪽. url = 사라진 쪽의 원문 주소(자료를 다시 만들 때 그 원문도 읽는다) */
export type Moved = Record<string, { to: string; url: string }>;

const plain = (s: string) => s.normalize('NFC').replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
/** 같은 공고 열쇠 — 주최나 마감이 비면 null(합치지 않는다) */
export function noticeKey(l: Pick<PublicListing, 'name' | 'organizer' | 'deadline'>): string | null {
  const name = plain(l.name), org = plain(l.organizer ?? '');
  return name && org && l.deadline ? `${name}|${org}|${l.deadline}` : null;
}

const realTime = (t: string | null) => (t && t !== '00:00' ? t : null);
/** 23:59는 모음 사이트가 채운 값일 수 있어 다른 쪽에서 옮겨 오지 않는다 */
const lentTime = (t: string | null) => (t === '23:59' ? null : realTime(t));
/** 남는 쪽에 없는 칸만 사라지는 쪽에서 채운다. AI 금지는 한 곳에만 적혀 있어도 금지로 안다 */
function fill(w: PublicListing, x: PublicListing, says: (l: PublicListing, quote: string) => boolean): PublicListing {
  const out = { ...w, prize: w.prize ?? x.prize, deadlineTime: realTime(w.deadlineTime) ?? lentTime(x.deadlineTime) ?? w.deadlineTime };
  // 자격 문장이 남는 쪽의 글에 이미 있으면 문장은 두고 판정과 찾기 표시만 옮긴다
  if (!w.eligibilityQuote && x.eligibilityQuote) Object.assign(out, { constraints: x.constraints, tags: x.tags }, says(w, x.eligibilityQuote) ? {} : { eligibilityQuote: x.eligibilityQuote });
  const ai = x.aiUse !== w.aiUse && (w.aiUse === 'UNSTATED' || x.aiUse === 'FORBIDDEN');
  if (ai) out.aiUse = x.aiUse;
  const own = w.clauses.filter((c) => !(ai && c.kind === 'AI_USE'));
  const more = x.clauses.filter((c) => !own.some((o) => o.kind === c.kind));
  if (ai || more.length) out.clauses = [...own, ...more];
  return out;
}

export interface MergeSameOptions {
  moved: Moved;
  /** 큰 쪽이 남는다(옮겨 둔 공고 내용의 길이 등) */
  weight: (l: PublicListing) => number;
  /** 남는 쪽의 공고 내용에 이미 있는 자격 문장인가 — 있으면 옮기지 않는다(한 화면에 두 번 나오지 않게) */
  says?: (l: PublicListing, quote: string) => boolean;
  /** 글 안에서 주소로 부르는 공고 — 꼭 남긴다 */
  keep?: readonly string[];
  /** 이미 나간 주소. 여기 없는 새 사본은 주소를 기억하지 않고 버린다 */
  published?: ReadonlySet<string>;
  /** false = 이미 나간 쪽은 없애지 않는다(매일 회차는 서버의 옛 주소 표를 못 바꾼다) */
  retire?: boolean;
}

export function mergeSame(listings: PublicListing[], o: MergeSameOptions): { listings: PublicListing[]; moved: Moved } {
  const all = new Set(listings.map((l) => l.slug)), retire = o.retire !== false;
  const moved: Moved = Object.fromEntries(Object.entries(o.moved).filter(([, m]) => all.has(m.to)).map(([k, m]) => [k, { ...m }]));
  const targets = new Set(Object.values(moved).map((m) => m.to));
  const isOut = (s: string) => !o.published || o.published.has(s);
  const rank = (l: PublicListing) => [o.keep?.includes(l.slug) ? 1 : 0, targets.has(l.slug) ? 1 : 0, l.slug in moved ? 0 : 1, isOut(l.slug) ? 1 : 0, o.weight(l)];
  const first = (a: PublicListing, b: PublicListing) => {
    const x = rank(a), y = rank(b), i = x.findIndex((v, n) => v !== y[n]);
    return i < 0 ? a.slug.localeCompare(b.slug) : y[i]! - x[i]!;
  };

  const groups = new Map<string, PublicListing[]>();
  for (const l of listings) { const k = noticeKey(l); if (k) groups.set(k, [...(groups.get(k) ?? []), l]); }
  const next = new Map<string, PublicListing>(), gone = new Set(Object.keys(moved));
  for (const g of groups.values()) {
    if (g.length < 2) continue;
    const [w, ...rest] = g.sort(first) as [PublicListing, ...PublicListing[]];
    const lose = retire ? rest : rest.filter((l) => !isOut(l.slug));
    if (retire) next.set(w.slug, lose.reduce((a, l) => fill(a, l, o.says ?? (() => false)), w));
    for (const l of lose) {
      gone.add(l.slug);
      if (retire && isOut(l.slug)) moved[l.slug] = { to: w.slug, url: l.url };
    }
  }
  for (const m of Object.values(moved)) while (moved[m.to]) m.to = moved[m.to]!.to;
  return {
    listings: listings.filter((l) => !gone.has(l.slug)).map((l) => next.get(l.slug) ?? l),
    moved: Object.fromEntries(Object.entries(moved).sort(([a], [b]) => (a < b ? -1 : 1))),
  };
}

const HEAD = '## ';
const MONEY = /\d[\d,.]*\s*[억천백십만]*\s*(?:원|포인트|달러|USD|유로)|[$₩]\s?\d/i;
const AI_RULE = (l: string) => /(?<![A-Za-z])AI(?![A-Za-z])|인공지능|챗\s?GPT/i.test(l) && /활용|사용|도구|생성/.test(l) && /금지|불가|허용|가능|표기|명시|제외|실격/.test(l);
/** 나이·학년으로 사람을 가리는 줄 */
const AGE = (l: string) => /만?\s*\d{1,2}\s*세\s*(?:이상|이하|미만|부터|~)|\d\s*학년|학년\s*무관/.test(l);
/** 자격을 말하는 제목 아래의 줄만 — 혜택 글의 「2학년은 계속 지원」은 조건이 아니다 */
const who = (lines: readonly string[]) => { let on = false; return lines.filter((l) => (l.startsWith(HEAD) ? (on = /자격|대상/.test(l)) : on)); };
/** 사라지는 쪽의 글에만 있는 돈(상금·참가비), AI 규정, 나이·학년 조건 — 남는 쪽 글에 그 이야기가 하나도 없을 때만, 원문 줄 그대로 제목과 함께 돌려준다 */
export function borrowLines(kept: readonly string[], others: readonly (readonly string[])[], prize: string | null = null, quote = ''): string[] {
  const flat = (s: string) => s.replace(/\s+/g, ''), out: string[] = [];
  for (const [has, topic] of [[(l: string) => MONEY.test(l), /시상|상금|혜택|특전|상품|참가비|비용/], [AI_RULE, /AI|인공지능/i], [AGE, /^$/]] as const) {
    if ((has === AGE ? who(kept) : kept).some(has) || has(quote) || (topic.source.startsWith('시상') && prize)) continue;
    const picks = others.map((all0) => {
      const lines = has === AGE ? who(all0) : all0;
      const parts: string[][] = [];
      for (const l of lines) if (l.startsWith(HEAD) || !parts.length) parts.push([l]); else parts.at(-1)!.push(l);
      return parts.flatMap((p) => {
        if (!p.some(has)) return [];
        const head = p[0]!.startsWith(HEAD) ? p[0]! : null, body = head ? p.slice(1) : p;
        const all = flat([...kept, ...out].join('\n'));
        const label = (i: number) => has !== AI_RULE && /(?:비|료|상금|금액)$/.test(body[i]!) && !!body[i + 1] && has(body[i + 1]!); // 「전형료」 다음 줄이 금액
        const fresh = body.filter((l, i) => ((head && topic.test(head)) || has(l) || label(i)) && !all.includes(flat(l)));
        return fresh.length ? [head ?? `${HEAD}안내`, ...fresh] : [];
      });
    });
    out.push(...picks.reduce((a, b) => (b.join('').length > a.join('').length ? b : a), []));
  }
  return out;
}

/** 원문을 다시 읽을 때 — 사라진 쪽의 원문도 남은 공고의 것으로 함께 읽는다(결과는 foldMoved로 합친다) */
export function withMoved<T extends { slug: string; url: string }>(listings: readonly T[], moved: Moved): T[] {
  const by = new Map(listings.map((l) => [l.slug, l]));
  return [...listings, ...Object.entries(moved).flatMap(([slug, m]) => (by.has(m.to) ? [{ ...by.get(m.to)!, slug, url: m.url }] : []))];
}

type Cells = Record<string, unknown>;
const sure = (c: Cells) => (c.criteriaVerified as { agree?: boolean } | undefined)?.agree === true;
/** 공고 주소로 묶인 자료(심사 기준·준비물)를 남은 쪽으로 옮긴다 — 없는 칸만. 확인된 평가 기준은 그 인용과 짝으로 */
export function foldMoved<T extends object>(data: Record<string, T>, moved: Moved): Record<string, T> {
  const out: Record<string, T> = { ...data };
  for (const [old, m] of Object.entries(moved)) {
    const x = out[old] as Cells | undefined;
    if (!x) continue;
    delete out[old];
    const w = out[m.to] as Cells | undefined;
    if (!w) { out[m.to] = x as T; continue; }
    const cells = { ...w };
    if (sure(x) && !sure(w)) Object.assign(cells, { criteriaQuote: x.criteriaQuote, criteriaVerified: x.criteriaVerified });
    for (const [k, v] of Object.entries(x)) if (k !== 'criteriaVerified') cells[k] ??= v;
    out[m.to] = cells as T;
  }
  return out;
}
