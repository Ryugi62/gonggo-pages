import { siteData } from './_data.ts';
import { isAudition } from '../../src/domain/topic.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen, deadlineTimeOf } from '../../src/domain/freshness.ts';

// SPEC §35 — dist 전수
const T = buildDay(), NOW = buildTime();
const read = (f: string) => readFileSync(f, 'utf8');
const data = siteData();
const open = data.listings.filter((l: any) => isOpen(l, T, NOW));
const css = (h: string) => (h.match(/<style[^>]*>[\s\S]*?<\/style>/g) ?? []).join('\n');
const sample = open.filter((l: any) => l.deadline).slice(0, 200);

import { allListings, teamlessOf } from '../../src/adapters/site/data.ts';
const paper = new Set(allListings.filter((l) => teamlessOf(l) === 'paper').map((l) => l.slug));

describe('AC-141 밀림 0', () => {
  it('body.tt-on .row 규칙·overflow-anchor:none이 CSS에 없다', () => {
    const h = read('dist/index.html');
    expect(css(h)).not.toMatch(/tt-on/);
    expect(css(h)).not.toMatch(/overflow-anchor/);
    expect(h).not.toContain("classList.toggle('tt-on'");
  });
});

describe('AC-142·143 마감 시각·원문 길', () => {
  it('00:00 시각은 화면에 안 싣고 작은 글씨 안내만, 그 밖 시각은 그대로', () => {
    const at0 = (l: any) => l.deadlineTime === '00:00' && existsSync(`dist/g/${l.slug}/index.html`), z = open.find(at0) ?? data.listings.find(at0); // 열린 것이 없는 날은 마감된 쪽으로 본다(쪽은 지워지지 않는다)
    expect(z).toBeTruthy();
    const h = read(`dist/g/${z.slug}/index.html`);
    const heroRaw = h.match(/<ul class="info-rows"[\s\S]*?<\/ul>/)![0];   // 5회차: 마감 배지·날짜는 정보 행 3줄로
    expect(heroRaw).not.toContain('data-deadline-time'); // §36 AC-150: 00:00은 시각 없음 — 속성도 없다
    const hero = heroRaw.replace(/<[^>]+>/g, ' ');
    expect(hero).not.toContain('00:00');
    expect(hero).not.toContain('마감 시각은 원문에서 확인'); // §37 AC-166: 안내 문구 뺌(87건만 붙어 어긋남)
  });
  it('모든 상세에 「끝난 원문 공고 보기」 행, 열린 상세는 숨김·마감 상세는 보임', () => {
    for (const l of sample.slice(0, 80)) {
      const h = read(`dist/g/${l.slug}/index.html`);
      const m = h.match(/<section class="rows"(?: style="[^"]*")? data-closed-show([^>]*)>[\s\S]*?끝난 원문 공고 보기/);
      expect(m, l.slug).toBeTruthy();
      expect(/\shidden/.test(m![1]), l.slug).toBe(true);
    }
    const closed = data.listings.find((l: any) => l.deadline && !isOpen(l, T, NOW) && existsSync(`dist/g/${l.slug}/index.html`));
    const h = read(`dist/g/${closed.slug}/index.html`);
    expect(h.match(/<section class="rows"(?: style="[^"]*")? data-closed-show([^>]*)>/)![1]).not.toMatch(/\shidden/);
  });
  it('시각이 지난 오늘 마감은 빌드에서 마감 상세(마감됐어요)', () => {
    const t = data.listings.find((l: any) => l.deadline === T && deadlineTimeOf(l.deadlineTime) && l.deadlineTime <= NOW && existsSync(`dist/g/${l.slug}/index.html`));
    if (!t) return;
    // 5회차 r1(ce58b00)·16회차 r1: 상세 첫 화면 마감 표시 = 판정 자리 「마감됐어요」 배지(.fit-badge.no) — 큰 .bd.lg 알약은 없앴다. 같은 보호: 마감 상세는 빌드에서 마감됐다고 말하고 D-n 행·열림 표시가 없다
    const h = read(`dist/g/${t.slug}/index.html`);
    expect(h).toMatch(/data-left>마감됐어요/);
    expect(h).not.toMatch(/class="iv">[^<]*<span class="dn[^"]*">D-/);
  });
});

describe('AC-144 칩 · AC-145 순서 · AC-146 약속 · AC-148 조사', () => {
  it('목록 칩: data-chip·data-slug, 행 data-tags, 스크립트', () => {
    const h = read('dist/c/contest/index.html');
    expect((h.match(/<a [^>]*data-chip/g) ?? []).length).toBeLessThanOrEqual(5); // 칩 ≤5(대상 4 + 해외)
    expect(h).toMatch(/data-chip data-slug="[a-z-]+" data-tag="[^"]+" aria-pressed="false"/);
    expect(h).toMatch(/data-tags="[^"]+"/);
    expect(h).toContain('DOMContentLoaded');
    expect(h).toContain('aria-label="대상으로 좁히기"');
  });
  it('상세: 자격 → (조항 있을 때만) 조항 → 비슷한 공고 → 읽는 법, 못 찾은 조항 줄은 숨김', () => {
    let withClause = 0, without = 0;
    for (const l of sample) {
      const h = read(`dist/g/${l.slug}/index.html`);
      const door = h.indexOf(`href="/g/${l.slug}/read/"`);
      if (door < 0) { expect(['해커톤', '공모전', '지원사업', '대외활동'].includes(l.category) && !isAudition({ name: l.name }) && !paper.has(l.slug), l.slug).toBe(false); continue; }   // 읽는 법이 없는 분류, 서류로만 받는 지원금(§75)
      expect(door, l.slug).toBeGreaterThan(h.indexOf('<h2>누가 낼 수 있나요?</h2>'));
      const rel = h.indexOf('id="rel-h"');
      if (rel > 0) expect(door, l.slug).toBeGreaterThan(rel); // 12/28 새 틀(§110): 할 일 묶음은 PC 오른쪽 칸이라 가운데 칸 다음
      const cl = h.indexOf('id="clauses"');
      if (cl > 0) { withClause++; expect(cl, l.slug).toBeLessThan(door); expect(cl, l.slug).toBeGreaterThan(h.indexOf('<h2>누가 낼 수 있나요?</h2>')); }
      else { without++; expect(h, l.slug).not.toContain('조항 판독 —'); }
    }
    console.log(`조항 있음 ${withClause} · 없음(줄 숨김) ${without}`);
    expect(without).toBeGreaterThan(0);
  });
  it('/pro: 「그대로」·「AI 사용 규정」 약속 없음, 앱 설명 3행은 뺌(§37 AC-162)', () => {
    const h = read('dist/pro/index.html');
    expect(h).not.toContain('app-fact');
    expect(h).not.toMatch(/원문 그대로|AI 사용 규정/);
  });
  it('읽는 법 화면에 토스 3D 이모지 없음(토스 밖 자산)', () => {
    const s = readdirSync('dist/g').find((x) => existsSync(`dist/g/${x}/read/index.html`))!;
    expect(read(`dist/g/${s}/read/index.html`)).not.toContain('static.toss.im');
  });
  it('캘린더·메일 약속: 「알아서」·「주 1회」 단정 없음', () => {
    const idx = read('dist/week/index.html'); // §37: 캘린더 구독은 홈에서 /week/로
    expect(idx).not.toContain('알아서 들어와요');
    expect(idx.split('무료로 추가하면 새 공고도 자동으로 반영돼요.').length - 1).toBe(2);
    expect(idx.split('각 일정에서 지원 자격을 확인할 수 있어요.').length - 1).toBe(2);
    for (const f of readdirSync('dist/g').filter((x) => existsSync(`dist/g/${x}/read/index.html`)).slice(0, 5)) {
      const h = read(`dist/g/${f}/read/index.html`);
      expect(h).not.toContain('주 1회');
      expect(h).toContain('운영자가 공고를 정리할 때');
    }
  });
  it('조사: 「창업자이」·「제 사업이」 없음, 창업자가 낼 수 있는 공고', () => {
    const h = read('dist/t/founder/index.html');
    expect(h).toContain('창업자가 낼 수 있는 공고');
    for (const f of ['dist/index.html', 'dist/t/founder/index.html', 'dist/t/student/index.html']) expect(read(f)).not.toMatch(/창업자이 |제 사업이/);
    expect(read('data/readcards.json')).not.toContain('제 사업이');
  });
  it('read 폼: 주 색 버튼·scroll-margin', () => {
    const s = readdirSync('dist/g').find((x) => existsSync(`dist/g/${x}/read/index.html`))!;
    const h = read(`dist/g/${s}/read/index.html`);
    expect(h).toContain('class="btn primary block" id="read-send"');
    expect(h).toContain('class="btn primary block" id="sub-send"');
    expect(css(h)).toMatch(/scroll-margin-bottom:\s*104px/);
  });
  it('check: 결과 행은 목록 행 부품, 푸터가 CTA에 안 가림', () => {
    const h = read('dist/check/index.html');
    expect(h).toContain('<ul class="rel rows" id="out"');
    expect(css(h)).toMatch(/body:has\(\.cta-bar\)\{padding-bottom:116px/);
  });
});
