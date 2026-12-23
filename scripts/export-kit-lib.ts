import { sameContest, type KitQuotes } from '@gonggokok/core';
import { textOf } from '../src/domain/fillExtract.ts';

/** 원문 파일 → 한 줄 글자. unstop은 공개 API JSON의 details, Next.js 쪽은 __NEXT_DATA__ 안 글자까지 */
/** 공개 API 본문이 엔티티를 두 번 감싼 경우(unstop) 한 번 더 푼다 — twice */
const ENT: Record<string, string> = { '&ndash;': '–', '&mdash;': '—', '&amp;': '&', '&nbsp;': ' ', '&quot;': '"', '&#39;': "'", '&rsquo;': '’', '&lsquo;': '‘', '&ldquo;': '“', '&rdquo;': '”', '&hellip;': '…', '&lt;': '<', '&gt;': '>' };
export const decodeTwice = (s: string): string => s.replace(/&(?:ndash|mdash|amp|nbsp|quot|#39|rsquo|lsquo|ldquo|rdquo|hellip|lt|gt);/g, (m) => ENT[m] ?? m);

export function pageText(raw: string): string {
  return decodeTwice(pageText0(raw));
}

/** AI 금지 판독용 원문 글자 — 본문(pageText) + HTML 스크립트 속 긴 JSON 문자열을 줄 단위로(core aiBanQuote가 줄바꿈을 문장 경계로 쓴다). JSON 원문은 pageText 그대로. */
export function ruleText(raw: string): string {
  const body = pageText(raw);
  const lines: string[] = [];
  if (raw.trimStart().startsWith('{')) {
    // JSON 원문 — 본문 칸 밖(규칙·요건 칸)의 긴 문자열도 줄 단위로
    const walk = (v: unknown): void => {
      if (typeof v === 'string') { if (v.length >= 40) lines.push(...decodeTwice(v).split(/\n+|<\/(?:p|li|div|h\d)>|<br\s*\/?>/i).map((x) => textOf(x)).filter(Boolean)); }
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') Object.values(v).forEach(walk);
    };
    try { walk(JSON.parse(raw)); } catch { return body; }
    return lines.length ? `${body}\n${lines.join('\n')}` : body;
  }
  for (const sc of raw.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)) {
    for (const m of sc[1].matchAll(/"((?:[^"\\]|\\.){40,})"/g)) {
      try { lines.push(...decodeTwice(JSON.parse(`"${m[1]}"`)).split(/\n+/).map((x: string) => textOf(x)).filter(Boolean)); } catch { /* 깨진 문자열 */ }
    }
  }
  return lines.length ? `${body}\n${lines.join('\n')}` : body;
}

function pageText0(raw: string): string {
  const t = raw.trimStart();
  if (t.startsWith('{')) {
    try {
      const d = JSON.parse(t);
      const c = d?.data?.competition ?? d?.data ?? d;
      return textOf(`${c?.title ?? ''} ${c?.details ?? ''} ${(c?.overall_prizes ?? '')}`);
    } catch { return ''; }
  }
  let s = textOf(raw);
  const nd = raw.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (nd) {
    const inner = [...nd.matchAll(/"(?:content|description|detail|detailText|body|html)"\s*:\s*"((?:[^"\\]|\\.){40,})"/g)].map((m) => { try { return JSON.parse(`"${m[1]}"`); } catch { return ''; } }).join(' ');
    if (inner) s += ` ${textOf(inner)}`;
  }
  return s;
}


type BanListing = { slug: string; name: string; organizer?: string | null; deadline?: string | null; url: string; aiUse?: string; clauses?: readonly { kind: string; quote: string }[] };
/** 한 쪽 원문에만 있는 AI 금지 문장을 같은 대회의 다른 쪽에도 싣는다. 사이트마다 주최를 달리 적으므로 화면이 쓰는 같은 대회 판정(sameContest)으로 엮는다. 새로 막은 쪽을 돌려준다 */
export function spreadBans(open: readonly BanListing[], kit: Record<string, KitQuotes>): string[] {
  const quote = (l: BanListing) => kit[l.slug]?.aiBanQuote ?? (l.aiUse === 'FORBIDDEN' ? l.clauses?.find((c) => c.kind === 'AI_USE' || c.kind === 'ORIGINALITY_PLEDGE')?.quote : null) ?? null;
  const seeds = open.flatMap((l) => { const q = quote(l); return q ? [{ l, q }] : []; });
  const added: string[] = [];
  for (const l of open) {
    if (kit[l.slug]?.aiBanQuote || l.aiUse === 'ALLOWED') continue;
    const q = seeds.find((s) => sameContest(s.l, l))?.q;
    if (!q) continue;
    kit[l.slug] = { ...(kit[l.slug] ?? { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: l.url }), aiBanQuote: q };
    added.push(l.slug);
  }
  return added;
}
