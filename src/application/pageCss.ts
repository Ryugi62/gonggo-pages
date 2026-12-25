/**
 * SPEC §66 AC-66-2 — 40KB를 넘는 상세에서만, 그 쪽에 없는 부품의 스타일 규칙을 던다(순수). 공고 내용을 자르는 것보다 먼저 한다.
 * 규칙의 모든 선택자가 「쪽에도, 쪽이 부르는 스크립트에도 없는 클래스」를 반드시 요구할 때만 뺀다 — 화면은 그대로다.
 */
export function dropUnusedCss(html: string, scripts: string): string {
  const rest = `${html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '')}\n${scripts}`;
  const words = new Set(rest.match(/[A-Za-z_][\w-]*/g));
  const dead = (sel: string): boolean => {
    // 12/26 — :has(>.a,>.b)는 둘 중 하나만 있으면 산다. 목록 :has는 모든 갈래가 죽었을 때만 죽은 것으로(.iv:has(>.iv-jump,>.iv-src)가 원문 줄에서 빠져 줄이 8px 내려갔다)
    const must = sel.replace(/:has\(((?:[^()]|\([^()]*\))*)\)/g, (m, inner: string) => (splitSelectors(inner).length > 1 && !splitSelectors(inner).every(dead) ? '' : m))
      .replace(/:(?:not|is|where)\((?:[^()]|\([^()]*\))*\)/g, '');
    return [...must.matchAll(/\.(-?[A-Za-z_][\w-]*)/g)].some((m) => !words.has(m[1]));
  };
  return html.replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/g, (_, a: string, css: string, z: string) =>
    a + css.replace(/([^{}@;]+)\{[^{}@]*\}/g, (rule, sel: string) => (splitSelectors(sel).every(dead) ? '' : rule)) + z);
}
/** 괄호 밖의 쉼표에서만 나눈다 */
function splitSelectors(sel: string): string[] {
  const out = ['']; let depth = 0;
  for (const c of sel) { if (c === '(') depth++; else if (c === ')') depth--; if (c === ',' && !depth) out.push(''); else out[out.length - 1] += c; }
  return out;
}
