import { tight } from '@gonggokok/core';

/** SPEC §122 — 심사 기준 인용을 원문에서 끝까지 떠 온다. 글자는 모두 원문에서 자른 것이고, 여기 적는 말은 어디서 어디까지인지를 짚는 데만 쓴다. 순수. */
export type Span = readonly [from: string, to: string];

/** 데브포스트는 심사 기준이 한 묶음(article)이라 그 끝까지가 기준이다 */
export function criteriaArticle(raw: string): string | null {
  const all = [...raw.matchAll(/<article\s+id=["']judging-criteria["']\s*>([\s\S]*?)<\/article>/gi)];
  return all.length === 1 ? all[0]![1]!.replace(/<h3\b[\s\S]*?<\/h3>/i, ' ') : null;
}

/** 원문 글자에서 「처음 말」부터 「끝 말」까지. 하나라도 못 찾으면 null(원문이 바뀐 것이니 옛 자리를 쓰지 않는다) */
type Excerpt = { text: string; prefix: string };
export function cutSpans(text: string, spans: readonly Span[]): Excerpt[] | null {
  const t = text.replace(/\s+/g, ' ');
  const out: Excerpt[] = [];
  let at = 0;
  for (const [from, to] of spans) {
    const a = t.indexOf(from, at), b = a < 0 ? -1 : t.indexOf(to, a);
    if (b < 0) return null;
    const prefix = out.length && t.slice(at, a).trim() ? '… ' : '';
    at = b + to.length;
    out.push({ text: t.slice(a, at).trim(), prefix });
  }
  return out;
}

/** 짚어 둔 자리가 없을 때 — 인용이 데브포스트 묶음의 앞부분이고 뒤에 글이 더 있으면 묶음 전체 */
export function articleRest(quote: string, article: string | null): string | null {
  if (!article) return null;
  const full = article.replace(/\s+/g, ' ').trim(), a = tight(quote), b = tight(full);
  return b.length > a.length && b.startsWith(a) ? full : null;
}
