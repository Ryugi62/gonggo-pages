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

const font = (weight: string) => { const b = readFileSync(`assets/fonts/Pretendard-${weight}.otf`); return opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
const semi = font('SemiBold'), regular = font('Regular'), bold = font('Bold'), extra = font('ExtraBold');
const STYLE: Record<OgRole, { font: opentype.Font; color: string; spacing: number }> = {
  label: { font: semi, color: '#1b64da', spacing: 0 },
  name: { font: extra, color: '#191f28', spacing: -1.5 / 88 },
  host: { font: regular, color: '#4e5968', spacing: 0 },
  due: { font: bold, color: '#191f28', spacing: 0 },
  brand: { font: extra, color: '#191f28', spacing: 0 },
};
const has = (c: string) => extra.charToGlyphIndex(c) > 0 && regular.charToGlyphIndex(c) > 0 && bold.charToGlyphIndex(c) > 0;
const opts = (role: OgRole) => ({ letterSpacing: STYLE[role].spacing });
const measure = (t: string, size: number, role: OgRole) => STYLE[role].font.getAdvanceWidth(t, size, opts(role) as never);

function svgOf(card: OgCard): string | null {
  const name = drawable(card.name, has), track = card.track && drawable(card.track, has);
  if (!name || track === null && card.track) return null;
  const items = layoutOg({ ...card, name, track: track || null, host: (card.host && drawable(card.host, has)) || null }, measure);
  const paths = items.map((t) => {
    const { font: f, color } = STYLE[t.role], k = t.size / f.unitsPerEm;
    const baseline = t.y + (t.line - (f.ascender - f.descender) * k) / 2 + f.ascender * k;
    return `<path fill="${color}" d="${f.getPath(t.text, t.x, baseline, t.size, opts(t.role) as never).toPathData(1)}"/>`;
  });
  const brand = items.find((t) => t.role === 'brand')!;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${OG.width}" height="${OG.height}"><rect width="100%" height="100%" fill="#fff"/><rect y="${OG.height - OG.band}" width="100%" height="${OG.band}" fill="#3182f6"/><circle cx="${brand.x - OG.dotGap - OG.dot / 2}" cy="${brand.y + brand.line / 2}" r="${OG.dot / 2}" fill="#3182f6"/>${paths.join('')}</svg>`;
}

const today = buildDay(), nowHM = buildTime(), tracks = readDeadlineTracks();
const cards = new Map<string, OgCard>();
for (const l of readListings(LISTINGS_PATH).listings) { const c = ogCardOf(withTrack(l, tracks.get(l.url), today, nowHM), today, nowHM); if (c) cards.set(ogImagePath(c), c); }
for (const b of BUNDLES) { const c = ogBundleCard(b); cards.set(ogImagePath(c), c); }

/** 그림을 가리키는 쪽 — 상세와 묶음만 */
const pages = ['g', 'c/contest'].flatMap((d) => (existsSync(`dist/${d}`) ? readdirSync(`dist/${d}`).map((s) => join('dist', d, s, 'index.html')).filter((p) => existsSync(p)) : []));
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
