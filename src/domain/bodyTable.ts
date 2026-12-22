/**
 * SPEC §66 AC-66-15 — 원문의 표를 한 행 한 줄로 바꾼다(순수). 「대상 · 인원 2 · 상금 200만원」.
 * 칸마다 줄이 갈리면 어느 상의 금액인지 알 수 없다(12/22 채점 r2·r3). 뜻을 확신할 수 없는 표는 LOST — 표를 품은 묶음째 빠진다.
 */
export const ROW_MARK = '\u0004';
export const LOST_MARK = '\u0006';
const ROW_MAX = 240;

type Cell = { text: string; html: string; th: boolean; id: number };
/** 다른 칸의 이름이 될 수 있는 낱말 — 「대상」은 상 이름이기도 해서 혼자서는 머리글로 보지 않는다 */
const NAME = /^(?:구분|부문|분야|종류|항목|순위|등급|훈격|시상명|상명|시상|수상(?:인원|혜택|팀|자)?|인원(?:수)?|팀수|상금|총상금|시상금|시상내역|시상품|상품|부상|상장|금액|규모|혜택|내용|세부내용|비고|일정|날짜|일시|기간|장소|자격|주제|규격|단계|과목|참가비|category|prizes?|awards?|rank|position|amount|place|rounds?|dates?|time|details?|description|track|event|criteria|weightage|points|marks)$/i;
/** 붙여 봐야 뜻이 늘지 않는 칸 이름 */
const PLAIN = /^(?:구분|부문|분야|항목|내용|세부내용|비고|시상명|상명|순위|details?|description|category|rank|position|place)$/i;
const VALUE = /\d\s*(?:원|만|천|억|명|팀|인|점|%|편|작|개|건)|^[\d,.\s]+$|[₹$€]\s*\d/;
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const key = (s: string) => s.replace(/\s|\([^()]*\)/g, '');

export function flattenTables(html: string, decode: (s: string) => string): string {
  const inner = /<table\b[^>]*>((?:(?!<table\b)[\s\S])*?)<\/table>/gi; // 가장 안쪽 표부터
  let out = html;
  for (let i = 0; i < 6 && /<table\b/i.test(out); i++) out = out.replace(inner, (_, body: string) => oneTable(body, decode));
  return out;
}

function oneTable(body: string, decode: (s: string) => string): string {
  const flow = () => body.replace(/<(\/?)(?:td|th|tr|caption)\b[^>]*>/gi, '<$1div>').replace(/<\/?(?:tbody|thead|tfoot|colgroup|col)\b[^>]*>/gi, '');
  const lost = `<p>${LOST_MARK}</p>`;
  const linesIn = (h: string) => decode(decode(h.replace(/\s+/g, ' ').replace(/<\/?(?:br|p|div|li|ul|ol|h[1-6])\b[^>]*>/gi, '\n').replace(/<[^>]+>/g, '')))
    .split('\n').map((x) => x.replace(/[\u0001-\u0006\u200b-\u200f\ufeff]/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const tidy = (ls: string[]) => {
    const t = ls.map((x) => x.replace(/^[-–•·*○◦ㅇ]\s*/, '')).join(' / ').replace(/\s*\/\s*(?=[(])/g, ' ').replace(/([,·:：])\s*\/\s*/g, '$1 ');
    return /^(?:[가-힣]\s){1,4}[가-힣]$/.test(t) ? t.replace(/\s/g, '') : t; // 「우 수 상」
  };
  const grid: Cell[][] = [];
  let id = 0;
  for (const [r, tr] of [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)(?=<tr\b|<\/tr>|$)/gi)].entries()) {
    grid[r] ??= [];
    let c = 0;
    for (const m of tr[1].matchAll(/<(t[dh])\b([^>]*)>([\s\S]*?)(?=<t[dh]\b|<\/t[dh]>|$)/gi)) {
      while (grid[r][c]) c++;
      const n = (k: string) => Math.min(30, Math.max(1, Number(new RegExp(`${k}\\s*=\\s*["']?(\\d+)`, 'i').exec(m[2])?.[1] ?? 1)));
      const cell: Cell = { text: tidy(linesIn(m[3])), html: m[3], th: m[1].toLowerCase() === 'th', id: id++ };
      for (let y = 0; y < n('rowspan'); y++) for (let x = 0; x < n('colspan'); x++) (grid[r + y] ??= [])[c + x] = cell;
      c += n('colspan');
    }
  }
  const none: Cell = { text: '', html: '', th: false, id: -1 };
  let width = Math.max(0, ...grid.map((r) => r.length));
  const full = grid.map((r) => Array.from({ length: width }, (_, i) => r[i] ?? none)).filter((r) => r.some((c) => c.text));
  const use = Array.from({ length: width }, (_, i) => i).filter((i) => full.some((r) => r[i].text && r[i].id !== r[i - 1]?.id)); // 늘 비었거나 앞 칸과 늘 한 칸인 열은 없는 것
  const rows = full.map((r) => use.map((i) => r[i]));
  width = use.length;
  if (width <= 1 || !rows.length) return flow();
  if (rows.length === 1 && rows[0].some((c) => c.text.length > 60)) return flow(); // 글을 나란히 놓으려고 쓴 표

  const label = (c: Cell) => !c.text || (c.text.length <= 20 && !VALUE.test(c.text));
  const whole = (r: Cell[]) => new Set(r.map((c) => c.id)).size === 1;
  const isHead = (r: Cell[]) => !whole(r) && r.every(label) && (r.every((c) => c.th || !c.text) || r.filter((c) => NAME.test(key(c.text))).length >= 2 || /^(?:구분|\S{0,4}부문|분야|순위|등급|category|rank|position)$/i.test(key(r[0].text)));
  // 모든 행에 걸친 긴 칸은 되풀이하지 않고 앞(첫 칸)이나 뒤에 한 줄로
  const data = rows.filter((r, i) => !whole(r) && !isHead(r) && !(i && isHead(rows[i - 1]) && r.every(label) && r.some((c, k) => c.id === rows[i - 1][k].id)));
  const shared = new Set((data.length > 1 ? data[0] : []).filter((c) => c.text.length > 20 && data.every((r) => r.some((x) => x.id === c.id))).map((c) => c.id));
  const told = new Set<number>(), tail: string[] = [];
  const out: string[] = [];
  let names: string[] | null = null, tops: string[] = [], last: Cell[] | null = null;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (whole(r)) { out.push(r[0].text); continue; }
    if (isHead(r) && (!names || r.some((c) => NAME.test(key(c.text))))) {
      names = r.map((c) => c.text); tops = [];
      const spans = r.some((c, k) => k > 0 && c.id === r[k - 1].id), next = rows[i + 1];
      if (spans && next && next.every(label) && !whole(next)) { names = r.map((c, k) => (next[k].id === c.id || !next[k].text ? c.text : `${c.text} ${next[k].text}`)); tops = r.map((c, k) => (next[k].id === c.id || !next[k].text ? '' : c.text)); i++; }
      last = null;
      continue;
    }
    for (const [k, c] of r.entries()) if (shared.has(c.id) && !told.has(c.id)) { told.add(c.id); const name = names?.[k] ?? ''; (k ? tail : out).push(k && name && !PLAIN.test(key(name)) ? `${name}: ${c.text}` : c.text); }
    const seen = new Set<number>(shared);
    const cells = r.map((c, k) => ({ c, k })).filter(({ c }) => c.text && !seen.has(c.id) && !!seen.add(c.id));
    if (!cells.length) continue;
    if (width === 2 && cells.length === 2 && cells[1].c.text.length + cells[0].c.text.length > ROW_MAX - 40 && label(cells[0].c)) { // 「지원 자격 | 긴 글」 — 이름표와 글로
      out.push(`${LOST_MARK}h${cells[0].c.text}`, `${LOST_MARK}f${cells[1].c.html}`);
      continue;
    }
    const part = cells.map(({ c, k }) => {
      const name = names?.[k] ?? '';
      const nameless = !name || PLAIN.test(key(name)) || key(c.text).includes(key(name));
      if (nameless && /^[\d,.\s]+$/.test(c.text) && k > 0) return null; // 무엇의 숫자인지 모른다
      if (!names && k > 0 && NAME.test(key(c.text))) return null; // 머리글을 못 가려낸 표
      return (k === cells[0].k && k === 0) || nameless ? c.text : `${name} ${c.text}`;
    });
    if (part.some((x) => x === null)) return lost;
    const pair = width === 2 && part.length === 2 && part[1] === cells[1].c.text && !/[:：]$/.test(part[0]!);
    for (let k = cells.length - 1; k > 0; k--) { // 「대상 인원 1명, 상금 700만원」 — 같은 윗머리글은 한 번만
      const top = tops[cells[k].k];
      if (top && top === tops[cells[k - 1].k] && part[k]!.startsWith(`${top} `)) part.splice(k - 1, 2, `${part[k - 1]}, ${part[k]!.slice(top.length + 1)}`);
    }
    const line = pair ? `${part[0]}: ${part[1]}` : part.join(width === 2 && /[:：]$/.test(part[0]!) ? ' ' : ' · ');
    if (line.length > ROW_MAX) return lost;
    out.push(line);
    last = r;
  }
  out.push(...tail);
  if (!last && !out.some((x) => x.startsWith(LOST_MARK))) return out.length && !names ? out.map((x) => `<p>${esc(x)}</p>`).join('') : lost;
  return out.map((x) => (x.startsWith(`${LOST_MARK}h`) ? `<h4>${esc(x.slice(2))}</h4>` : x.startsWith(`${LOST_MARK}f`) ? `<div>${x.slice(2)}</div>` : `<p>${ROW_MARK}${esc(x)}</p>`)).join('');
}
