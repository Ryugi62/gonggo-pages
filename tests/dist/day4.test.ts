import { kindLine } from '@gonggokok/core';
import { siteData } from './_data.ts';
import { supplyFloor } from '../_supplyFloor.ts';
import { weeks } from '../../src/adapters/site/data.ts';
import { describe, it, expect } from 'vitest';
import { onScreen, shownElig, audienceOf, chipNames, rowQuote, hasElig, isNewDetail, WHO_AT } from './_screen.ts';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen } from '../../src/domain/freshness.ts';
import { eligibilityText } from '../../src/domain/displayText.ts';

// SPEC §36 — dist 전수
const T = buildDay(), NOW = buildTime();
const read = (f: string) => readFileSync(f, 'utf8');
const data = siteData();
data.listings = onScreen(data.listings);
const open = data.listings.filter((l: any) => isOpen(l, T, NOW) && existsSync(`dist/g/${l.slug}/index.html`));
const text = (h: string) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

describe('AC-150 00:00 = 시각 없음', () => {
  it('00:00 공고는 오늘이어도 열림: 오늘과 준비 단추, 시각 속성 없음', () => {
    for (const z of open.filter(l => l.deadline === T && l.deadlineTime === '00:00')) {
      const h = read(`dist/g/${z.slug}/index.html`);
      const hero = h.match(/<div class="pn-d"[^>]*>.*?<[\/]header>/s)?.[0] ?? '';
      expect(hero, z.slug).not.toContain('data-deadline-time');
      expect(hero, z.slug).toContain(`data-deadline="${T}" data-left>오늘</small>`);
      expect(h, z.slug).toMatch(new RegExp(`class="cta"[^>]*>${kindLine(z.category, '이 대회로 ')}`));
    }
  });
  it('모든 00:00 행·배지에 시각 속성이 없다', () => {
    const z = data.listings.filter((l: any) => l.deadlineTime === '00:00' && existsSync(`dist/g/${l.slug}/index.html`));
    for (const l of z) expect(read(`dist/g/${l.slug}/index.html`), l.slug).not.toContain('data-deadline-time="00:00"');
  });
});

describe('AC-151 자격 줄·대체·안내', () => {
  it('번호 마커가 있는 인용은 줄 span 2개 이상, ** 없음', () => {
    const q = open.filter((l: any) => l.eligibilityQuote && /\s2\)\s/.test(l.eligibilityQuote));
    supplyFloor('번호가 붙은 자격 글이 있는 열린 공고', q.length, 1);
    for (const l of q) { const h = read(`dist/g/${l.slug}/index.html`); expect(isNewDetail(h) ? (/<div id="elig-q">([\s\S]*?)<\/div>/.exec(h)?.[1]!.match(/<p>/g) ?? []).length : (h.match(/class="ql"/g) ?? []).length, l.slug).toBeGreaterThanOrEqual(2); }
    for (const l of open.filter((x: any) => x.eligibilityQuote?.includes('**')).slice(0, 10)) expect(text(/<(blockquote|div) id="elig-q"[\s\S]*?<\/\1>/.exec(read(`dist/g/${l.slug}/index.html`))![0]), l.slug).not.toContain('**');
  });
  it('인용이 없고 ELIGIBILITY 조항이 있으면 그 문장이 자격 자리, 문장도 칩도 없으면 절 전체가 없다(§37 AC-160)', () => {
    const viaClause = open.filter((l: any) => !l.eligibilityQuote && eligibilityText(l)); // 표본이 아니라 전부 본다
    supplyFloor('자격 칸 대신 조항 글을 쓰는 열린 공고', viaClause.filter((l: any) => !!shownElig(l)).length, 1);
    // 23회차 r1(a454907): 조항 문장이 칩과 같은 말뿐이면 인용 절 없이 정보 행 「자격」 칩 링크로 남는다(eligQuoteShown 한 곳) — 그 밖엔 elig-q 그대로
    for (const l of viaClause) {
      const h = read(`dist/g/${l.slug}/index.html`);
      if (isNewDetail(h) ? hasElig(h) || shownElig(l) : shownElig(l) && !(rowQuote(h) && !h.includes('<h2>누가 낼 수 있나요?</h2>'))) expect(h, l.slug).toContain('id="elig-q"');
      else { expect(h, l.slug).not.toContain('id="elig-q"'); if (!rowQuote(h)) for (const t of chipNames(l)) expect(h, `${l.slug} 자격 칩 ${t}`).toContain(`>${t}</a>`); }
      expect(h, l.slug).not.toContain('자격 문장을 따로 정리하지 못했어요');
    }
    const none = open.filter((l: any) => !eligibilityText(l) && l.tags.length === 0);
    supplyFloor('자격 글도 표시도 없는 열린 공고', none.length, 1);
    for (const l of none) { const h = read(`dist/g/${l.slug}/index.html`); if (!hasElig(h) && !chipNames(l).length) expect(h, l.slug).not.toMatch(WHO_AT); expect(text(h), l.slug).not.toContain('자격을 확인해 주세요'); }
    const chipsOnly = open.filter((l: any) => !eligibilityText(l) && l.tags.length > 0).slice(0, 10);
    // 칩만 있는 상세: 23회차 r1부터 자격은 정보 행 「자격」의 칩 링크(절 제목 없음) — 값이 비지 않게 칩이 남는다
    for (const l of chipsOnly) { const h = read(`dist/g/${l.slug}/index.html`); if (hasElig(h)) continue; /* 공고 내용의 자격 묶음을 옮긴 쪽(§112) */ if (!rowQuote(h)) for (const t of chipNames(l)) expect(h, `${l.slug} 자격 칩 ${t}`).toContain(`>${t}</a>`); expect(text(h), l.slug).not.toContain('자격을 확인해 주세요'); }
  });
});

describe('AC-152·155 고정 바·read', () => {
  it('read: 마감이면 비슷한 공고가 읽는 법 본문 뒤, 폼 열림 시 고정 CTA 감춤·초점 파랑', () => {
    const c = data.listings.find((l: any) => !isOpen(l, T, NOW) && l.deadline && existsSync(`dist/g/${l.slug}/read/index.html`));
    const h = read(`dist/g/${c.slug}/read/index.html`);
    expect(h.indexOf('class="rd-closed"')).toBeGreaterThan(h.indexOf('class="rc"'));
    expect(h).toContain('form-open');
    expect(h).toMatch(/focus-visible\{outline:2px solid var\(--brand\)/);
  });
});

describe('AC-153·154·156·157 간격·홈·칩·중복', () => {
  it('첫 보이는 행·제목 간격 CSS', () => {
    const h = read('dist/index.html');
    expect(h).toMatch(/li\[data-top\] \.row\{border-top:0\}/);
    expect(h).toMatch(/h2\s?\+\s?\.rows/);
  });
  it('찾기(옛 홈, §37 AC-161): 마감 임박 5행+전체 보기, 숫자 없는 분류·대상, 캘린더·주별 칩은 /week/로', () => {
    const h = read('dist/find/index.html');   // 세 문 통일 U2
    expect(h).toContain('id="list-wrap"'); // U5: 마감 임박 순서가 기본 목록(「모두 보기」 행은 칩·순서 토글로 대신)
    expect(h).not.toContain('구독 주소');
    expect((h.match(/href="\/w\/[\d-]+\/"/g) ?? []).length).toBe(0); // 주별 칩은 없다
    expect(text(h.slice(h.indexOf('분류별로 보기'), h.indexOf('주별로 보기 · 캘린더'))).trim()).not.toMatch(/\d/); // 타일·칩에 낡을 수 있는 숫자 없음
    const w = read('dist/week/index.html');
    expect(w).toMatch(/\d{4}년 \d+월 \d+일 ~/);
    expect(new Set(w.match(/\/w\/[\d-]+\//g) ?? [])).toEqual(new Set(weeks.map((x) => `/w/${x}/`)));
    expect(w).toContain("data-copy-addr"); // §47 AC-213 구독 주소는 펼침 대신 따로 한 줄 + 주소 복사
    expect(w).toContain('/intent/cal/sub/all');
  });
  it('칩: 숫자 없음, 0건 칩 숨김, 0건 안내 버튼 markup', () => {
    const h = read('dist/c/contest/index.html');
    expect(h).toMatch(/data-tag="[^"]+" aria-pressed="false">[^<\d]+<\/a>/);
    expect(h).not.toMatch(/data-chip[^>]*>[^<]*\b0<\/a>/);
    expect(h).toContain('data-empty-filter');
    expect(h).toContain('data-clear');
    expect(h).toContain('data-total-open');
  });
  it('목록(분류·대상·주)에 제목·마감이 같은 행이 없다, 상세 주소는 그대로', () => {
    for (const f of ['dist/c/contest/index.html', 'dist/c/support/index.html', 'dist/t/student/index.html']) {
      const bySlug = new Map(data.listings.map((l: any) => [l.slug, l]));
      const keys = [...read(f).matchAll(/<li data-row-deadline="([^"]+)"[^>]*>\s*<a class="row" href="\/g\/([^"/]+)\/"/g)].map((m) => { const l = bySlug.get(m[2]) as any; return `${l.name.replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase()}|${m[1]}|${l.url.match(/bizinfo\.go\.kr\/.*[?&]pblancId=([A-Z0-9_]+)/)?.[1] ?? ''}`; }); // 표시 제목이 아니라 원래 이름 기준, 기업마당은 글 번호까지(수행기관마다 따로 받는 글, 12/26)
      expect(new Set(keys).size, f).toBe(keys.length);
    }
    // 12/26: 스탭스 글(띄어쓰기 다름)에 접혀 사라지던 국제커리어 전국 글이 지원사업 목록에 따로 있다
    const sup = read('dist/c/support/index.html');
    if (data.listings.some((l: any) => l.slug === '2026-972772cd' && open.includes(l))) expect(sup).toContain('href="/g/2026-972772cd/"');
    const dup = open.filter((l: any) => data.listings.some((x: any) => x !== l && x.deadline === l.deadline && x.name === l.name));
    for (const l of dup.slice(0, 20)) expect(existsSync(`dist/g/${l.slug}/index.html`), l.slug).toBe(true);
  });
});

describe('AC-158 글', () => {
  it('/pro: 한 문장·행 하나·설명 3행 없음, check에 개 단위 없음', () => {
    const h = read('dist/pro/index.html');
    expect(text(h)).toContain('공고콕은 모두 무료예요');
    expect(h).not.toContain('app-fact');
    expect(text(read('dist/check/index.html'))).not.toMatch(/\d개/);
  });
});
