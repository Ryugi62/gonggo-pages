import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { siteData } from './_data.ts';
import { BUNDLES, bundlePath } from '../../src/domain/bundle.ts';
import { ogBundleCard, ogCardOf, ogImagePath } from '../../src/domain/ogCard.ts';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';

// SPEC §73 — 대화방에 뜨는 그림
const ogOf = (page: string) => new URL(readFileSync(page, 'utf8').match(/<meta property="og:image" content="([^"]+)"/)![1]!).pathname;
const size = (p: string) => { const b = readFileSync(p); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
const { listings } = siteData();

describe('공고별 공유 그림(§73)', () => {
  const rows = listings.filter((l) => existsSync(`dist/g/${l.slug}/index.html`)).map((l) => ({ l, og: ogOf(`dist/g/${l.slug}/index.html`), card: ogCardOf(l, buildDay(), buildTime()) }));
  it('없는 그림을 가리키는 쪽은 0, 크기는 모두 1200×630', () => {
    for (const { og } of rows) expect(existsSync(`dist${og}`), og).toBe(true);
    for (const f of readdirSync('dist/og')) expect(size(`dist/og/${f}`), f).toEqual([1200, 630]);
  });
  it('접수 중인 공고는 제 이름과 마감의 그림, 마감된 공고는 공통 그림', () => {
    const open = rows.filter((r) => r.card), own = open.filter((r) => r.og === ogImagePath(r.card!));
    expect(own.length / open.length).toBeGreaterThan(0.98);
    for (const r of open.filter((x) => !own.includes(x))) expect(r.og, r.l.slug).toBe('/og.png');
    for (const r of rows.filter((x) => x.l.deadline && x.l.deadline < buildDay())) expect(r.og, r.l.slug).toBe('/og.png');
  });
  it('묶음 쪽은 공고 모음 그림, 첫 화면은 공통 그림', () => {
    for (const b of BUNDLES) expect(ogOf(`dist${bundlePath(b)}index.html`)).toBe(ogImagePath(ogBundleCard(b)));
    expect(ogOf('dist/index.html')).toBe('/og.png');
  });
});
