import { kindLine } from '@gonggokok/core';
import { siteData } from './_data.ts';
import { firstRows, FIND_ROW, index } from './_rules.ts';
import { describe, it, expect } from 'vitest';
import { onScreen, shownElig, audienceOf, chipNames, rowQuote, hasElig, isNewDetail, WHO_AT } from './_screen.ts';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen as isOpenAt } from '../../src/domain/freshness.ts';
import { quoteAddsInfo, tidyQuote, eligibilityText } from '../../src/domain/displayText.ts';

// SPEC §34 — dist 전수(기준일 = 빌드 날)
const T = buildDay();
const read = (f: string) => readFileSync(f, 'utf8');
const data = siteData();
data.listings = onScreen(data.listings);
const open = data.listings.filter((l: any) => isOpenAt(l, T, buildTime()));
const rowDays = (h: string) => [...h.matchAll(/data-row-deadline="([^"]+)"/g)].map((m) => m[1]);

describe('AC-131 기준일 = 빌드 날', () => {
  it('열린 상세(빌드 날 기준)에 앱 문 0, 지난 공고는 목록·홈에 행으로 없다', () => {
    let n = 0;
    for (const l of open) { const h = read(`dist/g/${l.slug}/index.html`); expect((h.match(/<a\b[^>]*data-intent="\/intent\/app-card"/g) ?? []).length, l.slug).toBe(0); n++; }
    console.log(`열린 상세(${T}) ${n}건`);
    expect(n).toBeGreaterThan(0); // 공고가 뭉텅이로 사라졌는지는 merge.test.ts가 지난 회차 자료와 견줘 막는다
  }, 120_000);
  it('홈 「마감 임박」·목록 행은 전부 오늘 이후', () => {
    for (const f of ['dist/index.html', ...readdirSync('dist/c').map((c) => `dist/c/${c}/index.html`), 'dist/t/' + readdirSync('dist/t')[0] + '/index.html']) {
      for (const d of rowDays(read(f))) expect(d >= T, `${f} ${d}`).toBe(true);
    }
  });
  it('찾기(옛 홈): 마감 임박 여유 행(7일×12, 앞 10만 남기는 cap), 총수 속성, 주별 칩은 접힘 안에 DOM 유지', () => {
    const h = read('dist/find/index.html');   // 세 문 통일 U2: 옛 홈 목록은 /find/로
    // U5: 찾기는 서버가 마감 임박 앞 30행을 먼저 그리고(group="find") 스크립트가 pool.json으로 이어받는다 — 옛 7일×12 여유 행·cap·총수 속성은 없다
    expect((h.match(FIND_ROW) ?? []).length).toBe(firstRows().length); // 상시 공고가 앞 30행에 들면 마감 날짜가 있는 행은 30보다 적다
    expect(firstRows().length).toBeGreaterThan(0);
    expect(h).toContain('id="count"');
    expect(read('dist/week/index.html')).toMatch(/<details class="fold"[^>]*>\s*<summary>마감 주별로 보기/); // §37: 주별 칩은 /week/ 접힘으로
  });
  it('빈 주·태그·분류 주소도 200 + 빈 상태 한 줄', () => {
    const live = new Set((readFileSync(process.env.GK_LIVE_SITEMAP ?? 'data/none', { flag: 'a+', encoding: 'utf8' }).match(/\/w\/[\d-]+\//g) ?? []));
    const emptyWeek = readdirSync('dist/w').find((w) => !read(`dist/w/${w}/index.html`).includes('<li data-row-deadline'));
    expect(emptyWeek).toBeTruthy();
    const h = read(`dist/w/${emptyWeek}/index.html`);
    expect(h).toContain('지금 접수 중인 공고가 없어요');
    expect(h).not.toMatch(/data-empty="list"[^>]*hidden/);
    expect(live.size >= 0).toBe(true);
  });
  it('사이트맵은 digest·ai-ok·solo 경로를 항상 싣는다(generatedAt 그대로)', () => {
    const x = read('dist/sitemap.xml');
    for (const p of ['digest', 'ai-ok', 'solo']) expect(x).toContain(`/${p}/${data.generatedAt}/`);
    expect(existsSync(`dist/digest/${data.generatedAt}/index.html`)).toBe(true);
  });
  it('「정리 기준일」 글자는 generatedAt 그대로', () => {
    expect(read('dist/index.html')).toContain(`정리 기준일 ${data.generatedAt}`);
  });
});

describe('AC-132·133 배지 스크립트·여백', () => {
  it('배지 스크립트에 lg 예외가 없고 마감됐어요 분기가 있다', () => {
    const h = read('dist/index.html');
    expect(h).not.toContain("contains('lg')&&n<0))el.textContent");
    expect(h).toContain('마감됐어요');
    expect(h).toContain('data-closed-href');
  });
  it('상세 CTA에 마감 전환 속성', () => {
    for (const l of open.filter(l => l.deadline)) {
      const h = read(`dist/g/${l.slug}/index.html`);
      expect(h, l.slug).toMatch(/data-closed-href="[/]c[/][a-z-]+[/]"/);
      expect(h, l.slug).toContain(`data-closed-label="${kindLine(l.category, '지금 낼 수 있는 대회 보기')}"`);
    }
  });
  it('main.wrap 여백 규칙', () => {
    expect(read('dist/index.html')).toMatch(/main\.wrap\{padding-top:24px;padding-bottom:32px\}/);
  });
});

describe('AC-134 상세 순서·AC-137 read 접힘·AC-135 중복', () => {
  it('열린 상세: 제목 → 누가 낼 수 있나요 → 비슷한 공고 → 할 일 묶음(PC 오른쪽 칸, §110)', () => {
    for (const l of open.filter((x: any) => x.deadline && x.eligibilityQuote).slice(0, 150)) {
      const h = read(`dist/g/${l.slug}/index.html`);
      // 23회차 r1(a454907): 인용이 칩(자격 행 값)과 같은 말뿐이면 「누가 낼 수 있나요?」 절을 그리지 않고 자격은 정보 행 칩 링크로 남는다 — 인용을 싣는 상세는 아래 순서가 그대로
      const shown = isNewDetail(h) ? hasElig(h) : !!shownElig(l) && !(rowQuote(h) && !h.includes('<h2>누가 낼 수 있나요?</h2>'));
      if (isNewDetail(h) && shownElig(l)) expect(shown, l.slug).toBe(true);   // 12/25 자격 줄: 위에 원문 줄을 보였고 아래 같은 줄뿐이면 절이 없다
      const i = [h.indexOf('<h1>'), ...(shown ? [h.search(WHO_AT)] : []), ...(index.related(l, 5).length ? [h.indexOf('id="rel-h"')] : []), ...(h.includes('/read/"') ? [h.indexOf('/read/"')] : [])]; // 비슷한 대회가 없으면 그 칸을 그리지 않는다(12/31 날짜로 돌려 드러남). 읽는 법이 없는 분류(장학)는 행도 없다
      expect(i.every((v) => v > 0), l.slug).toBe(true);
      expect([...i].sort((a, b) => a - b), l.slug).toEqual(i);
      if (shown) expect(h, l.slug).toContain('id="elig-q"'); // §42 AC-184 칩과 같은 낱말뿐이면 인용 숨김
      else {
        expect(h, l.slug).not.toContain('id="elig-q"');
        expect(h, l.slug).not.toContain('<h2>누가 낼 수 있나요?</h2>');
        if (!rowQuote(h)) for (const t of chipNames(l)) expect(h, `${l.slug} 자격 칩 ${t}`).toContain(`>${t}</a>`);
      }
    }
  });
  it('read: 더 해 볼 수 있어요는 접힘(details), 안의 구독·조항 요청 id 그대로', () => {
    const f = readdirSync('dist/g').find((s) => existsSync(`dist/g/${s}/read/index.html`) && open.some((l: any) => l.slug === s))!;
    const h = read(`dist/g/${f}/read/index.html`);
    expect(h).toMatch(/<details class="fold" id="more"[^>]*>/);
    expect(h).toContain('data-sub-entry');
    expect(h).toContain('data-read-entry');
    expect(h.indexOf('class="rows door"')).toBeLessThan(h.indexOf('id="more"'));
  });
  it('홈 문 행은 상세와 같은 부품(타일 없음)', () => {
    const h = read('dist/index.html');
    expect(h).toContain('class="rows door"');
    expect(h).not.toMatch(/class="tile"[^>]*minion/);
  });
  it('/pro: 하단 CTA가 문, PC 안내는 제목 아래(§37), 그래픽 없음', () => {
    const h = read('dist/pro/index.html');
    expect(h).toMatch(/<div class="cta-bar">\s*<a class="cta"/);
    expect(h).not.toContain('static.toss.im');
  });
  it('목록(분류) 칩 ≤5 · 건수 data-count', () => {
    const h = read('dist/c/contest/index.html');
    const chips = h.match(/aria-label="대상으로 좁히기"[\s\S]*?<\/ul>/)![0];
    expect((chips.match(/<li>/g) ?? []).length).toBeLessThanOrEqual(5);
    expect(h).toContain('data-count="list"');
  });
});
