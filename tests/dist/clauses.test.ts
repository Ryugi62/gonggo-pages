import { siteData } from './_data.ts';
import { describe, it, expect } from 'vitest';
import { dedupeSameTitle } from '../../src/domain/topic.ts';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen as isOpenAt } from '../../src/domain/freshness.ts';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { clausePreview, clauseCollections, withBodyAi } from '../../src/domain/clausePreview.ts';
import { shownBodies } from '../../src/adapters/bodyStore.ts';
import { applyAiBan, listRows } from '@gonggokok/core';
import { findForbidden } from '../../src/domain/privacy.ts';

// AC-70·71 (SPEC §19) — AWS 빌드 여부는 pro 링크로 판별
const data = siteData();
const kit = JSON.parse(readFileSync('data/kit.json', 'utf8')), bodies = shownBodies();
const lines = (url: string) => bodies.get(url)?.lines ?? [];
const ls = listRows(dedupeSameTitle(applyAiBan(data.listings as any[], kit).map((l) => withBodyAi(l, lines(l.url))).filter((l) => isOpenAt(l, buildDay(), buildTime()))) as any, buildDay()) as any[]; // §37: 공개 목록은 중복 한 줄 // 목록·모음은 열린 공고만(SPEC §31)
const aws = existsSync('dist/pro/index.html');
const page = (slug: string) => readFileSync(`dist/g/${slug}/index.html`, 'utf8');

describe('AC-70 상세 미리보기', () => {
  const withP = ls.filter((l) => clausePreview(l));
  it('미리보기 회색 줄은 상세에서 뺐다(11/22 검수: 회색 상자·반복) — 조항 판독 섹션이 같은 내용, Pro 입구는 하단 묶음 1곳', () => {
    // 근거 있는 공고는 마감이 지나면 목록에서 빠진다 — 열린 공고 중 0건인 날(12/21)도 있다. 허위로 채우지 않는 게 약속이라 0이면 확인할 대상이 없다.
    for (const l of withP.slice(0, 300)) {
      const h = page(l.slug);
      expect(h.length).toBeLessThan(40 * 1024);
      expect(h, l.slug).not.toContain('class="clause-preview"');
      expect((h.match(/href="\/pro\/\?from=g"/g) ?? []).length, l.slug).toBe(0); // SPEC §32: Pro 입구는 읽는 법 화면 묶음으로 이동
    }
  });
});

describe('AC-71 모음 페이지', () => {
  const k = clauseCollections(ls, { ban: (slug) => kit[slug]?.aiBanQuote, body: lines });
  const sm = readFileSync('dist/sitemap.xml', 'utf8');
  for (const [path, n] of [['ai', k.ai.allowed.length + k.ai.forbidden.length], ['duplicate', k.duplicate.allow.length + k.duplicate.limit.length]] as const) {
    it(`/clauses/${path}/ 항목 ${n}건·판독 날짜·sitemap`, () => {
      const h = readFileSync(`dist/clauses/${path}/index.html`, 'utf8');
      expect((h.match(/<q>/g) ?? []).length).toBe(n);
      expect(h).toContain(`${data.generatedAt} 판독`);
      expect(sm).toContain(`/clauses/${path}/`);
      expect(findForbidden(h.replace(/<[^>]+>/g, ' '))).toEqual([]);
      expect(h).not.toMatch(/모든 공고|합격 보장|대신 판단/);
    });
  }
});

// AC-128-5 — 모음과 목록 표시가 어긋나면(12/29: 목록 금지 44, 모음 0) 여기서 걸린다. 셈 함수가 아니라 완성된 쪽끼리 견준다
describe('AC-128-5 모음 = 목록 표시', () => {
  const marked = (word: string) => new Set(readdirSync('dist/c', { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(`dist/c/${d.name}/index.html`)).flatMap((d) =>
    readFileSync(`dist/c/${d.name}/index.html`, 'utf8').split(/(?=<a [^>]*href="\/g\/)/).filter((x) => x.split('</a>')[0]!.includes(word)).map((x) => /href="\/g\/([^/"]+)\//.exec(x)![1]!)));
  const h = readFileSync('dist/clauses/ai/index.html', 'utf8'), at = h.indexOf('aria-label="AI 사용 금지"');
  const slugs = (x: string) => new Set([...x.matchAll(/<a href="\/g\/([^/"]+)\/"/g)].map((m) => m[1]!));
  it('금지', () => expect([...slugs(h.slice(at))].sort()).toEqual([...marked('AI 사용 금지')].sort()));
  it('허용', () => expect([...slugs(h.slice(h.indexOf('aria-label="AI 사용 허용"'), at))].sort()).toEqual([...marked('AI 사용 가능')].sort()));
});

// AC-73 (SPEC §20) 주간 마감 임박 요약 글
import { weeklyDigest } from '../../src/application/weeklyDigest.ts';
describe('AC-73 digest', () => {
  const d = weeklyDigest(listRows(ls as any, buildDay()) as any, buildDay()); // 화면(site/data.ts)과 같은 길: core listRows를 거친 목록 — 안 거치면 매일 공급으로 늘어난 행에서 어긋난다(§60)
  it('항목 수·링크·sitemap·금지 토큰', () => {
    const h = readFileSync(`dist/digest/${data.generatedAt}/index.html`, 'utf8');
    expect((h.match(/<li style="margin:16px 0">/g) ?? []).length).toBe(d.length);
    if (d.length === 0) expect(h).toContain('접수 중인 공고가 없어요'); // 상금 있는 대학생·청년 공고가 열흘 안에 없으면 빈 안내(§60 공급 뒤에도 있을 수 있다)
    for (const l of d) { expect(h).toContain(`/g/${l.slug}/`); expect(h).toContain('원문 공고 보기'); }
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(`/digest/${data.generatedAt}/`);
    expect(findForbidden(h.replace(/<[^>]+>/g, ' '))).toEqual([]);
    expect((h.match(/href="\/pro\/\?from=week"/g) ?? []).length).toBe(0) // SPEC §33: /pro 입구 폐지;
  });
});

// AC-81 (SPEC §22) AI 활용 허용 · 마감 임박 목록
import { aiOkList } from '../../src/application/aiOkList.ts';
describe('AC-81 ai-ok', () => {
  const r = aiOkList(ls as any, buildDay());
  it('항목 수·링크·인용·sitemap·금지 토큰·/pro 입구', () => {
    const h = readFileSync(`dist/ai-ok/${data.generatedAt}/index.html`, 'utf8');
    // 0건인 날도 있다(데이터 상태) — 그날은 빈 상태 한 줄(day2 「빈 상태」·§38 사이트맵 상시 싣기와 같은 규칙)
    if (r.length === 0) expect(h).toContain('지금 접수 중인 공고가 없어요');
    expect((h.match(/<li style="margin:16px 0">/g) ?? []).length).toBe(r.length);
    for (const x of r) { expect(h).toContain(`/g/${x.listing.slug}/`); expect(h).toContain('원문 공고 보기'); }
    expect((h.match(/<q>/g) ?? []).length).toBe(r.length);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(`/ai-ok/${data.generatedAt}/`);
    expect(findForbidden(h.replace(/<[^>]+>/g, ' '))).toEqual([]);
    expect((h.match(/href="\/pro\/\?from=ai-ok"/g) ?? []).length).toBe(0) // SPEC §33: /pro 입구 폐지;
  });
});

// AC-84 (SPEC §23) 1인 참가 가능 · 11월 마감 목록
import { soloList, SOLO_MIN } from '../../src/application/soloList.ts';
describe('AC-84 solo', () => {
  const all = soloList(ls as any, buildDay(), lines);
  const r = all.length >= SOLO_MIN ? all : []; // 화면과 같은 규칙: 3건 미만이면 목록을 싣지 않는다(data.ts solo, SPEC §23). 12/24 남은 건수가 2라 날만 지나도 깨졌다
  it('항목 수·링크·인용·sitemap·금지 토큰·/pro 입구', () => {
    const h = readFileSync(`dist/solo/${data.generatedAt}/index.html`, 'utf8');
    expect((h.match(/<li style="margin:16px 0">/g) ?? []).length).toBe(r.length);
    for (const x of r) { expect(h).toContain(`/g/${x.listing.slug}/`); expect(h).toContain('원문 공고 보기'); }
    expect((h.match(/<q>/g) ?? []).length).toBe(r.length);
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain(`/solo/${data.generatedAt}/`);
    expect(findForbidden(h.replace(/<[^>]+>/g, ' '))).toEqual([]);
    expect((h.match(/href="\/pro\/\?from=solo"/g) ?? []).length).toBe(0) // SPEC §33: /pro 입구 폐지;
  });
});
