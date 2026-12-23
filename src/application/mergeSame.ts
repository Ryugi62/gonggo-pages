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
const MONEY = /\d[\d,.]*\s*(?:[억천백십만]+\s*(?:원|포인트|달러)?(?=[^가-힣]|상당|$)|\d\s*(?:원|포인트|달러)(?=[^가-힣]|상당|$)|USD|유로)|[$₩]\s?\d/i;
const AI_RULE = (l: string) => /(?<![A-Za-z])AI(?![A-Za-z])|인공지능|챗\s?GPT/i.test(l) && /활용|사용|도구|생성/.test(l) && /금지|불가|허용|가능|표기|명시|제외|실격/.test(l);
const PRIZE_HEAD = /시상|상금|혜택|특전|상품|부상/, WHO_HEAD = /자격|대상/, FEE = /참가비|전형료|응시료|등록비|참가 ?비용/;
/** 낼 수 있는지를 가르는 줄 — 제목이 달라도 옮긴다 */
const LIMIT = /만\s*\d{1,2}\s*세|(?:참가|신청|지원|응모|출품)\s*(?:불가|제한)|대상에서\s*제외/;
/** 나이·학년으로 가리는 줄. 자격 제목 아래만 본다 — 혜택 글의 「2학년은 계속 지원」은 조건이 아니다 */
const AGE = (l: string) => /만?\s*\d{1,2}\s*세\s*(?:이상|이하|미만|부터|~)|\d\s*학년|학년\s*무관/.test(l);
const who = (lines: readonly string[]) => { let on = false; return lines.filter((l) => (l.startsWith(HEAD) ? (on = WHO_HEAD.test(l)) : on)); };
/** 옮겨도 알려 주는 것이 없는 줄 */
const CHAT = /확인해 주세요|확인하실 수|관심과 참여|별도 안내|개별 안내|^접수 시작|상세 안내/;
const AWARD = /^(?:대상|최우수|우수|장려|금상|은상|동상|입선|특별|\d등)/;

/**
 * 사라지는 쪽의 글에만 있는 상금·참가비, AI 규정, 자격 줄 — 원문 그대로 제목과 함께 돌려준다.
 * 상금·참가비·AI 이야기가 남는 글에 아예 없으면 그 대목을 통째로, 있으면 글자 두 개씩 견줘 겹침이 적은 줄만 옮긴다(낱말만 보면 「고등부 자격이 있으니 중등부도 있다」로 믿는다).
 */
export function borrowLines(kept: readonly string[], others: readonly (readonly string[])[], prize: string | null = null, quote = ''): string[] {
  const text = [...kept, prize ?? '', quote];
  const pairs = (s: string) => { const t = plain(s.normalize('NFKC')); return Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2)); };
  const seen = new Set(text.flatMap(pairs)), nums = new Set(text.flatMap((l) => l.match(/\d[\d,.]*/g) ?? []));
  const same = (l: string) => { const p = pairs(l); return p.length ? p.filter((x) => seen.has(x)).length / p.length : 1; };
  const said = (l: string) => l.length > 10 && same(l) >= 0.8 && !AWARD.test(l) && (l.match(/\d[\d,.]*/g) ?? []).every((n) => nums.has(n));
  const none = {
    prize: !prize && !kept.some((l) => MONEY.test(l) || (l.startsWith(HEAD) && PRIZE_HEAD.test(l))),
    fee: !kept.some((l) => FEE.test(l)), ai: !AI_RULE(quote) && !kept.some(AI_RULE), age: !AGE(quote) && !who(kept).some(AGE),
  };
  const out: string[] = [];
  // 글이 긴 쪽부터 — 앞에서 옮긴 줄은 뒤에서 다시 옮기지 않는다
  for (const lines of [...others].sort((a, b) => b.join('').length - a.join('').length)) {
    let head = '', rich = false; // rich: 이 상금 대목의 새 줄이 셋 이상 — 앞뒤가 이어지게 조금 더 옮긴다
    const got = { prize: false, fee: false, ai: false, age: false };
    lines.forEach((l, i) => {
      if (l.startsWith(HEAD)) {
        head = l;
        const end = lines.findIndex((x, n) => n > i && x.startsWith(HEAD));
        rich = lines.slice(i + 1, end < 0 ? undefined : end).filter((x) => same(x) < 0.35).length >= 3;
        return;
      }
      if (CHAT.test(l) || pairs(l).length < 2) return;
      const prev = lines[i - 1] ?? '';
      const isPrize = PRIZE_HEAD.test(head.replace(/시상식/g, '')) || (!head && none.prize && MONEY.test(l)), isFee = FEE.test(l) || (FEE.test(prev) && prev.length <= 10) || (FEE.test(lines[i - 2] ?? '') && lines[i - 2]!.length <= 10 && MONEY.test(l)) || /환불/.test(l);
      const isAi = AI_RULE(l) || /(?<![A-Za-z])AI (?:활용|사용)/.test(head), isWho = WHO_HEAD.test(head) || LIMIT.test(l);
      const take = (isPrize && none.prize && !said(l) && (got.prize = true)) || (isFee && none.fee && (got.fee = true)) || (isAi && none.ai && !said(l) && (got.ai = true))
        || (isWho && WHO_HEAD.test(head) && none.age && AGE(l) && (got.age = true)) || (isWho && same(l) <= 0.61) || (isPrize && same(l) < (rich ? 0.5 : 0.35));
      if (!take) return;
      const h = head || `${HEAD}안내`;
      if (out.findLast((x) => x.startsWith(HEAD)) !== h) out.push(h);
      out.push(l);
      for (const p of pairs(l)) seen.add(p);
      for (const n of l.match(/\d[\d,.]*/g) ?? []) nums.add(n);
    });
    for (const k of ['prize', 'fee', 'ai', 'age'] as const) if (got[k]) none[k] = false;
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
