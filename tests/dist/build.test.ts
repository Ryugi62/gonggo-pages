import { siteData } from './_data.ts';
import { describe, it, expect } from 'vitest';
import { onScreen, shownElig, audienceOf, chipNames, rowQuote, reEsc, hasElig, isNewDetail } from './_screen.ts';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { findForbidden } from '../../src/domain/privacy.ts';
import { OPERATOR, PRO_PAGES, INDEXNOW_KEY } from '../../src/infrastructure/config.ts';
import { searchTitle, listingFaq, pageFaq, CLAUSE_QUESTION } from '../../src/domain/searchLanding.ts';

import { leadSummary } from '../../src/domain/aiCitation.ts';
import { clausesFound } from '../../src/domain/clause.ts';
import { shownBodies } from '../../src/adapters/bodyStore.ts';
import { isGoogleIndexableListing } from '../../src/domain/googleIndex.ts';
import { applyAiBan } from '@gonggokok/core';

// 빌드 산출물 검사 (npm run build 뒤 실행)
const walk = (d: string): string[] =>
  readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk('dist');
// 검색 소유확인 파일(google*.html·naver*.html)은 페이지가 아니다
const html = files.filter((f) => f.endsWith('.html') && !/^dist\/(google|naver)[0-9a-f]+\.html$/.test(f));
const detail = html.filter((f) => f.startsWith('dist/g/'));
// §12 Pro 4장(AWS 빌드에만)은 sitemap 밖 · 운영자 고지 허용
const proFiles = PRO_PAGES.map((p) => `dist${p}index.html`);
// 읽는 법 화면(/g/<slug>/read/, SPEC §30)은 noindex라 sitemap에 넣지 않는다
const sitePages = html.filter((f) => !proFiles.includes(f) && !/^dist\/g\/[^/]+\/read\//.test(f) && !/^dist\/c\/((contest|support)\/)?[^/]+\/(filter|cal)\//.test(f) && !/^dist\/t\/[^/]+\/cal\//.test(f) && !/^dist\/start\/(picks|frame|review|subscribe|draft)\//.test(f) && !/^dist\/team\/me\//.test(f) && !/^dist\/me\//.test(f) && !/^dist\/find\/filter\//.test(f)); // 웹 5회차 수리 ce58b00: 찾기 필터 전체 화면도 noindex · 세 문 통일 U2: /me/(머리줄 내 정보)도 noindex라 사이트맵 밖 // §43·§44 필터·구독 페이지·SPEC v1.0 추천·준비 틀·팀 프로필(§51)은 noindex
const data = siteData();
data.listings = applyAiBan(data.listings, JSON.parse(readFileSync('data/kit.json', 'utf8')));
data.listings = onScreen(data.listings); // 화면과 같은 자료 입구(12/08 core applyAiBan — 원문 AI 금지 38건)

describe('AC-10 상세 페이지', () => {
  const l = data.listings[0];
  const page = readFileSync(`dist/g/${l.slug}/index.html`, 'utf8');
  it('title·description·canonical·OG·JSON-LD', () => {
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/'/g, '&#39;').replace(/"/g, '&quot;');   // 제목에 따옴표가 든 공고(10/13 「'2026 일터의 빈틈을 묻다'」) — Astro가 HTML 이스케이프
    expect(page).toContain(`<title>${esc(searchTitle(l))}</title>`);
    expect(page).toMatch(/<meta name="description" content="[^"]{40,}"/);
    expect(page).toMatch(new RegExp(`<link rel="canonical" href="https://[^"]+/g/${l.slug}/"`));
    expect(page).toContain('property="og:title"');
    expect(page).toContain('"@type":"BreadcrumbList"');
  });
  it('원문 링크·면책, 죽은 버튼(마감 알림 준비 중)은 없다(11/22 검수)', () => {
    expect(page).toContain(`href="${l.url.replace(/&/g, '&amp;')}"`);
    expect(page).toContain('공고를 주최하거나 접수하지 않아요');
    expect(page).not.toContain('마감 알림 받기');
    expect(page).not.toContain('준비 중');
  });
  it('모든 상세 페이지 ≤ 40KB, lang=ko, viewport', () => {
    for (const f of detail) {
      expect(statSync(f).size, f).toBeLessThanOrEqual(40 * 1024);
    }
    expect(page).toContain('<html lang="ko"');
    expect(page).toContain('name="viewport"');
  });
  it('외부 폰트·CDN 0', () => {
    for (const f of html.slice(0, 50)) expect(readFileSync(f, 'utf8'), f).not.toMatch(/fonts\.googleapis|cdn\.jsdelivr|unpkg\.com|cdnjs/);
  });
});

describe('AC-11 sitemap', () => {
  const xml = readFileSync('dist/sitemap.xml', 'utf8');
  const urls = xml.match(/<loc>[^<]+<\/loc>/g) ?? [];
  it('URL 수 = HTML 수 - 404 - 지난 날짜 - googlebot noindex 쪽', () => {
    // SPEC §38 AC-168 — 지난 날짜 쪽(3경로 × 날짜)은 canonical이 새 날짜라 사이트맵에 싣지 않는다
    const kept = (JSON.parse(readFileSync('data/digest-dates.json', 'utf8')) as string[]).length * 3;
    // SPEC §53·§59 — 마감/빈약 상세 및 0건 빈 주간(googlebot noindex)은 sitemap 밖
    const googleExcluded = sitePages.filter((f) => readFileSync(f, 'utf8').includes('<meta name="googlebot" content="noindex, follow"'));
    expect(urls.length).toBe(sitePages.length - 1 - kept - googleExcluded.length);
    expect(urls.length).toBeGreaterThan(0);
  });
  it('§53·§59 마감·빈약 상세만 googlebot noindex, robots noindex 0, sitemap 일치', () => {
    const today = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10);
    const prepRaw = JSON.parse(readFileSync('data/prep.json', 'utf8'));
    const prepSlugs = new Set(Object.keys(prepRaw.items ?? prepRaw));
    const bodyUrls = new Set([...shownBodies().values()].filter((b) => b.lines.length).map((b) => b.url)); // §66
    const loc = new Set(urls.map((u) => new URL(u.replace(/<\/?loc>/g, '')).pathname));
    let nExcluded = 0, nIndexed = 0;
    for (const l of data.listings) {
      if (l.deadline === today) continue; // 오늘 마감은 시각에 따라 갈려 건너뜀
      const page = readFileSync(`dist/g/${l.slug}/index.html`, 'utf8');
      const g = page.includes('<meta name="googlebot" content="noindex, follow"');
      expect(page, l.slug).not.toContain('<meta name="robots" content="noindex"');
      const ok = isGoogleIndexableListing(l, today, undefined, prepSlugs, bodyUrls);
      if (!ok) { nExcluded++; expect(g, l.slug).toBe(true); expect(loc.has(`/g/${l.slug}/`), l.slug).toBe(false); }
      else { nIndexed++; expect(g, l.slug).toBe(false); expect(loc.has(`/g/${l.slug}/`), l.slug).toBe(true); }
    }
    expect(nExcluded).toBeGreaterThan(0);
    expect(nIndexed).toBeGreaterThan(0);
  });
  it('sitemap의 모든 경로에 HTML이 있다', () => {
    for (const u of urls) {
      const p = new URL(u.replace(/<\/?loc>/g, '')).pathname;
      expect(files, p).toContain(join('dist', p, 'index.html'));
    }
  });
  it('robots.txt가 sitemap을 가리킨다', () => {
    expect(readFileSync('dist/robots.txt', 'utf8')).toMatch(/Sitemap: https:\/\/.+\/sitemap\.xml/);
  });
});

describe('공개 산출물 전체 금지 토큰 0', () => {
  it('dist의 모든 html·json에 금지 토큰 없음', () => {
    // 혼자 6분 넘게 걸려 SCAN_PART=0/4 … 3/4로 나눠 동시에 돌릴 수 있다(네 조각의 합 = 전체). 값이 없으면 전부
    const [part, of] = (process.env.SCAN_PART ?? '0/1').split('/').map(Number);
    const all = files.filter((f) => /\.(html|json|xml|txt)$/.test(f)).sort();
    const mine = all.filter((_, i) => i % of! === part);
    console.log(`금지 토큰 검사 ${mine.length}/${all.length}`);
    expect(mine.length).toBeGreaterThan(0);
    for (const f of mine) {
      // /_astro/ 파일 이름의 해시는 우연히 금지 글자(GU 등)를 품을 수 있어 뺀다(12/27 DetailFit…GU-hS_GR.js)
      let s = readFileSync(f, 'utf8').replace(/github\.com\/Ryugi62\/gonggo-pages/g, '').replace(/\/_astro\/[^"'\s)]+/g, '');
      if (proFiles.includes(f)) for (const v of Object.values(OPERATOR)) s = s.split(v).join('');
      expect(findForbidden(s), f).toEqual([]);
    }
  }, 900_000); // §60: 상세 1만 장 금지 토큰 전수 검사가 실측 6분40초 — 400초 한도에 걸려 15분으로
});

describe('AC-12 검색 등록 소유확인', () => {
  it('구글·네이버 확인 파일과 홈 메타', () => {
    expect(readFileSync('dist/google09201ae909576b2d.html', 'utf8')).toContain('google-site-verification: google09201ae909576b2d.html');
    expect(readFileSync('dist/naver834f78053dd5db36c61e81760ecaf7ce.html', 'utf8')).toContain('naver-site-verification: naver834f78053dd5db36c61e81760ecaf7ce.html');
    expect(readFileSync('dist/naver228ead5495fbad5fe49c95cc18e5bc7c.html', 'utf8')).toContain('naver-site-verification: naver228ead5495fbad5fe49c95cc18e5bc7c.html');
    expect(readFileSync('dist/index.html', 'utf8')).toContain('<meta name="naver-site-verification" content="b075ec90d3f456a4ecbac88671fff441169d5b8b"');
  });
});

describe('Pro §5 조항 판독 블록', () => {
  const pageOf = (slug: string) => readFileSync(`dist/g/${slug}/index.html`, 'utf8');
  it('§5-1 AI 금지 공고: 첫 화면 「AI 사용 금지」 배지(core AI_LABEL, 12/08 세 문 같은 글자) + 원문 인용 그대로', () => {
    const l = data.listings.find((x: any) => x.aiUse === 'FORBIDDEN');
    const page = pageOf(l.slug);
    // 12/08 16회차 r1·22회차 r1(2185d64 「AI 금지 배지 한 꼴」): 큰 빨간 알약(.badge.no) → 제목 아래 작은 배지 한 꼴(.ai-badge.no). 같은 글자(core AI_LABEL)·같은 자리(제목 뒤, 판정 영역 앞)
    const badge = '<p class="ai-badge no">AI 사용 금지</p>';
    expect(page).toContain(badge);
    const q = l.clauses.find((c: any) => c.kind === 'ORIGINALITY_PLEDGE' || c.kind === 'AI_USE').quote;
    expect(page).toContain(q.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').slice(0, 20));
    // 배지가 제목 바로 뒤·판정(정보 행) 영역보다 앞(첫 화면) — 자격 인용 절은 있을 때만 그보다도 앞
    expect(page.indexOf(badge)).toBeGreaterThan(page.indexOf('<h1>'));
    expect(page.indexOf(badge)).toBeLessThan(page.indexOf('id="fit"'));
    const elig = page.indexOf('<h2>누가 낼 수 있나요?</h2>');
    if (elig > 0) expect(page.indexOf(badge)).toBeLessThan(elig);
  });
  it('§5-2 AI 문장 없는 공고: 단정하지 않는 문구, 「허용」 표시 없음', () => {
    const l = data.listings.find((x: any) => x.aiUse === 'UNSTATED' && clausesFound(x)); // §35: 못 찾은 조항 줄은 숨김
    const page = pageOf(l.slug);
    expect(page).not.toContain('원문에서 AI 사용 규정을 찾지 못했으니'); // §48 AC-222 못 찾은 AI 줄은 그리지 않는다
    expect(page).not.toContain('AI 사용 허용');
  });
  it('§5-8 판독 블록 아래 원문 링크와 「원문이 맞아요」 면책', () => {
    const l = data.listings.find((x: any) => clausesFound(x)); // §35: 못 찾은 조항 줄은 숨김
    const page = pageOf(l.slug);
    expect(page).toContain('지원 전에 확인할 규정'); // §47 AC-218 접힘 제목
    expect(page).toContain('원문과 다르면 원문이 맞아요');
  });
  it('§5-6 결제 0: 어떤 페이지에도 카드 입력·결제 버튼·가격 없음(가격은 AWS /pro/만 — §12)', () => {
    for (const f of html.filter((f) => f !== 'dist/pro/index.html')) {
      const s = readFileSync(f, 'utf8');
      expect(s, f).not.toMatch(/type="(?:tel|number)"[^>]*card|카드\s*번호|결제하기|19,900|49,000/);
    }
  }, 120_000);
});

describe('주간 페이지 — 이번 주 낼 수 있는 창업경진대회·지원사업', () => {
  it('/week/ 가 있고 sitemap에 들어 있다', () => {
    const page = readFileSync('dist/week/index.html', 'utf8');
    expect(page).toContain('이번 주 낼 수 있는 창업경진대회·지원사업');
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toMatch(/<loc>https:\/\/[^<]+\/week\/<\/loc>/);
  });
  it('홈에서 주간 페이지로 가는 링크', () => {
    expect(readFileSync('dist/index.html', 'utf8')).toContain('href="/week/"');
  });
});

describe('AC-47 검색 착지 — 고객 말 제목·FAQ(SPEC §15)', () => {
  const ls = data.listings as any[];
  // &amp; 는 마지막에 — 공고명에 원래 들어 있는 「&lt;」 글자를 두 번 풀지 않게
  const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  it('상세 100%: title = searchTitle, FAQPage 1개, FAQ 질문이 화면 본문에 보인다', () => {
    for (const l of ls) {
      const page = readFileSync(`dist/g/${l.slug}/index.html`, 'utf8');
      const t = /<title>([^<]*)<\/title>/.exec(page)![1];
      expect(unesc(t), l.slug).toBe(searchTitle(l));
      const lds = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
      const faqs = lds.filter((j) => j['@type'] === 'FAQPage');
      // §35·§48 AC-222: 화면에 없는 질문은 구조화 데이터에도 없다. 23회차 r1(a454907): 자격 인용이 칩과 같은 말뿐이면 「누가 낼 수 있나요?」 절을 안 그리니 그 질문도 없다(pageFaq 한 곳) — 그 경우 자격은 정보 행 「자격」 칩 링크로 남는다
      const eligShown = isNewDetail(page) ? hasElig(page) : !!shownElig(l) && !((rowQuote(page) || page.includes('초중고 학생이 내는 공고예요')) && !page.includes('<h2>누가 낼 수 있나요?</h2>'));
      if (isNewDetail(page) && shownElig(l)) expect(hasElig(page), l.slug).toBe(true);   // 12/25 자격 줄: 원문 줄을 위에 보였고 아래 같은 줄뿐이면 절이 없다
      const want0 = pageFaq(l, eligShown);
      if (isNewDetail(page)) { if (!eligShown && !l.constraints.abroad) for (const t of chipNames(l)) expect(page, `${l.slug} 칩 ${t}`).toContain(`>${t}</a>`); }
      else if (!eligShown && audienceOf(l).length && !(rowQuote(page) || page.includes('초중고 학생이 내는 공고예요'))) { for (const t of chipNames(l)) expect(page, `${l.slug} 칩 ${t}`).toMatch(new RegExp(`<span class="iv">(?:<a class="iv-jump"[^>]*>[^<]*${reEsc(t)}|.*>${reEsc(t)}</a>|${reEsc(t)}<)`)); /* 자격이 아래에 있으면 목록 대신 그 자리로(AC-66-27) */ }
      expect(faqs.length, l.slug).toBe(want0.length ? 1 : 0);
      if (!want0.length) continue;
      const body = unesc(page.slice(page.indexOf('<body')).replace(/<[^>]+>/g, ''));
      const want = want0;
      expect(faqs[0].mainEntity.map((q: any) => q.name)).toEqual(want.map((f) => f.q));
      for (const f of want) expect(body, `${l.slug} ${f.q}`).toContain(f.q);
    }
  }, 120_000);
});

describe('AC-48 IndexNow 키 파일', () => {
  it('dist/<키>.txt 본문 = 키', () => {
    expect(readFileSync(`dist/${INDEXNOW_KEY}.txt`, 'utf8').trim()).toBe(INDEXNOW_KEY);
  });
});

describe('AC-55·56·57 AI 검색 인용 장치(SPEC §17)', () => {
  const ls = data.listings as any[];
  const unesc = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  it('상세 100%: 제목 되풀이 리드 없음(11/22 검수), AI 질문 FAQ 100%', () => {
    for (const l of ls) {
      const page = readFileSync(`dist/g/${l.slug}/index.html`, 'utf8');
      expect(page, l.slug).not.toContain('class="lead"');
      const raw = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((x) => x[1]).find((x) => x.includes('FAQPage'));
      // §35: 찾은 조항이 있을 때만 AI 질문을 싣는다(화면에 없는 질문은 구조화 데이터에도 없다)
      if (!clausesFound(l) && !l.eligibilityQuote) { expect(raw, l.slug).toBeUndefined(); continue; }
      if (!raw) { expect(clausesFound(l) && l.aiUse !== 'UNSTATED', l.slug).toBe(false); continue; } // §48 AC-222 AI 줄이 없고 다른 FAQ도 없으면 FAQPage 없음
      const names = JSON.parse(raw!).mainEntity.map((q: any) => q.name);
      if (clausesFound(l) && l.aiUse !== 'UNSTATED') expect(names, l.slug).toContain('AI(챗GPT)로 쓴 내용을 내도 되나요?'); else expect(names, l.slug).not.toContain('AI(챗GPT)로 쓴 내용을 내도 되나요?');
      if (l.eligibilityQuote && (isNewDetail(page) ? hasElig(page) : shownElig(l) && !((rowQuote(page) || page.includes('초중고 학생이 내는 공고예요')) && !page.includes('<h2>누가 낼 수 있나요?</h2>')))) expect(names).toContain('누가 낼 수 있나요?'); else expect(names).not.toContain('누가 낼 수 있나요?'); // 23회차 r1: 숨긴 자격 인용의 질문은 구조화 데이터에도 없다(pageFaq)
      if (l.clauses.some((c: any) => c.kind === 'DUPLICATE_AWARD')) expect(names).toContain('다른 대회에서 상 받은 작품도 낼 수 있나요?');
    }
  }, 120_000);
  it('dist/llms.txt — 첫 줄·정식 주소 링크만·주간 항목', () => {
    const t = readFileSync('dist/llms.txt', 'utf8');
    expect(t.split('\n')[0]).toBe('# 공고콕');
    const links = [...t.matchAll(/\]\((https?:[^)]+)\)/g)].map((m) => m[1]);
    for (const x of links) expect(x.startsWith('https://gonggo.oaksoo.com/'), x).toBe(true);
    expect(links).toContain('https://gonggo.oaksoo.com/week/');
    expect(findForbidden(t)).toEqual([]);
    expect(statSync('dist/llms.txt').size).toBeLessThan(20 * 1024);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).not.toContain('llms.txt');
  });
});
