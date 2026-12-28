// SPEC §73 — astro build 뒤에 공유 그림을 dist/og/에 그린다. 못 그린 그림을 가리키는 쪽은 공통 그림으로 바꾼다.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import opentype from 'opentype.js';
import sharp from 'sharp';
import { readListings } from '../src/adapters/listingWriter.ts';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { withTrack } from '../src/domain/tracks.ts';
import { BUNDLES } from '../src/domain/bundle.ts';
import { OG_COMMON, ogBundleCard, ogCardOf, ogImagePath, type OgCard } from '../src/domain/ogCard.ts';
import { OG, drawable, layoutOg, type OgRole } from '../src/application/ogLayout.ts';
import { LISTINGS_PATH, buildDay, buildTime } from '../src/infrastructure/config.ts';

const parse = (path: string) => { const b = readFileSync(path); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const font = (weight: string) => parse(`assets/fonts/Pretendard-${weight}.otf`);
const semi = font('SemiBold'), regular = font('Regular'), bold = font('Bold'), extra = font('ExtraBold');
// Pretendard에 없는 한자·가나만 Noto Sans KR(OFL)에서 뗀 글꼴로 — 大모집, 新골든이 공통 그림으로 빠지지 않게(검수 r1 3)
const hanRegular = parse('assets/fonts/NotoSansKR-Han-Regular.ttf'), hanExtra = parse('assets/fonts/NotoSansKR-Han-ExtraBold.ttf');
const STYLE: Record<OgRole, { font: opentype.Font; han: opentype.Font; color: string; spacing: number }> = {
  label: { font: semi, han: hanExtra, color: '#1b64da', spacing: 0 },
  name: { font: extra, han: hanExtra, color: '#191f28', spacing: -1.5 / 88 },
  host: { font: regular, han: hanRegular, color: '#4e5968', spacing: 0 },
  due: { font: bold, han: hanExtra, color: '#191f28', spacing: 0 },
  brand: { font: extra, han: hanExtra, color: '#191f28', spacing: 0 },
};
const inMain = (c: string) => extra.charToGlyphIndex(c) > 0 && regular.charToGlyphIndex(c) > 0 && bold.charToGlyphIndex(c) > 0;
const has = (c: string) => inMain(c) || (hanExtra.charToGlyphIndex(c) > 0 && hanRegular.charToGlyphIndex(c) > 0);
const opts = (role: OgRole) => ({ letterSpacing: STYLE[role].spacing });
/** 글을 글꼴이 같은 토막으로 — 본 글꼴에 있으면 본 글꼴 */
function runs(t: string, role: OgRole): { text: string; font: opentype.Font }[] {
  const out: { text: string; font: opentype.Font }[] = [];
  for (const c of t) {
    const f = STYLE[role].font.charToGlyphIndex(c) > 0 || /\s/.test(c) ? STYLE[role].font : STYLE[role].han;
    const last = out[out.length - 1];
    if (last && last.font === f) last.text += c; else out.push({ text: c, font: f });
  }
  return out;
}
const runWidth = (r: { text: string; font: opentype.Font }, size: number, role: OgRole) => r.font.getAdvanceWidth(r.text, size, opts(role) as never);
const measure = (t: string, size: number, role: OgRole) => runs(t, role).reduce((n, r) => n + runWidth(r, size, role), 0);

function svgOf(card: OgCard): string | null {
  const name = drawable(card.name, has), track = card.track && drawable(card.track, has);
  if (!name || track === null && card.track) return null;
  const items = layoutOg({ ...card, name, track: track || null, host: (card.host && drawable(card.host, has)) || null }, measure);
  const paths = items.map((t) => {
    const { font: f, color } = STYLE[t.role], k = t.size / f.unitsPerEm;
    const baseline = t.y + (t.line - (f.ascender - f.descender) * k) / 2 + f.ascender * k;
    let x = t.x;
    return runs(t.text, t.role).map((r) => { const d = r.font.getPath(r.text, x, baseline, t.size, opts(t.role) as never).toPathData(1); x += runWidth(r, t.size, t.role); return `<path fill="${color}" d="${d}"/>`; }).join('');
  });
  const brand = items.find((t) => t.role === 'brand')!;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG.width}" height="${OG.height}"><rect width="100%" height="100%" fill="#fff"/><rect y="${OG.height - OG.band}" width="100%" height="${OG.band}" fill="#3182f6"/><circle cx="${brand.x - OG.dotGap - OG.dot / 2}" cy="${brand.y + brand.line / 2}" r="${OG.dot / 2}" fill="#3182f6"/>${paths.join('')}</svg>`;
}

const today = buildDay(), nowHM = buildTime(), tracks = readDeadlineTracks();
const cards = new Map<string, OgCard>();
for (const l of readListings(LISTINGS_PATH).listings) { const c = ogCardOf(withTrack(l, tracks.get(l.url), today, nowHM), today, nowHM); if (c) cards.set(ogImagePath(c), c); }
for (const b of BUNDLES) { const c = ogBundleCard(b); cards.set(ogImagePath(c), c); }

/** 그림을 가리키는 쪽 — 상세와 묶음만 */
const pages = ['g', 'c/contest', 'c/support'].flatMap((d) => (existsSync(`dist/${d}`) ? readdirSync(`dist/${d}`).map((s) => join('dist', d, s, 'index.html')).filter((p) => existsSync(p)) : []));
const OG_TAG = /(<meta property="og:image" content="https?:\/\/[^"/]+)(\/og\/[^"]+)"/;
const wanted = pages.flatMap((page) => { const m = readFileSync(page, 'utf8').match(OG_TAG); return m ? [{ page, path: m[2]! }] : []; });

const CACHE = '.cache/og';
mkdirSync('dist/og', { recursive: true });
mkdirSync(CACHE, { recursive: true });
const made = new Set<string>(), failed: string[] = [], queue = [...new Set(wanted.map((w) => w.path))], total = queue.length, started = Date.now();
let bytes = 0;
async function worker() {
  for (let path = queue.shift(); path; path = queue.shift()) {
    const kept = join(CACHE, path.slice(4));
    try {
      if (!existsSync(kept)) {
        const card = cards.get(path), svg = card && svgOf(card);
        if (!svg) { failed.push(path); continue; }
        writeFileSync(kept, await sharp(Buffer.from(svg)).png({ palette: true, colours: 64 }).toBuffer());
      }
      copyFileSync(kept, join('dist', path));
      bytes += readFileSync(kept).length;
      made.add(path);
    } catch (e) { failed.push(path); console.log(`공유 그림 실패 ${path}: ${(e as Error).message}`); }
  }
}
await Promise.all(Array.from({ length: 6 }, worker));

let common = 0;
for (const { page, path } of wanted) if (!made.has(path)) { writeFileSync(page, readFileSync(page, 'utf8').replace(OG_TAG, `$1${OG_COMMON}"`)); common++; }
console.log(`공유 그림 ${made.size}/${total}장 · ${(bytes / 1e6).toFixed(1)}MB · ${((Date.now() - started) / 1000).toFixed(1)}초 · 공통 그림으로 바꾼 쪽 ${common}`);
if (failed.length) console.log(`공통 그림을 쓴 공고: ${failed.slice(0, 20).join(' ')}`);
