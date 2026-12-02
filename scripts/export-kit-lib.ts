import { textOf } from '../src/domain/fillExtract.ts';

/** 원문 파일 → 한 줄 글자. unstop은 공개 API JSON의 details, Next.js 쪽은 __NEXT_DATA__ 안 글자까지 */
/** 공개 API 본문이 엔티티를 두 번 감싼 경우(unstop) 한 번 더 푼다 — twice */
const ENT: Record<string, string> = { '&ndash;': '–', '&mdash;': '—', '&amp;': '&', '&nbsp;': ' ', '&quot;': '"', '&#39;': "'", '&rsquo;': '’', '&lsquo;': '‘', '&ldquo;': '“', '&rdquo;': '”', '&hellip;': '…', '&lt;': '<', '&gt;': '>' };
export const decodeTwice = (s: string): string => s.replace(/&(?:ndash|mdash|amp|nbsp|quot|#39|rsquo|lsquo|ldquo|rdquo|hellip|lt|gt);/g, (m) => ENT[m] ?? m);

export function pageText(raw: string): string {
  return decodeTwice(pageText0(raw));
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

