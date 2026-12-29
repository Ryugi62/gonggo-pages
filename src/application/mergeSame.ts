// SPEC §69 — 이름·주최·마감이 모두 같은 공고는 한 쪽만 남긴다. 옛 주소는 data/moved.json이 기억한다. 순수(I/O 없음).
import { QUOTE_CELLS } from '@gonggokok/core';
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
  // 남는 쪽이 못 읽은 나이·지역·학생만 조건은 사라지는 쪽에서 채운다(같은 자격 문장인데 한 사이트만 「만 18세 이상」을 읽은 것. 12/24 에임무비)
  else if (w.constraints && x.constraints) {
    const c = w.constraints, d = x.constraints;
    out.constraints = { ...c, minAge: c.minAge ?? d.minAge, maxAge: c.maxAge ?? d.maxAge, region: c.region ?? d.region, regions: c.region ?? d.region ? undefined : c.regions ?? d.regions ?? undefined, studentOnly: c.studentOnly || d.studentOnly };
  }
  const ai = x.aiUse !== w.aiUse && (w.aiUse === 'UNSTATED' || x.aiUse === 'FORBIDDEN');
  if (ai) out.aiUse = x.aiUse;
  const own = w.clauses.filter((c) => !(ai && c.kind === 'AI_USE'));
  const more = x.clauses.filter((c) => !own.some((o) => o.kind === c.kind));
  if (ai || more.length) out.clauses = [...own, ...more];
  return out;
}

const REGION = /^\s*\[(?:서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)/;
/** 모음 사이트가 붙이는 것을 뗀 이름 — 머리표(지역 말고), 그림 글자, (~12/31)·(내용수정)·(총상금 …) 꼬리, 씽굿의 「분야 : …」, 끝의 모집·공고·안내·개최 */
export function looseName(name: string): string {
  let n = name.normalize('NFKC').toLowerCase().replace(/\p{Extended_Pictographic}/gu, '').replace(/\s*분야\s*:.*$/, '');
  if (!REGION.test(n)) n = n.replace(/^\s*\[[^\]]*\]\s*/, '');
  n = n.replace(/\((?:~|내용\s*수정|기간\s*연장|수정|마감\s*임박|대상|총\s*상금|상금)[^)]*\)/g, '');
  return n.replace(/[^0-9a-z가-힣]/g, '').replace(/(?:모집|공고|안내|개최)+$/, '');
}
const orgPlain = (o: string | null | undefined) => (o ?? '').normalize('NFKC').toLowerCase()
  .replace(/\([^)]*\)|주식회사|㈜|사단법인|재단법인|사회복지법인|협동조합|유한회사/g, '').replace(/[^0-9a-z가-힣]/g, '');
/** 주최가 맞는가 — 한쪽이 비었거나 한쪽이 다른 쪽에 들어 있으면. 둘 다 비면 모른다(「2027 신춘문예」처럼 이름만 같은 다른 신문사 공고) */
const orgFits = (a: PublicListing, b: PublicListing) => { const x = orgPlain(a.organizer), y = orgPlain(b.organizer); return !!(x || y) && (!x || !y || x.includes(y) || y.includes(x)); };
/** 기업마당과 K스타트업은 같은 정부 공고를 저마다 올리고 둘 다 주최를 안 준다 — 이름이 길고 같으면 주최를 몰라도 같은 공고(12/24 모두의 창업 멘토기관) */
const GOV = [/bizinfo\.go\.kr/, /k-startup\.go\.kr/];
const govPair = (a: PublicListing, b: PublicListing) => !orgPlain(a.organizer) && !orgPlain(b.organizer) && looseName(a.name).length >= 12 && GOV.every((re) => re.test(a.url) !== re.test(b.url));
/** 같은 글의 다른 주소 꼴 — 위비티는 s=1이 붙거나 빠져도 ix가 같으면 같은 글 */
const pageKey = (url: string): string | null => { const m = /wevity\.com\/.*[?&]ix=(\d+)/.exec(url); return m ? `wevity:${m[1]}` : null; };

/** 사람이 원문을 열어 정한 짝(data/same-notice.json) — same: 합칠 묶음(keep = 남길 쪽), apart: 이름이 닮아도 다른 공고 */
export interface Decided { same: readonly { slugs: readonly string[]; keep?: string }[]; apart: readonly { slugs: readonly string[] }[] }

export interface MergeSameOptions {
  moved: Moved;
  /** 사람이 정한 짝 */
  decided?: Decided;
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
  const chosen = new Set((o.decided?.same ?? []).flatMap((g) => (g.keep ? [g.keep] : [])));
  const rank = (l: PublicListing) => [o.keep?.includes(l.slug) ? 1 : 0, chosen.has(l.slug) ? 1 : 0, targets.has(l.slug) ? 1 : 0, l.slug in moved ? 0 : 1, isOut(l.slug) ? 1 : 0, o.weight(l)];
  const first = (a: PublicListing, b: PublicListing) => {
    const x = rank(a), y = rank(b), i = x.findIndex((v, n) => v !== y[n]);
    return i < 0 ? a.slug.localeCompare(b.slug) : y[i]! - x[i]!;
  };

  // 묶기(합집합 찾기): ① 이름·주최·마감 열쇠 ② 같은 글의 다른 주소 ③ 느슨한 이름 + 같은 마감 + 맞는 주최 ④ 사람이 정한 묶음. 사람이 다르다고 정한 짝은 ②③으로 묶지 않는다
  const parent = new Map(listings.map((l) => [l.slug, l.slug]));
  const find = (s: string): string => { let r = s; while (parent.get(r) !== r) r = parent.get(r)!; parent.set(s, r); return r; };
  const join = (a: string, b: string) => { const x = find(a), y = find(b); if (x !== y) parent.set(y, x); };
  const apart = new Set((o.decided?.apart ?? []).map((p) => [...p.slugs].sort().join(' ')));
  const may = (a: PublicListing, b: PublicListing) => !apart.has([a.slug, b.slug].sort().join(' '));
  const byKey = new Map<string, PublicListing[]>();
  for (const l of listings) {
    const n = noticeKey(l), loose = looseName(l.name);
    for (const k of [n && `n:${n}`, pageKey(l.url), l.deadline && loose.length >= 8 && `l:${loose}|${l.deadline}`]) if (k) byKey.set(k, [...(byKey.get(k) ?? []), l]);
  }
  for (const [k, g] of byKey) for (let i = 1; i < g.length; i++) for (let j = 0; j < i; j++) {
    const a = g[j]!, b = g[i]!;
    if (k.startsWith('n:') || (may(a, b) && (k.startsWith('wevity:') || orgFits(a, b) || govPair(a, b)))) join(a.slug, b.slug);
  }
  for (const d of o.decided?.same ?? []) { const here = d.slugs.filter((s) => all.has(s)); for (const s of here.slice(1)) join(here[0]!, s); }
  const groups = new Map<string, PublicListing[]>();
  for (const l of listings) { const k = find(l.slug); groups.set(k, [...(groups.get(k) ?? []), l]); }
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
/** 나이·학년으로 가리는 줄. 자격 제목 아래만 본다 — 혜택 글의 「2학년은 계속 지원」은 조건이 아니다 */
const AGE = (l: string) => /만?\s*\d{1,2}\s*세\s*(?:이상|이하|미만|부터|~)|\d\s*학년|학년\s*무관/.test(l);
const who = (lines: readonly string[]) => { let on = false; return lines.filter((l) => (l.startsWith(HEAD) ? (on = WHO_HEAD.test(l)) : on)); };
/** 옮겨도 알려 주는 것이 없는 줄 — 인사, 다른 데를 보라는 말, 원래 화면의 단추 글자 */
const CHAT = /확인해 ?주세요|확인하실 수|확인 ?가능|참고해|참고 ?바랍니다|관심과|기다리|기다릴|바랍니다!|응원|주목|만나보세요|지원하세요|참여하세요|도전하세요|별도 안내|개별 (?:안내|연락|통보)|상세 안내|첨부파일|^접수 시작|^(?:[>▶]\s*)?(?:홈페이지|접수 ?홈페이지|바로가기|문의|이메일|링크|접수처|주최|주관|후원|공고문)\s*(?:[:：].*)?$|\p{Extended_Pictographic}|^[-*]?\s*#|https?:|\S@\S/u;
const AWARD = /^(?:대상|최우수|우수|장려|금상|은상|동상|입선|특별|\d등)/;
/** 견줄 값 — 날짜(1/3 = 2027년 1월 3일), 시각, 단위가 붙은 숫자(300매) */
export function factsOf(l: string): string[] {
  let t = l.normalize('NFKC').replace(/(\d),(?=\d{3})/g, '$1');
  const out: string[] = [], take = (re: RegExp, f: (m: RegExpMatchArray) => string) => { t = t.replace(re, (...m) => { out.push(f(m as unknown as RegExpMatchArray)); return '|'; }); };
  take(/(?:(?:20)?\d{2}\s*[년.\-/]\s*)?(\d{1,2})\s*월\s*(\d{1,2})\s*일/g, (m) => `d${+m[1]!}-${+m[2]!}`);
  take(/(?:20)?\d{2}\s*[.\-/]\s*(\d{1,2})\s*[.\-/]\s*(\d{1,2})(?!\d)\.?/g, (m) => `d${+m[1]!}-${+m[2]!}`);
  take(/(?<![\d.])(1[0-2]|0?[1-9])\s*[./]\s*(3[01]|[12]\d|0?[1-9])(?![\d%])/g, (m) => `d${+m[1]!}-${+m[2]!}`);
  take(/(\d{1,2})\s*:\s*(\d{2})(?!\d)/g, (m) => `t${+m[1]!}:${m[2]}`);
  take(/(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분)?/g, (m) => `t${+m[1]!}:${(m[2] ?? '0').padStart(2, '0')}`);
  take(/(\d+(?:\.\d+)?)\s*(만|천|억|세|학년|년생|명|인|팀|편|매|자|화|점|초|분|개|부|호|곡|쪽|장|주|회|차|원|MB|GB|cm|mm|px|%|달러|포인트|크레딧)/gi, (m) => `${+m[1]!}${m[2]!.toLowerCase()}`);
  return out;
}
/** 지키지 않으면 못 내거나 떨어지는 말 */
const MUST = /불가|금지|제한|제외|취소|필수|이상|이하|이내|이후|미만|까지|반드시|해야|안 ?[되됩]|허용|귀속|무료|무관|한함|한하|않[습아은]|동의|서류|신청서|증명/;
/** 알맹이가 없는 대목 */
const FLUFF = /인사말|개요|소개|주최|주관|후원|문의|공모전명|이벤트|기타|!|\?|？/;
const KINDS: [string, RegExp][] = [['who', WHO_HEAD], ['prize', PRIZE_HEAD], ['ai', /AI\s*(?:활용|사용)/], ['spec', /규격|제출|서류|형식|출품|양식/], ['how', /접수|신청|지원 ?방법|응모 ?방법|참여 ?방법/], ['when', /일정|일시|기간|발표|시상식/], ['judge', /심사|평가|기준/], ['note', /유의|주의/], ['topic', /주제|분야|부문|내용|활동/]];
const kindOf = (h: string) => KINDS.find(([, re]) => re.test(h))?.[0] ?? '';
/** 「고등부」「전형료」처럼 다음 줄들을 묶는 이름표 */
const isLabel = (l: string) => l.length <= 10 && !/\d|[.!?]$/.test(l);
const topicOf = (h: string) => plain(h).replace(/내역|안내|내용|사항|방법|및/g, '');

/**
 * 사라지는 쪽의 글에만 있는 줄 — 원문 그대로 제목·이름표와 함께 돌려준다. 옮길 종류를 정해 두지 않는다(정해 두면 그 밖의 마감·규격·서류가 사라진다. 12/23 검수 세 번).
 * 글자 두 개씩 견줘 겹침이 61% 이하인 조건 줄이거나, 남는 글에 없는 날짜·숫자가 든 줄을 옮긴다. 그런 대목이 남는 글에 아예 없으면 대목째, 있으면 조건이나 값이 든 줄만(줄만 떼면 뜻이 뒤집히는 「이런 영상은 안 돼요」 목록 때문). 상금·참가비·AI 규정·나이 이야기가 아예 없으면 겹쳐 보여도 옮긴다.
 */
export function borrowLines(kept: readonly string[], others: readonly (readonly string[])[], prize: string | null = null, quote = ''): string[] {
  const text = [...kept, prize ?? '', quote];
  const pairs = (s: string) => { const t = plain(s.normalize('NFKC')); return Array.from({ length: Math.max(0, t.length - 1) }, (_, i) => t.slice(i, i + 2)); };
  const seen = new Set(text.flatMap(pairs)), nums = new Set(text.flatMap(factsOf)), kinds = new Set(kept.filter((l) => l.startsWith(HEAD)).map(kindOf));
  const same = (l: string) => { const p = pairs(l); return p.length ? p.filter((x) => seen.has(x)).length / p.length : 1; };
  const fresh = (l: string) => factsOf(l).some((n) => !nums.has(n));
  const none = {
    prize: !prize && !kept.some((l) => MONEY.test(l) || (l.startsWith(HEAD) && PRIZE_HEAD.test(l))),
    fee: !kept.some((l) => FEE.test(l)), ai: !AI_RULE(quote) && !kept.some(AI_RULE), age: !AGE(quote) && !who(kept).some(AGE),
  };
  const out: { head: string; lines: string[] }[] = [];
  // 글이 긴 쪽부터 — 앞에서 옮긴 줄은 뒤에서 다시 옮기지 않는다
  for (const lines of [...others].sort((a, b) => b.join('').length - a.join('').length)) {
    let head = '', label = '', last = -1, whole = false; // whole: 남는 글에 그런 대목이 없어 통째로 옮긴다
    const got = { prize: false, fee: false, ai: false, age: false };
    for (const [i, l] of lines.entries()) {
      if (l.startsWith(HEAD)) {
        head = l; label = '';
        const end = lines.findIndex((x, n) => n > i && x.startsWith(HEAD)), part = lines.slice(i + 1, end < 0 ? undefined : end), k = kindOf(l);
        const size = (ls: string[]) => ls.join('').length;
        whole = !!k && k !== 'topic' && !FLUFF.test(l) && !kinds.has(k) && size(part.filter((x) => same(x) <= 0.61 || fresh(x))) >= size(part) * 0.4;
        continue;
      }
      if (isLabel(l)) label = l;
      if (CHAT.test(l) || pairs(l).length < 2) continue;
      const isPrize = PRIZE_HEAD.test(head.replace(/시상식/g, '')) || (!head && MONEY.test(l));
      const said = l.length > 10 && same(l) >= 0.8 && !AWARD.test(l) && !fresh(l);
      const topic = (isPrize && none.prize && !said && 'prize') || ((FEE.test(l) || FEE.test(label)) && none.fee && 'fee')
        || ((AI_RULE(l) || /(?<![A-Za-z])AI (?:활용|사용)/.test(head)) && none.ai && !said && 'ai') || (WHO_HEAD.test(head) && AGE(l) && none.age && 'age');
      if (topic) got[topic] = true;
      else if (isLabel(l) && !whole) continue;
      else if (MONEY.test(l) && last === i - 1 && !kept.includes(l)) { /* 바로 앞 상금 줄과 한 목록 — 한 부문 것만 옮기면 다른 부문은 상금이 없는 줄 안다 */ }
      else if (!(whole && !said) && !(fresh(l) && same(l) <= 0.95 && !FLUFF.test(head)) && !(MUST.test(l) && same(l) <= 0.61)) continue;
      const h = head || `${HEAD}안내`, box = out.find((x) => topicOf(x.head) === topicOf(h)) ?? out[out.push({ head: h, lines: [] }) - 1]!;
      if (label && label !== l && box.lines.findLast(isLabel) !== label) box.lines.push(label);
      box.lines.push(l);
      last = i;
      for (const p of pairs(l)) seen.add(p);
      for (const n of factsOf(l)) nums.add(n);
    }
    for (const k of ['prize', 'fee', 'ai', 'age'] as const) if (got[k]) none[k] = false;
  }
  return out.flatMap((x) => [x.head, ...x.lines]);
}

/** 옮긴 줄을 공고 내용에 넣는다 — 같은 제목이 있으면 그 대목 끝에, 없으면 맨 끝에 */
export function putBorrowed(base: readonly string[], borrowed: readonly string[]): string[] {
  const out = [...base];
  for (let i = 0; i < borrowed.length;) {
    const head = borrowed[i]!, end = borrowed.findIndex((l, n) => n > i && l.startsWith(HEAD)), lines = borrowed.slice(i + 1, end < 0 ? undefined : end).filter((l) => isLabel(l) || !base.includes(l));
    i = end < 0 ? borrowed.length : end;
    if (!lines.some((l) => !isLabel(l) || !base.includes(l))) continue;
    const at = out.findIndex((l) => l.startsWith(HEAD) && topicOf(l) === topicOf(head));
    if (at < 0) { out.push(head, ...lines); continue; }
    const next = out.findIndex((l, n) => n > at && l.startsWith(HEAD));
    out.splice(next < 0 ? out.length : next, 0, ...lines);
  }
  return out;
}

/** 원문을 다시 읽을 때 — 사라진 쪽의 원문도 남은 공고의 것으로 함께 읽는다(결과는 foldMoved로 합친다) */
export function withMoved<T extends { slug: string; url: string }>(listings: readonly T[], moved: Moved): T[] {
  const by = new Map(listings.map((l) => [l.slug, l]));
  return [...listings, ...Object.entries(moved).flatMap(([slug, m]) => (by.has(m.to) ? [{ ...by.get(m.to)!, slug, url: m.url }] : []))];
}

type Cells = Record<string, unknown>;
/** 인용 칸마다 글을 가져온 쪽의 주소 — 남은 쪽의 source와 다른 것만 */
function quoteFrom(cells: Cells, w: Cells, x: Cells): Record<string, string> | null {
  const at = (c: Cells, k: string) => (c.from as Record<string, string> | undefined)?.[k] ?? c.source as string | undefined;
  const out = QUOTE_CELLS.flatMap((k) => { const u = cells[k] ? at(cells[k] === w[k] ? w : x, k) : null; return u && u !== cells.source ? [[k, u]] : []; });
  return out.length ? Object.fromEntries(out) : null;
}
const sure = (c: Cells) => (c.criteriaVerified as { agree?: boolean } | undefined)?.agree === true;
/** 공고 주소로 묶인 자료(심사 기준·준비물)를 남은 쪽으로 옮긴다 — 없는 칸만. 확인된 평가 기준은 그 인용과 짝으로. 옮긴 인용은 읽은 쪽 주소도 함께(§124) */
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
    for (const [k, v] of Object.entries(x)) cells[k] ??= v; // 「확인 안 됨」 표시도 따라온다 — 빠지면 확인 안 된 평가항목이 공식이 된다(12/24 에몬스)
    const from = quoteFrom(cells, w, x);
    if (from) cells.from = from; else delete cells.from;
    out[m.to] = cells as T;
  }
  return out;
}
