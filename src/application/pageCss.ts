/**
 * SPEC §66 AC-66-2 — 40KB를 넘는 상세에서만, 그 쪽에 없는 부품의 스타일 규칙을 던다(순수). 공고 내용을 자르는 것보다 먼저 한다.
 * 규칙의 모든 선택자가 「쪽에도, 쪽이 부르는 스크립트에도 없는 클래스」를 반드시 요구할 때만 뺀다 — 화면은 그대로다.
 */
export function dropUnusedCss(html: string, scripts: string): string {
  const rest = `${html.replace(/<style\b[^>]*>[\s\S]*?<\/style>/g, '')}\n${scripts}`;
  const words = new Set(rest.match(/[A-Za-z_][\w-]*/g));
  const dead = (sel: string): boolean => {
    const must = sel.replace(/:(?:not|is|where)\((?:[^()]|\([^()]*\))*\)/g, '');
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
