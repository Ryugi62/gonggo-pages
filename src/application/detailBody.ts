import type { UniqueBlock } from '../domain/googleIndexBody.ts';
import { HEAD_MARK } from '../domain/bodyExtract.ts';

/** SPEC §64 — 상세 한 건의 자료(kit·prep 인용 칸)에서 고유 본문 블록을 만든다. 칸은 원문을 그대로 옮긴 값이라 문장을 만들지 않는다. */
export type DetailBodyInput = {
  quote: string | null; // 상세에 이미 보이는 자격 인용 — 같은 문장은 고유 본문이 아니라 다시 싣지 않는다
  kit?: { purposeQuote?: string | null; criteriaQuote?: string | null; judgesQuote?: string | null };
  prep?: { judging?: string | null; deliverable?: string | null };
};

const norm = (s: string) => s.normalize('NFKC').replace(/\s+/g, '').toLowerCase();

/** 문장 중간에서 잘려 시작하거나, 괄호 짝이 깨졌거나, 포털이 붙인 글이 섞인 인용 — 고쳐 쓰지 않고 싣지 않는다 */
const broken = (q: string): boolean => {
  if (/^(?:에|을|를|이|가|은|는|의|로|으로|와|과|및)\s/.test(q) || /콘테스트코리아|씽굿|해시태그|\S@\S/.test(q)) return true;
  let depth = 0;
  for (const c of q.replace(/(^|[\s,.])(?:\d{1,2}|[가-하a-z])\)/gi, '$1')) { if (c === '(') depth++; else if (c === ')' && --depth < 0) return true; }
  return false;
};

export function detailBodyBlocks(input: DetailBodyInput): UniqueBlock[] {
  const shown = input.quote ? norm(input.quote) : '';
  const pick = (...vals: (string | null | undefined)[]) => {
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const v of vals) {
      const line = v?.trim();
      if (!line || broken(line)) continue;
      const key = norm(line);
      if (!key || seen.has(key) || (shown && (shown.includes(key) || (shown.length >= 40 && key.includes(shown.slice(0, 30)))))) continue;
      seen.add(key);
      lines.push(line);
    }
    return lines;
  };
  const out: UniqueBlock[] = [];
  const add = (kind: UniqueBlock['kind'], lines: string[]) => { if (lines.length) out.push({ kind, lines }); };
  add('summary', pick(input.kit?.purposeQuote));
  add('criteria', pick(input.kit?.criteriaQuote, input.kit?.judgesQuote, input.prep?.judging));
  add('prep', pick(input.prep?.deliverable));
  return out;
}

export const isBodyHead = (l: string): boolean => l.startsWith(HEAD_MARK);
/** 「제출할 것:」 — 다음 줄이 답이라 여기서 끊지 않는다 */
export const isBodyLabel = (l: string): boolean => /[:：]$/.test(l);
export const bodyText = (l: string): string => (isBodyHead(l) ? l.slice(HEAD_MARK.length) : l);
export const isEnglishBody = (lines: readonly string[]): boolean => lines.length > 0 && !lines.some((l) => /[가-힣]/.test(l));

/** 총상금 — 뒤에 붙은 +·K·lakhs까지가 금액이다. 「₹25, 000」처럼 끊겨 확신할 수 없으면 없음 */
function prizeOf(line: string): string | null {
  const m = /(?:total )?(?:prize|cash|reward)s?\s*(?:pool|money|worth)\b[^.\d₹$]{0,20}((?:₹|INR|Rs\.?|\$|USD)\s?\d[\d,]*(?:\.\d+)?\s?\+?(?:\s?(?:lakhs?|lacs?|crores?|thousand|million|[kKLM])\b)?\+?)(.{0,6})/i.exec(line);
  if (!m) return null;
  const v = (/\bup\s*to\s*$|\bupto\s*$/i.test(line.slice(0, m.index + m[0].indexOf(m[1]))) ? '최대 ' : '') + m[1].trim().replace(/,$/, '');
  return /^\s*\d/.test(m[2]) || (/^[A-Za-z]/.test(m[2]) && !/[\s,]$/.test(m[1])) || /,\d{1,2}$/.test(v) ? null : v;
}

/** 영어 원문뿐인 공고의 한국어 안내 — 주최·분류와 확인된 자격, 원문의 총상금만 쓴다. 값이 없으면 그 문장은 없다. 모음 사이트 분류로 누가 내는지 넘겨짚지 않는다(§67) */
export function englishIntro(l: { organizer: string | null; category: string; abroad?: string | null; lines: readonly string[]; whoBelow?: boolean }): string {
  const kind = l.category === '공모전' ? '대회' : l.category; // unstop 은 퀴즈·사례 풀이까지 「공모전」으로 들어온다
  const open = l.abroad ? `${l.abroad} 낼 수 있어요.` : l.whoBelow ? '낼 수 있는 사람은 아래 「누가 낼 수 있나요?」에 있어요.' : '낼 수 있는 사람은 공고 원문에서 확인해 주세요.';
  const pool = l.lines.map(prizeOf).find(Boolean);
  return [`${l.organizer ? `${l.organizer}에서 여는 ` : ''}해외 ${kind}예요.`.replace('해커톤예요', '해커톤이에요').replace('활동예요', '활동이에요'), open, pool ? `상금은 원문에 「${pool}」로 적혀 있어요.` : '', '아래는 주최 측이 쓴 영어 원문이에요.'].filter(Boolean).join(' ');
}

/** 접힌 채 보이는 높이(폰 390 폭에서 글 줄 수) */
export const LEAD_ROWS = 6;
const ROW_CHARS = 23; // 폭 350 ÷ 글자 15
const rowsOf = (l: string): number => Math.max(1, Math.ceil([...bodyText(l)].reduce((n, c) => n + (/[ㄱ-힣一-龥]/.test(c) ? 1 : /\s/.test(c) ? 0.3 : 0.55), 0) / ROW_CHARS));
export const bodyRows = (lines: readonly string[]): number => lines.reduce((n, l) => n + rowsOf(l), 0);

const TOPIC = /주제|개요|소개|배경|목적|내용|분야|부문|미션|장르|프로그램|활동$|overview|about|theme|track|problem|description|challenge|how it works/i;
const BENEFIT = /혜택|시상|상금|특전|지원내용|지원규모|prize|award|reward|perk|benefit/i;
const LEGAL = /「[^」]*(?:법률?|조례|시행령|규정)」|제\d+조|결격|제한받지/;
const WHO = /(?:기업|업체|자|사람|단체|법인|청년|학생)(?:으?로서|이며|만\s*신청)|소재한|영위하는/;
const PAY = /지원(?:$|합|함|금|\s*(?:내용|규모|한도))|최대|\d\s*(?:만|천|억|백만)\s*원|상금/;

const WHO_HEAD = /자격|대상|eligib|who can/i;

type Part = { head: string | null; lines: string[] };
/** 이름표 없는 글 — 첫 줄 다음에 법 조항·자격이 오면 지원 내용이 시작되는 줄부터 앞으로 */
function payFirst(ls: string[]): string[] {
  if (ls.some((l) => isBodyLabel(l) || /^(?:\(?\d{1,2}[.)](?!\d)|[①-⑳])/.test(l))) return ls; // 번호·「:」로 이어진 글은 순서가 뜻이다
  const at = ls.findIndex((l, i) => i > 0 && PAY.test(l) && !LEGAL.test(l) && !WHO.test(l));
  const before = ls.slice(1, Math.max(1, at));
  if (at < 2 || !before.some((l) => LEGAL.test(l) || WHO.test(l))) return ls;
  const after = ls.slice(at);
  const max = after.findIndex((l) => /최대.*원/.test(l) && !LEGAL.test(l)); // 얼마까지인지는 접지 않는다
  return [ls[0], ...(max > 0 ? [after[max]] : []), ...after.filter((_, i) => i !== max || max === 0), ...before];
}
function partsOf(lines: readonly string[]): Part[] {
  const parts: Part[] = [{ head: null, lines: [] }];
  for (const l of lines) if (isBodyHead(l)) parts.push({ head: l, lines: [] }); else parts.at(-1)!.lines.push(l);
  return parts.filter((p) => p.lines.length);
}
const rank = (p: Part): number => (!p.head ? 0 : BENEFIT.test(p.head.replace(/\s/g, '')) ? 2 : TOPIC.test(p.head) ? 1 : 3);
/** 긴 한 문단을 문장이 끝난 자리에서 나눈다. 자리가 없으면 통째로 보인다 */
function cut(line: string, rows: number): [string, string] {
  const ends = [...line.matchAll(/(?:[다요]\.|[.!?])(?=\s)/g)].map((m) => m.index + m[0].length).filter((i) => rowsOf(line.slice(0, i)) <= rows);
  const at = ends.at(-1);
  return at ? [line.slice(0, at), line.slice(at).trim()] : [line, ''];
}

/**
 * SPEC §66 — 옮긴 공고 내용에서 자격 칸과 같은 줄을 빼고, 무슨 공고인지 → 혜택 → 나머지 순서로 놓은 뒤
 * 보이는 몫(여섯 줄 높이)과 펴서 보는 몫으로 나눈다. 글은 고치지 않는다.
 */
export function splitBody(lines: readonly string[], quote: string | null | undefined): { lead: string[]; rest: string[]; who: string[] | null } {
  const { parts, who } = dedupe(lines, quote);
  return { ...fold(parts), who };
}
/** 자격 칸과 겹치는 글 — 이름표 묶음은 통째로만 다룬다(첫 답만 빼면 다음 줄이 답으로 읽힌다). 일부만 겹치는 자격 묶음은 who로 넘겨 「누가 낼 수 있나요?」가 온전히 보인다 */
function dedupe(lines: readonly string[], quote: string | null | undefined): { parts: Part[]; who: string[] | null } {
  const shown = quote ? norm(quote) : '';
  /** 「공모대상 : (자격 칸과 같은 글)」 — 이름표만 더 붙은 같은 줄 */
  const bare = (l: string) => norm(l.replace(/^[^:：]{1,10}[:：]\s*/, ''));
  const wraps = (l: string) => WHO_LABEL_LINE.test(l) && bare(l).length >= 12 && shown.includes(bare(l)) || shown.length >= 16 && norm(l).includes(shown) && norm(l).length - shown.length <= 12;
  const has = (l: string, min: number) => !!shown && norm(l).length >= min && shown.includes(norm(l));
  let who: string[] | null = null;
  /** 자격이 아닌 묶음 가운데 자격 칸과 같은 줄 하나 — 아래 「누가 낼 수 있나요?」에 그대로 있으니 한 번만 보인다. 번호가 건너뛰면 번호를 뗀다 */
  const once = (p: Part): Part => {
    const same = (l: string, i: number) => i >= 0 && shown.length >= 16 && (wraps(l) || norm(l) === shown) && !(i === 0 && p.lines.length === 1);
    if (!p.head || WHO_HEAD.test(p.head) || !p.lines.some(same)) return p;
    if (p.lines.some((l, i) => same(l, i) && /^\S{1,8}\s*부문\s*[:：]/.test(l))) { who ??= p.lines; return { ...p, lines: [] }; } // 「학생 부문 : 재학생」 한 줄만 빼면 그 조건이 앞 부문에 붙는다 — 부문을 통째로 「누가 낼 수 있나요?」에
    const num = /^(?:\(?\d{1,2}[.)](?!\d)|[①-⑳])\s*/, cut = p.lines.filter(same).some((l) => num.test(l));
    return { ...p, lines: p.lines.filter((l, i) => !same(l, i)).map((l) => (cut ? l.replace(num, '') : l)) };
  };
  /** 영어 원문은 자격이 글 가운데 한 문장으로 든다 — 「누가 낼 수 있나요?」에 옮긴 문장은 여기서 되풀이하지 않는다 */
  const en = isEnglishBody(lines) && shown.length >= 16;
  const spoken = (p: Part): Part => (!en || (p.head && WHO_HEAD.test(p.head)) ? p : { ...p, lines: p.lines.flatMap((l) => {
    const left = l.split(/(?<=[.!?])\s+/).filter((s) => { const k = norm(s.replace(/^Eligibility\s*:\s*/i, '')); return !(k.length >= 20 && shown.includes(k)); });
    return left.length ? [left.join(' ')] : [];
  }) });
  const parts = partsOf(lines).map(once).filter((p) => p.lines.length).map(spoken).filter((p) => p.lines.length).flatMap((p): Part[] => {
    if (!p.head) { const ls = p.lines.filter((l) => !(l.length >= 14 && has(l, 1)) && !wraps(l)); return ls.length ? [{ ...p, lines: ls }] : []; }
    if (!p.lines.some((l) => has(l, 12))) return [p];
    const all = p.lines.every((l) => has(l, 1));
    if (!all && !WHO_HEAD.test(p.head)) return [p]; // 자격이 아닌 묶음은 한 줄이 겹쳐도 온전히 둔다
    if (!all && who) return [p];
    if (!all) who = p.lines;
    return [];
  });
  return { parts, who };
}

const WHO_LABEL_LINE = /^(?:(?:\d{1,2}|[가-하])[.)]\s*)?(?:\S{1,6}\s?)?(?:자격|대상)\s*[:：]/;
/** 실린 글에서 자격이 적힌 줄(이름표나 「참가 대상: …」) — 자격 칸이 이 줄로 데려간다 */
export function whoLineOf(shown: readonly string[]): string | undefined {
  // 「대상 : 150만 원 (1건)」은 참가 대상이 아니라 상 이름이다(12/23 채점: 7쪽이 상금 줄로 감). 이름표가 있으면 이름표가 먼저
  const award = (l?: string) => !!l && /\d\s*(?:[만천백]\s*)*(?:원|명|팀|점|건|편)(?![가-힣]*\s*(?:이내|이하|이상|팀))|상장|상품|상금|트로피|아이패드|아이폰/.test(l);
  return shown.find((l, i) => isBodyHead(l) && WHO_HEAD.test(l) && !/시상|수상|제외|심사|대상작/.test(l) && !(/^## 대상$/.test(l) && award(shown[i + 1])))
    ?? shown.find((l) => !isBodyHead(l) && WHO_LABEL_LINE.test(l) && !/^(?:시상|수상|심사|제외)|^\S*\s?제외/.test(l) && !(/^대상\s*[:：]/.test(l) && award(l)));
}

function fold(parts: Part[]): { lead: string[]; rest: string[] } {
  const all = parts.map((p, i) => ({ p, i })).sort((a, b) => rank(a.p) - rank(b.p) || a.i - b.i)
    .flatMap(({ p }) => (p.head ? [p.head, ...p.lines] : payFirst(p.lines)));
  if (bodyRows(all) <= LEAD_ROWS + 2) return { lead: all, rest: [] }; // 두 줄 남기고 접지 않는다
  const lead: string[] = [];
  let i = 0;
  const ends = all.flatMap((l, k) => { const r = isBodyHead(l) ? bodyRows(all.slice(0, k)) : 0; return r >= LEAD_ROWS / 2 && r <= LEAD_ROWS + 3 ? [k] : []; });
  if (ends.length) { i = ends.filter((k) => bodyRows(all.slice(0, k)) <= LEAD_ROWS + 1).at(-1) ?? ends[0]; lead.push(...all.slice(0, i)); } // 이름표 묶음이 끝나는 곳에서 접는다
  else while (i < all.length) {
    let to = i + 1;
    while (to < all.length && (isBodyHead(all[to - 1]) || isBodyLabel(all[to - 1]))) to++; // 이름표는 첫 내용과 함께만 보인다
    const next = all.slice(i, to);
    const now = bodyRows(lead), then = now + bodyRows(next);
    if (then > LEAD_ROWS && !(lead.length && now <= LEAD_ROWS - 2 && then <= LEAD_ROWS + 2)) break;
    lead.push(...next);
    i += next.length;
  }
  const rest = all.slice(i);
  if (!lead.length) { // 첫 내용 줄부터 높이를 넘는다
    if (isBodyHead(rest[0])) lead.push(rest.shift()!);
    const [a, b] = cut(rest.shift()!, LEAD_ROWS - bodyRows(lead));
    lead.push(a);
    if (b) rest.unshift(b);
    else while (isBodyLabel(lead.at(-1)!) && rest.length) lead.push(rest.shift()!);
  }
  return bodyRows(rest) <= 2 ? { lead: [...lead, ...rest], rest: [] } : { lead, rest };
}

export const PAGE_MAX = 40 * 1024;
/**
 * 12/26 — 넘친 쪽은 글이나 묶음을 덜기 전에, 모든 쪽에 똑같이 박힌 가장 긴 스크립트(날짜 다시 세기 3.6KB)를 파일로 뺀다.
 * 같은 자리에서 그대로 부르므로(defer 없음) 도는 차례도, 화면도 같다. put은 글을 저장하고 주소를 준다.
 */
export function hoistScript(html: string, put: (js: string) => string, max = PAGE_MAX): string {
  if (new TextEncoder().encode(html).length <= max) return html;
  const long = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].sort((a, b) => b[1]!.length - a[1]!.length)[0];
  if (!long || long[1]!.length < 1000) return html;
  return `${html.slice(0, long.index)}<script src="${put(long[1]!)}"></script>${html.slice(long.index + long[0].length)}`;
}
/** 12/28 — 스크립트를 빼도 넘치면 가장 긴 스타일 묶음을 같은 자리의 파일로 뺀다. 공고 내용은 그대로 남는다 */
export function hoistStyle(html: string, put: (css: string) => string, max = PAGE_MAX): string {
  if (new TextEncoder().encode(html).length <= max) return html;
  const long = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].sort((a, b) => b[1]!.length - a[1]!.length)[0];
  if (!long || long[1]!.length < 1000) return html;
  return `${html.slice(0, long.index)}<link rel="stylesheet" href="${put(long[1]!)}">${html.slice(long.index + long[0].length)}`;
}
/** 상세 40KB 한도 — 넘친 쪽만, 접어 둔 공고 내용의 뒤 묶음(이름표 없으면 줄)부터 덜어 낸다(빌드 뒤 실제 크기로 판단). 다 덜면 접는 칸째 뺀다 */
export function trimPage(html: string, max = PAGE_MAX): string {
  const size = (s: string) => new TextEncoder().encode(s).length;
  const NB = /<span class="nb">([^<]*)<\/span>|(?:<wbr>)?<nobr>([^<]*)<\/nobr>/g;   // 여는 괄호 묶음(<nobr>, 12/26)도 같이 던다
  let out = html;
  // 12/26 디자이너 순서 — 맨 먼저 비슷한 공고 끝 줄(셋은 남긴다). 넷째 줄부터는 덤이고, 괄호가 홀로 남으면 읽는 글이 깨져 보인다
  for (let rel; size(out) > max && (rel = /<ul class="rel rows"[^>]*>([\s\S]*?)<\/ul>/.exec(out)) && (rel[1].match(/<li[ >]/g) ?? []).length > 3;) {
    const li = rel[0].lastIndexOf('<li');
    out = out.slice(0, rel.index + li) + out.slice(rel.index + rel[0].length - '</ul>'.length);
  }
  // 12/26 — 그다음 긴 이름의 좁은 화면 줄바꿈 자리(<wbr class="w">, keepParts soft)를 쪽 끝에서부터 하나씩 벗긴다. 글자는 그대로
  for (const g of [...out.matchAll(/<wbr class="w">/g)].reverse()) {
    if (size(out) <= max) break;
    out = out.slice(0, g.index) + out.slice(g.index! + g[0].length);
  }
  // 12/26 — 그다음 여는 괄호 묶음(<nobr>)을 쪽 끝에서부터 하나씩 벗긴다. 날짜·수 묶음과 글은 지금까지와 똑같이 남는다
  for (const g of [...out.matchAll(/(?:<wbr>)?<nobr>([^<]*)<\/nobr>/g)].reverse()) {
    if (size(out) <= max) break;
    out = out.slice(0, g.index) + g[1] + out.slice(g.index! + g[0].length);
  }
  // 12/24 r1 — 글을 덜기 전에: 공고 내용의 한 줄 묶음(.nb, §79, 접은 칸 → 보이는 칸) → 쪽 전체의 묶음. 글이 사라지는 것보다 낫다
  for (const part of [/<details class="fold body-more"[^>]*>[\s\S]*?<\/details>/, /<h2 id="body-h"[\s\S]*?(?=<p class="small body-src")/]) {
    if (size(out) <= max) break;
    const m = part.exec(out);
    if (!m) continue;
    // 12/26 — 한꺼번에 다 벗기지 않고 끝에서부터 하나씩, 맞으면 멈춘다(무거운 쪽에서도 앞쪽 묶음은 남게)
    const head = size(out.slice(0, m.index)), foot = size(out.slice(m.index + m[0].length));
    // 여는 괄호 묶음(<nobr>)을 먼저, 그다음 날짜·수 묶음 — 날짜가 갈라지는 쪽이 더 나쁘다
    let seg = m[0];
    for (const re of [/(?:<wbr>)?<nobr>([^<]*)<\/nobr>/g, /<span class="nb">([^<]*)<\/span>/g]) {
      for (const g of [...seg.matchAll(re)].reverse()) {
        if (head + size(seg) + foot <= max) break;
        seg = seg.slice(0, g.index) + g[1] + seg.slice(g.index! + g[0].length);
      }
    }
    out = out.slice(0, m.index) + seg + out.slice(m.index + m[0].length);
  }
  while (size(out) > max) {
    if (out.includes('<wbr class="w">')) { out = out.replaceAll('<wbr class="w">', ''); continue; }
    if (out.includes('<nobr>')) { out = out.replace(/(?:<wbr>)?<nobr>([^<]*)<\/nobr>/g, '$1'); continue; }   // 그다음 쪽 전체의 여는 괄호 묶음, 그래도 넘치면 날짜·수 묶음
    if (out.includes('<span class="nb">')) { out = out.replace(NB, '$1$2'); continue; }   // 그다음 쪽 전체의 한 줄 묶음
    const m = /<details class="fold body-more"[^>]*>[\s\S]*?<\/details>/.exec(out);
    if (!m) { // 접은 칸이 없는데도 넘치면 보이는 몫의 마지막 묶음(하나는 남긴다)
      const from = out.indexOf('<h2 id="body-h"'), to = out.indexOf('<p class="small body-src"', from);
      const lead = out.slice(from, to), cutAt = Math.max(lead.lastIndexOf('<h3'), lead.includes('<h3') ? -1 : lead.lastIndexOf('<p '));
      if (from < 0 || to < 0 || !/<p class="sub/.test(lead.slice(0, cutAt))) break;
      out = out.slice(0, from + cutAt) + out.slice(to);
      continue;
    }
    if (!m[0].includes('<h3')) { // 접은 칸이 앞 이름표 묶음에서 이어진 줄뿐이면 그 묶음을 앞에서부터 통째로
      const from = out.indexOf('<h2 id="body-h"'), head = out.lastIndexOf('<h3', m.index);
      if (from >= 0 && head > from && /<p class="sub/.test(out.slice(from, head))) { out = out.slice(0, head) + out.slice(m.index + m[0].length); continue; }
    }
    const at = m[0].includes('<h3') ? m[0].lastIndexOf('<h3') : m[0].lastIndexOf('<p '); // 이름표 묶음은 통째로
    const tail = m[0].slice(m[0].lastIndexOf('</p>') + 4); // 끝의 접기 단추
    const less = at < 0 ? '' : m[0].slice(0, at) + tail;
    out = out.slice(0, m.index) + (less.includes('<p ') ? less : '') + out.slice(m.index + m[0].length);
  }
  return out;
}
