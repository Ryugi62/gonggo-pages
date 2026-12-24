// SPEC §73 — 공유 그림의 줄바꿈과 자리. 글자 폭은 밖에서 잰 값을 받는다(글꼴 파일은 scripts/og-images.ts가 읽는다). 순수.
import type { OgCard } from '../domain/ogCard.ts';

export const OG = { width: 1200, height: 630, side: 72, top: 60, bottom: 56, band: 16, dot: 28, dotGap: 14, dueGap: 48 } as const;
export type OgRole = 'label' | 'name' | 'host' | 'due' | 'brand';
/** y = 줄 상자의 위, line = 줄 상자의 높이 */
export interface OgText { role: OgRole; text: string; x: number; y: number; size: number; line: number }
export type Measure = (text: string, size: number, role: OgRole) => number;

/** 수식용 굵은 영문(𝐀)은 보통 글자로, 글꼴에 없는 그림과 기호는 뺀다. 없는 것이 글자(한자, 가나)면 이름이 틀려지므로 null */
export function drawable(text: string, has: (c: string) => boolean): string | null {
  let out = '';
  for (const c of text.normalize('NFC').replace(/[\u{1D400}-\u{1D7FF}]/gu, (m) => m.normalize('NFKC'))) {
    if (/\s/.test(c)) out += ' ';
    else if (has(c)) out += c;
    else if (/[\p{L}\p{N}]/u.test(c)) return null;
  }
  return out.replace(/ +/g, ' ').trim();
}

export function wrapWords(text: string, width: (t: string) => number, max: number): string[] {
  const lines: string[] = [];
  let cur = '';
  for (let word of text.split(' ')) {
    if (width(cur ? `${cur} ${word}` : word) <= max) { cur = cur ? `${cur} ${word}` : word; continue; }
    if (cur) lines.push(cur);
    while (width(word) > max) {
      const chars = [...word];
      let n = chars.length - 1;
      while (n > 1 && width(chars.slice(0, n).join('')) > max) n--;
      lines.push(chars.slice(0, n).join(''));
      word = chars.slice(n).join('');
    }
    cur = word;
  }
  return cur ? [...lines, cur] : lines;
}

function cut(text: string, width: (t: string) => number, max: number, force = false): string {
  if (!force && width(text) <= max) return text;
  const chars = [...text];
  while (chars.length && width(`${chars.join('').trimEnd()}…`) > max) chars.pop();
  return `${chars.join('').trimEnd()}…`;
}

export function layoutOg(c: OgCard, measure: Measure): OgText[] {
  const inner = OG.width - OG.side * 2, w = (size: number, role: OgRole) => (t: string) => measure(t, size, role);
  const out: OgText[] = [{ role: 'label', text: c.label, x: OG.side, y: OG.top, size: 44, line: 52 }];
  let y = OG.top + 52 + 16;

  let size = 88, line = 110, lines = wrapWords(c.name, w(88, 'name'), inner);
  if (lines.length > 2) { size = 66; line = 84; lines = wrapWords(c.name, w(66, 'name'), inner); }
  if (lines.length > 3) lines = [...lines.slice(0, 2), cut(lines[2]!, w(66, 'name'), inner, true)];
  for (const text of lines) { out.push({ role: 'name', text, x: OG.side, y, size, line }); y += line; }

  if (c.host) out.push({ role: 'host', text: cut(c.host, w(42, 'host'), inner), x: OG.side, y: y + 16, size: 42, line: 52 });

  const base = OG.height - OG.bottom - 64;
  const brandX = OG.width - OG.side - w(44, 'brand')('공고콕');
  out.push({ role: 'brand', text: '공고콕', x: brandX, y: base, size: 44, line: 64 });
  if (c.due) {
    const max = brandX - OG.dotGap - OG.dot - OG.dueGap - OG.side, tail = c.track ? ` ${c.due}` : c.due;
    const text = c.track ? `${cut(c.track, (t) => w(54, 'due')(t + tail), max)}${tail}` : tail;
    out.push({ role: 'due', text, x: OG.side, y: base, size: 54, line: 64 });
  }
  return out;
}
