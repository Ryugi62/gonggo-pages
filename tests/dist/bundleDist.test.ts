// SPEC §72 ·§106 완성본 — 공모전 분야 다섯 쪽, 지원사업 주제 네 쪽, 캘린더, 공유 단추
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, globSync } from 'node:fs';
import { BUNDLES, bundlePath, bundleTitle, bundlesOf, BUNDLE_CATS, type BundleCat } from '../../src/domain/bundle.ts';
import { bundles, hasFeed } from '../../src/adapters/site/data.ts';
import { calPageFeeds } from './_rules.ts';
const page = (p: string) => readFileSync(`dist${p}index.html`, 'utf8');
describe('§72 분야 묶음', () => {
  it('묶음 쪽이 모두 열리고 제목·설명·목록·상자의 수가 같다', () => {
    const counts = BUNDLES.map((b) => {
      const h = page(bundlePath(b)), n = (h.match(/<li data-slug=/g) ?? []).length;
      expect(h).toMatch(new RegExp(`<title>접수 중인 ${bundleTitle(b)} ${n}건, 자격과 마감 정리`)); expect(h).toContain(`<span data-b-count>${n}</span>건이에요`);
      expect(new Set([...h.matchAll(/<li data-slug="([^"]+)"/g)].map((m) => m[1])).size).toBe(n);
      expect((h.match(/id="soon-h"/g) ?? []).length).toBe(1); expect(h).not.toContain('toss.im/_ul'); expect(h).not.toContain('intoss://');
      return n;
    });
    for (const b of BUNDLES) { const side = page(bundlePath(b)).match(/<section class="b-side"[\s\S]*?<\/section>/)![0]; BUNDLES.forEach((x, i) => { if (x.cat === b.cat) expect(side).toContain(`>${counts[i]}</span>`); else expect(side).not.toContain(bundlePath(x)); }); }
    expect(counts).toEqual(bundles.map((x) => x.items.length)); // 그날 자료에서 고른 수와 같다
  });
  it('캘린더 담기가 있으면 주소와 화면이 함께 있고, 대학생 전체 캘린더와 주소가 다르다', () => {
    for (const b of BUNDLES) {
      const has = existsSync(`dist/cal/${b.cat}-${b.slug}.ics`);
      expect(has).toBe(hasFeed(`${b.cat}-${b.slug}`)); expect(existsSync(`dist${bundlePath(b)}cal/index.html`)).toBe(has); expect(page(bundlePath(b)).includes('캘린더로 받기')).toBe(has);
      if (has) expect(page(`${bundlePath(b)}cal/`)).toContain(`/intent/cal/sub/${b.cat}-${b.slug}`);
    }
    if (hasFeed('student') && hasFeed('contest-student')) expect(readFileSync('dist/cal/student.ics', 'utf8').length).not.toBe(readFileSync('dist/cal/contest-student.ics', 'utf8').length);
  });
  it('캘린더로 받기 쪽마다 적힌 건수가 파일에 든 공고 수와 같다(AC-72-5)', () => {
    const pages = globSync('dist/{c,t}/**/cal/index.html');
    expect(pages.map((p) => readFileSync(p, 'utf8').match(/\/intent\/cal\/sub\/([\w-]+)/)![1]).sort()).toEqual(calPageFeeds());
    for (const p of pages) {
      const h = readFileSync(p, 'utf8'), feed = h.match(/\/intent\/cal\/sub\/([\w-]+)/)![1];
      const ics = readFileSync(`dist/cal/${feed}.ics`, 'utf8').replace(/\r\n /g, '');
      const inFile = new Set([...ics.matchAll(/^URL:.*\/g\/([^/]+)\//gm)].map((m) => m[1])).size;
      const said = h.match(/<p class="sub">(\d+)일 안에 마감하는 공고 ([\d,]+)건이 캘린더 일정으로 들어와요/);
      expect(said, p).not.toBeNull();
      expect(Number(said![2]!.replace(/,/g, '')), p).toBe(inFile);
      expect(h, p).toContain(`${said![1]}일 안에 마감하는`); expect(h, p).not.toMatch(/접수 중인 [^<"]*건의 마감/);
    }
  });
  it('묶음 쪽은 건수가 적어도 맨 위로가 있다 — 아이디어 18건이 폰에서 화면 4개를 넘었다(12/24 조작 검사)', () => {
    for (const b of BUNDLES) { const h = page(bundlePath(b)); if ((h.match(/<li data-slug=/g) ?? []).length) expect(h, b.slug).toContain('aria-label="맨 위로"'); }
    for (const p of globSync('dist/w/*/index.html')) { const h = readFileSync(p, 'utf8'); if ((h.match(/<li[ >]/g) ?? []).length >= 15) expect(h, p).toContain('aria-label="맨 위로"'); }   // 같은 종류: 주간 목록 19건·16건
  });
  it('사이트맵, llms.txt, 그 분류 전체 목록에서 이어진다', () => {
    const map = readFileSync('dist/sitemap.xml', 'utf8'), llms = readFileSync('dist/llms.txt', 'utf8');
    for (const { b, items } of bundles) { expect(map.includes(`${bundlePath(b)}</loc>`), b.slug).toBe(items.length > 0); // 빈 묶음은 사이트맵 밖(sitePaths)
      expect(llms.includes(`${bundlePath(b)}):`), b.slug).toBe(items.length > 0);
      expect(page(`/c/${b.cat}/`)).toContain(`href="${bundlePath(b)}"`); }
    for (const c of Object.keys(BUNDLE_CATS) as BundleCat[]) for (const b of BUNDLES) if (b.cat !== c) expect(page(`/c/${c}/`)).not.toContain(`href="${bundlePath(b)}"`);
    expect(bundlesOf('support')).toHaveLength(4);
  });
});
