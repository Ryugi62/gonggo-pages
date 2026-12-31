import { siteData } from './_data.ts';
import { supplyFloor } from '../_supplyFloor.ts';
import { describe, it, expect } from 'vitest';
import { isAudition } from '../../src/domain/topic.ts';
import { policyNotice } from '../../src/domain/youthPolicy.ts';
import { ctaFor, kindLine } from '@gonggokok/core';
import { DRAFT_ON } from '../../src/application/draftFlow.ts';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen as isOpenAt } from '../../src/domain/freshness.ts';
import { shownBodies } from '../../src/adapters/bodyStore.ts';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { isOpen, quoteDeadlineTime } from '../../src/domain/freshness.ts';

// SPEC §31 — 11/22 2회차 검수(r1 61·r2 58·r3 57, 3/3 겹침) 고정: 마감 흐름·상세 정리·돌아가기·시각·동의 문구
const file = siteData() as { generatedAt: string; listings: any[] };
const T = buildDay(); // SPEC §34: 열림 판정 기준일 = 빌드 날
const by = new Map(file.listings.map((l) => [l.slug, l]));
const bodies = shownBodies();
const html = (s: string) => readFileSync(`dist/g/${s}/index.html`, 'utf8');
// U5: 첫 화면 판정 아래 「원문 한 줄 근거」(fit-quote, ≤46자 발췌)는 본문 반복 검사에서 뺀다 — 아래 「누가 낼 수 있나요?」 인용 전문은 FAQ·SEO 때문에 그대로 둔다(발췌 ≤46자 + 전문)
const body = (h: string) => h.slice(h.indexOf('<body')).replace(/<style[\s\S]*?<\/style>/g, '').replace(/<script[\s\S]*?<\/script>/g, '').replace(/<p class="fit-quote"[^>]*>[\s\S]*?<\/p>/g, '');
const slugs = readdirSync('dist/g').filter((s) => existsSync(`dist/g/${s}/index.html`)).sort();
const closed = slugs.filter((s) => by.get(s)?.deadline && !isOpenAt(by.get(s), T, buildTime()));
const open = slugs.filter((s) => by.get(s) && isOpen(by.get(s), T, buildTime()));
const pick = (a: string[], _n?: number) => a; // 전수. 몇 쪽만 뽑아 보면 그날 뽑힌 공고에 따라 회차가 멈춘다(12/31 오디션)

describe('데이터 — dist 상세가 병합 목록 전부(소멸 0)이고 정리 기준일이 오늘', () => {
  it('상세 페이지 수 = 목록 수, 기준일 = generatedAt', () => {
    expect(slugs.length).toBe(file.listings.length);
    expect(file.generatedAt > '2026-11-19').toBe(true);
    expect(html(slugs[0])).toContain(`정리 기준일 ${file.generatedAt}`);
  });
  it('목록·sitemap·llms는 열린 공고만 센다(SPEC §53 — 마감 상세는 sitemap에서도 뺀다)', () => {
    const idx = readFileSync('dist/index.html', 'utf8');
    expect(idx).not.toContain('11월 2일(월) 마감');
    const sm = readFileSync('dist/sitemap.xml', 'utf8');
    // §59(12/12) 뒤 사이트맵은 열린 공고 중 색인 가치 있는 것만 — 그래서 「열린 수와 같다」가 아니라 「열린 것만·0보다 많다」(§53 뜻 그대로)
    const locs = [...sm.matchAll(/<loc>[^<]*\/g\/([^/<]+)\/<\/loc>/g)].map((m) => m[1]);
    expect(locs.length).toBeGreaterThan(0);
    expect(locs.length).toBeLessThanOrEqual(file.listings.length - closed.length);
    for (const s of locs) expect(isOpen(by.get(s), T, buildTime()), s).toBe(true);
  });
});

describe('막힘 ① 마감 공고 — 막다른 길 없음', () => {
  it('마감 상세는 전수 「마감됐어요」 + 열린 비슷한 공고 3건(전부 열림)', () => {
    expect(closed.length).toBeGreaterThan(500);
    for (const s of closed) {
      const h = html(s);
      expect(h, s).toContain('마감됐어요');
      const sec = h.slice(h.indexOf('id="rel-h"'));
      const rows = [...sec.slice(0, sec.indexOf('</ul>') > 0 ? sec.indexOf('</ul>') : 3000).matchAll(/href="\/g\/([^/"]+)\/"/g)].map((m) => m[1]);
      expect(rows.length, s).toBeLessThanOrEqual(3); // §37 AC-167: 같은 분야만이라 모자라면 채우지 않는다
      for (const r of rows) expect(isOpen(by.get(r), T), `${s} → ${r}`).toBe(true);
    }
  });
  it('마감 상세: 하단 고정 버튼 「지금 낼 수 있는 공고 보기」, 캘린더·3일 전 알림·원문 CTA 없음', () => {
    for (const s of pick(closed, 40)) {
      const h = html(s);
      const bar = h.slice(h.indexOf('class="cta-bar"'), h.indexOf('class="cta-bar"') + 2000);
      expect(bar, s).toMatch(/접수 중인 (공모전|해커톤|지원사업|장학|대외활동) [\d,]+건 보기/); // 12/15 3차 검수: 도착지(분류 목록) 그대로 말한다
      expect(bar, s).toMatch(/href="\/(c\/[^"]*\/)?"/);
      expect(bar, s).not.toContain('원문 공고 보기');
      expect(h, s).not.toContain('/cal/g/');
      expect(h, s).not.toContain('id="cal-note"');
      expect(h, s).not.toContain('마감 3일 전');
      expect(h, s).not.toContain('내 캘린더에 마감 넣기');
    }
  });
  it('마감 상세: 비슷한 공고가 읽는 법 행·조항 판독보다 위(첫 화면)', () => {
    for (const s of pick(closed, 40)) {
      const h = html(s);
      const rel = h.indexOf('id="rel-h"');
      expect(rel, s).toBeGreaterThan(0);
      if (h.includes('/read/')) expect(h.indexOf('class="rows door"'), s).toBeGreaterThan(rel); // §35: 문+읽는 법 한 묶음
      if (h.includes('id="clauses"')) expect(h.indexOf('id="clauses"'), s).toBeGreaterThan(rel);
    }
  });
  const catOf = new Map((JSON.parse(readFileSync('dist/app-data/catalog.json', 'utf8')) as { slug: string; category: never }[]).map((x) => [x.slug, x.category]));   // §91
  it('열린 상세: 주 버튼은 ctaFor(화면과 같은 글자), 원문은 글자 링크, 비슷한 공고는 열린 것만', () => {
    for (const s of pick(open, 40)) {
      const h = html(s);
      const bar = h.slice(h.indexOf('class="cta-bar"'), h.indexOf('class="cta-bar"') + 2000);
      // 화면과 같은 함수 ctaFor — AI 사용 규정(원문 AI 금지 반영 applyAiBan 뒤 값)에 따라 「초안 만들기」/「준비 시작하기」 중 하나
      if (isAudition(by.get(s))) expect(bar, s).toContain('>공고 원문 보기</a>'); // 준비할 서류가 없는 오디션은 바로 원문으로(12/30)
      else expect(['ALLOWED', 'UNSTATED', 'FORBIDDEN'].map((a) => ctaFor(a as never, DRAFT_ON)).some((t) => bar.includes(kindLine(catOf.get(s)!, t))), s).toBe(true);
      expect(h, s).toContain('공고 원문 보기');
      const sec = h.slice(h.indexOf('id="rel-h"'));
      const rows = [...sec.slice(0, sec.indexOf('</ul>')).matchAll(/href="\/g\/([^/"]+)\/"/g)].map((m) => m[1]);
      for (const r of rows) expect(isOpen(by.get(r), T), `${s} → ${r}`).toBe(true);
    }
  });
});

describe('막힘 ② 상세 정리 — 중복 제거·회색 상자·행', () => {
  const sample = pick(slugs, 60);
  it('「한눈에 보기」 섹션 없음, 회색 카드(.card) 없음, 비슷한 공고는 .row 목록(.item 카드 아님)', () => {
    for (const s of sample) {
      const b = body(html(s));
      expect(b, s).not.toContain('한눈에 보기');
      expect(b, s).not.toContain('class="card"');
      const sec = b.slice(b.indexOf('id="rel-h"'), b.indexOf('id="rel-h"') + 3000);
      expect(sec, s).not.toContain('class="item"');
      expect(sec, s).toContain('class="row nr"');   // §110 줄은 날짜와 남은 날
    }
  });
  it('같은 문구 반복 없음: AI 규정·「그대로 옮겼어요」 ≤1, 자격 인용을 조항에서 되풀이하지 않음', () => {
    for (const s of slugs) { // 전수 — 표본이면 날마다 다른 공고가 걸려 문제를 늦게 안다(12/22)
      const b = body(html(s)).replace(/ data-quote="[^"]*"/g, '').replace(/<section aria-labelledby="rel-h"[\s\S]*?<\/section>/g, '');   // 이어 보기 줄은 다른 공고의 자격이다(같은 사업의 형제 공고면 글이 같다). 고르면 보일 자격 원문(§110)은 아직 안 보이는 글
      expect((b.match(/AI 사용 규정을 찾지 못했/g) ?? []).length, s).toBeLessThanOrEqual(1);
      expect((b.match(/그대로 옮겼어요/g) ?? []).length, s).toBeLessThanOrEqual(1);
      const l = by.get(s);
      if (l.eligibilityQuote && l.eligibilityQuote.length >= 20) {
        const q = l.eligibilityQuote.replace(/…$/, '').slice(0, 80); // 40자면 앞이 같은 다른 문장(「open to enrolled undergraduate … of Economics」)까지 센다
        const inSentence = (bodies.get(l.url)?.lines ?? []).filter((x) => x.includes(q) && x.replace(q, '').trim().length >= 10).length; // 「… 재직자 대상으로 무료교육 참여자를 모집합니다」처럼 소개 문장 속에 든 것은 되풀이가 아니다(12/25)
        expect(b.split(q).length - 1, s).toBeLessThanOrEqual(1 + inSentence); // 본문에 자격 원문은 한 번
      }
    }
  });
  it('제목을 되풀이하는 리드 문장 없음, 상세 첫 화면 순서: 제목 → 마감 → 자격 → 읽는 법', () => {
    for (const s of pick(open.filter((x) => html(x).includes('/read/')), 40)) {
      const h = body(html(s));
      expect(h, s).not.toContain('class="lead"');
      const i = [h.indexOf('<h1'), h.indexOf('class="hero-d"'), h.indexOf('누가 낼 수 있나요?'), h.indexOf('class="rows door"')].filter((v) => v >= 0); // §35 문+읽는 법 한 묶음, §37 자격 절은 없을 수 있다
      expect([...i].sort((a, b) => a - b), s).toEqual(i);
    }
  });
  it('캘린더 두 링크는 읽는 법 화면 맨 아래 묶음(SPEC §32), 열린 공고에만 — 상세엔 마감 줄 밑 단추 하나(§72)', () => {
    const s = open.find((x) => existsSync(`dist/g/${x}/read/index.html`) && readFileSync(`dist/g/${x}/read/index.html`, 'utf8').includes('/cal/g/'))!;
    expect(s).toBeTruthy();
    const h = body(readFileSync(`dist/g/${s}/read/index.html`, 'utf8'));
    expect(h.indexOf('/cal/g/')).toBeGreaterThan(h.indexOf('id="more-h"'));
    expect(h).toContain('id="cal-note"');
    expect(html(s).match(/id="cal-add"/g)).toHaveLength(1); expect(html(s)).not.toContain('href="/cal/g/');
  });
  it('설명 열기(조항 판독)는 셰브런 행', () => {
    // 조항 칸이 있는 공고에만 접이식이 그려진다 — 정렬상 첫 공고가 조항 없는 글이어도(12/07 데이터) 접이식이 있는 열린 공고 5건을 전부 센다
    const withFold = readdirSync('dist/g').filter((s) => existsSync(`dist/g/${s}/index.html`)).map(html).filter((h) => h.includes('<details id="clauses">'));   // 열린 공고는 접지 않고 「내기 전에 확인하세요」(§112), 접는 칸은 마감된 쪽에
    for (const h of open.map(html)) expect(h.includes('<details id="clauses">') && h.includes('id="can"')).toBe(false);
    supplyFloor('조항 접이식이 있는 마감 공고', withFold.length, 5);
    for (const h of pick(withFold.map((_, i) => String(i)), 5).map((i) => withFold[Number(i)])) expect(h).toMatch(/<summary>[^<]*<svg class="go"/);
  });
});

describe('막힘 ③ 읽는 법 화면 — 돌아가기·공고별 한 줄', () => {
  const rs = slugs.filter((s) => existsSync(`dist/g/${s}/read/index.html`));
  it('돌아가기는 history.back(상세에서 온 경우), 직접 진입은 링크', () => {
    for (const s of pick(rs, 20)) {
      const h = readFileSync(`dist/g/${s}/read/index.html`, 'utf8');
      expect(h, s).toContain('data-back');
      expect(h, s).toContain('history.back()');
      expect(h, s).toContain(`href="/g/${s}/"`);
    }
  });
  it('4칸 모두 「이 공고」 한 줄, 체크 아이콘 없음, 「이 공고 한눈에」 섹션 없음', () => {
    // 마감 줄은 개인 신청이 확인 안 된 청년 정책(policyNotice)에만 없다 — 표본으로 보면 날마다 뽑히는 공고가 달라 숨으니 전부 센다(12/29 회차가 ai-dad84e20에서 멈춤)
    for (const s of rs) {
      const h = readFileSync(`dist/g/${s}/read/index.html`, 'utf8');
      const last = h.slice(h.lastIndexOf('<div class="rc-row">'), h.indexOf('</section>', h.lastIndexOf('<div class="rc-row">')));
      expect(last.includes('class="rc-fact"'), s).toBe(!policyNotice(by.get(s)));
      expect(h, s).not.toContain('ck-ic');
      expect(h, s).not.toContain('이 공고 한눈에');
    }
  });
});

describe('마감 시각 — 원문 인용과 대조', () => {
  it('인용에 마감일 뒤 시각이 있으면 화면 시각이 그것(전수), 상단 23:59 불일치 0', () => {
    let n = 0;
    for (const s of slugs) {
      const l = by.get(s);
      const t = l.deadline ? quoteDeadlineTime(l.eligibilityQuote, l.deadline) : null;
      if (!t) continue;
      n++;
      const h = body(html(s)).replace(/<span class="nb">([^<]*)<\/span>/g, '$1');   // 한 줄로 묶은 칸(§79)은 벗기고 글자만
      expect(h.slice(h.indexOf('class="pn-d"'), h.indexOf('</header>', h.indexOf('class="pn-d"'))), s).toContain(t);   // §110: 마감은 색 첫머리에
      expect(l.deadlineTime, s).toBe(t);
    }
    expect(n).toBeGreaterThan(0);
  });
});

describe('문구 — 해요체·상대 표현', () => {
  it('머리줄 오른쪽은 「내 정보」(U6: 옛 「내가 낼 수 있나요?」 링크는 머리줄에서 뺐다, 반말 없음)', () => {
    const h = html(slugs[0]);
    expect(h).toMatch(/<nav class="me"[^>]*><a href="\/me\/"/);
    expect(h).not.toContain('내가 낼 수 있나?');
  });
  it('동의 문구에 지난 날짜(2026-11-21) 없음 — 상대 표현', () => {
    const files = ['pro/index.html', 'privacy/index.html', `g/${open.find((x) => existsSync(`dist/g/${x}/read/index.html`))}/read/index.html`].filter((f) => existsSync(`dist/${f}`));
    for (const f of files) expect(readFileSync(`dist/${f}`, 'utf8'), f).not.toContain('2026-11-21');
    if (process.env.DEPLOY_TARGET === 'aws') expect(readFileSync(`dist/g/${open.find((x) => existsSync(`dist/g/${x}/read/index.html`))}/read/index.html`, 'utf8')).toMatch(/받은 날부터 30일|30일 뒤에 지워요/);
  });
});
