import { siteData } from './_data.ts';
import { supplyFloor } from '../_supplyFloor.ts';
import { onScreen, shownElig, audienceOf, chipNames, rowQuote, reEsc, hasElig, isNewDetail } from './_screen.ts';
import { describe, it, expect } from 'vitest';
import { ctaFor, kindLine, titleNameFull, draftGate, buildPrepFrame } from '@gonggokok/core';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen as isOpenAt } from '../../src/domain/freshness.ts';
import { clausesFound } from '../../src/domain/clause.ts';
import { pageFaq } from '../../src/domain/searchLanding.ts';
import { quoteAddsInfo, tidyQuote } from '../../src/domain/displayText.ts';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { findInternalJudgement } from '../../src/domain/privacy.ts';
import { isAudition } from '../../src/domain/topic.ts';
import { attachKit } from '../../src/application/frameBoard.ts';
import { toCoreListing } from '../../src/application/startFlow.ts';
import { index as idx, allListings, teamlessOf, lendSet } from '../../src/adapters/site/data.ts';

// SPEC §32 — 토스 UX 3회차 kill(평균 69.7 < 75) 발동: 상세 전면 교체(r1 대안) · 읽는 법 화면 · 목록 첫 화면 · 내부 메모 0
const file = siteData() as { generatedAt: string; listings: any[] };
file.listings = onScreen(file.listings);
const today = buildDay(); // SPEC §34
const byslug = new Map(allListings.map((l) => [l.slug, l]));
// 화면([slug].astro)과 같은 관문 — 급여·물품 지원처럼 글을 쓰지 않는 공고는 「준비 시작하기」(12/23 11시 마감이 지나 표본이 옮겨 가며 드러남)
const [prepJson, kitJson] = ['prep', 'kit'].map((n) => JSON.parse(readFileSync(`data/${n}.json`, 'utf8')));
const canMakeOf = (s: string) => { const l = attachKit([toCoreListing(byslug.get(s)! as never, prepJson[s] as never, lendSet.has(s))], kitJson)[0]!; return !draftGate(l, buildPrepFrame(l, today)); };
const aiUseOf = new Map(allListings.map((l) => [l.slug, l.aiUse]));   // 화면과 같은 AI 금지 판정(kit 원문 포함)
const all = file.listings;
const read = (p: string) => readFileSync(p, 'utf8');
const detail = (s: string) => read(`dist/g/${s}/index.html`);
const readPage = (s: string) => read(`dist/g/${s}/read/index.html`);
// 본문만 본다 — head의 meta content에 든 공고 제목 꺾쇠(<…>, 속성 안이라 이스케이프 안 됨)가 태그 제거를 어긋나게 해 meta 문구가 본문으로 새는 것 방지(11/30 12-f387f623)
const strip = (h: string) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '');
const text = (h: string) => strip(h).replace(/<head[\s\S]*?<\/head>/, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const closed = all.filter((l) => l.deadline && !isOpenAt(l, today, buildTime())); // §35: 오늘 마감인데 시각이 지난 공고도 마감
const open = all.filter((l) => isOpenAt(l, today, buildTime()) && (l.rolling || l.deadline));
const withRead = open.filter((l) => l.category !== '장학' && !isAudition(l));
const pick = <T,>(a: T[], n: number) => a.filter((_, i) => i % Math.max(1, Math.floor(a.length / n)) === 0).slice(0, n);
const aws = process.env.DEPLOY_TARGET === 'aws';
// Astro 본문 이스케이프와 같은 표(& < > " ') — 「<2026…>」·「"…"」로 시작하는 제목도 대조(11/27 새 데이터에서 드러남)
const astroEsc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

describe('공개 안전 — dist 전수(3,062 상세 + 읽는 법)에 자격·조항 인용의 내부 판단 낱말 0', () => {
  it('상세 전수: 자격 인용 칸(blockquote)·조항 인용(q)에 내부 낱말 0, 「분석 결과 & 제안」 0', () => {
    let bad: string[] = [];
    for (const l of all) {
      const h = detail(l.slug);
      const quotes = [...(h.match(/<blockquote[\s\S]*?<\/blockquote>/g) ?? []), ...(h.match(/<q>[\s\S]*?<\/q>/g) ?? [])].join(' ');
      if (findInternalJudgement(quotes).length || /과거 수상작 분석/.test(h)) bad.push(l.slug);
    }
    expect(bad).toEqual([]);
  });
  it('자격 원문이 없는 공고는 「그대로 옮겼어요」 표기가 없다(거짓 표시 0)', () => {
    for (const l of all.filter((x) => !x.eligibilityQuote).slice(0, 200)) expect(detail(l.slug), l.slug).not.toContain('그대로 옮겼어요');
  });
});

describe('상세 = 제목 · 마감 배지 1개 · 자격 원문 · 하단 CTA 1개 · 읽는 법 행 1개 · 비슷한 공고', () => {
  const sample = [...pick(closed, 12), ...pick(open, 12)];
  it('판독 요청·구독·Pro·조건 찾기·캘린더·「더 해 볼 수 있어요」는 상세에 없다(토스 문 1개는 SPEC §33으로 oneDoor 시험)', () => {
    for (const l of sample) {
      const h = detail(l.slug);
      for (const m of ['id="more-h"', 'data-read-entry', 'data-sub-entry', '/pro/?from=g', 'href="/check/"', '구글 캘린더에 넣기', 'id="cal-note"', '더 해 볼 수 있어요']) {
        // 상단바의 「내가 낼 수 있나요?」 /check/ 링크 1개는 사이트 공통 메뉴
        if (m === 'href="/check/"') { expect((h.match(/href="\/check\/"/g) ?? []).length, `${l.slug} ${m}`).toBeLessThanOrEqual(1); continue; }
        expect(h, `${l.slug} ${m}`).not.toContain(m);
      }
    }
  });
  it('마감 배지는 상세에 1개(마감됐어요 문구는 본문에 1번)', () => {
    for (const l of pick(closed, 20)) {
      const t = text(detail(l.slug).replace(/<a class="on"[\s\S]*?<\/a>/g, ''));   // PC 왼쪽 목록의 지금 보는 줄은 뺀다
      expect((t.match(/마감됐어요/g) ?? []).length, l.slug).toBe(1);
      expect((detail(l.slug).match(/data-left>마감됐어요/g) ?? []).length, l.slug).toBe(1);   // §110: 색 첫머리의 남은 날 자리
    }
  });
  it('하단 고정 버튼 1개: 열림 = ctaFor(이 대회로 …, 대회가 아니면 이 공고로 …, 전수), 마감 = 지금 낼 수 있는 공고 보기', () => {
    for (const l of open) { const h = detail(l.slug); expect(h.match(/class="cta(?: out)?"/g),l.slug).toHaveLength(1);
      if(isAudition(l)){
        const a=h.match(/<a class="cta out"[^>]*>공고 원문 보기<[/]a>/)?.[0] ?? '';
        expect(a,l.slug).toContain('target="_blank"');
        expect(a.replaceAll('&amp;', '&'),l.slug).toContain(`href="${l.url}"`);
        expect(h).toContain('id="save-btn"');
        expect(h).not.toContain('class="src-pc out"');
        continue;
      }
      expect((h.match(/class="cta"/g) ?? []).length).toBe(1); expect(h, l.slug).toMatch(new RegExp(`class="cta"[^>]*>${kindLine(l.category as never, ctaFor(canMakeOf(l.slug) ? aiUseOf.get(l.slug) : 'FORBIDDEN', true))}<`)); }   // AI 금지 공고는 초안 단추가 아니다(core ctaFor) — 표본에 금지 공고가 들면 어긋나던 것(12/21)
    for (const l of pick(closed, 10)) { const h = detail(l.slug); expect((h.match(/class="cta"/g) ?? []).length).toBe(1); expect(h).toMatch(/class="cta"[^>]*>접수 중인 (공모전|해커톤|지원사업|장학|대외활동) [\d,]+건 보기</); }
  });
  it('읽는 법 행: 읽는 법 화면이 있는 공고에만 1개, 오디션·장학엔 0(행도 화면도)', () => {
    for (const l of pick(withRead, 20)) {
      expect((detail(l.slug).match(new RegExp(`href="/g/${l.slug}/read/"`, 'g')) ?? []).length, l.slug).toBe(teamlessOf(byslug.get(l.slug)!) === 'paper' ? 0 : 1);   // §75
      expect(existsSync(`dist/g/${l.slug}/read/index.html`), l.slug).toBe(true);
    }
    const aud = all.filter((l) => isAudition(l));
    supplyFloor('오디션 공고', aud.length, 21);
    for (const l of aud) { expect(detail(l.slug), l.slug).not.toContain('/read/'); expect(existsSync(`dist/g/${l.slug}/read`), l.slug).toBe(false); }
  });
  it('URL·제목·자격 본문·구조화 데이터 유지(소멸 0)', () => {
    for (const l of all) { // 전수(12/22 — 표본이 날마다 달라 KT&G 공고가 걸린 날에야 시험의 & 표기 오류를 알았다)
      const h = detail(l.slug);
      expect(h.replace(/<span class="nb">([^<]*)<\/span>|<nobr>([^<]*)<\/nobr>|<wbr(?: class="w")?>/g, '$1$2'), l.slug).toContain(`<h1>${astroEsc(titleNameFull(l.name))}</h1>`);   // 12/24 r1: 제목 속 큰 수는 한 줄 묶음(§79), 글자는 그대로(12/26 긴 이름 이음매 <wbr class="w">도 벗기고 견줌)   // 7회차 r1: 상세 제목 = core titleNameFull(카드·준비와 같은 이름)
      expect(h, l.slug).toContain('application/ld+json');
      if (pageFaq({ ...l, aiUse: aiUseOf.get(l.slug) } as any, (isNewDetail(h) ? hasElig(h) : !!shownElig(l) && !((rowQuote(h) || h.includes('초중고 학생이 내는 공고예요')) && !h.includes('<h2>누가 낼 수 있나요?</h2>')))).length) expect(h, l.slug).toContain('FAQPage'); // §35: 화면에 보이는 질문이 있을 때만(23회차 r1: 칩과 되풀이라 숨긴 자격 인용의 질문은 제외 — pageFaq 한 곳)
      else expect(h, l.slug).not.toContain('FAQPage');
      // §42 AC-184·23회차 r1(a454907): 칩과 같은 말뿐인 인용(예: 「대학생」)은 숨기고 자격은 정보 행 칩 링크로 남는다. 칩에 없는 말(예: 「대한민국 국민」)이 있으면 원문 인용(blockquote)이 그대로 있다 — 자격 원문 소멸 0
      if (l.eligibilityQuote) {
        if (isNewDetail(h)) { if (shownElig(l)) expect(h, l.slug).toContain('id="elig-q"'); }
        else if (shownElig(l) && !((rowQuote(h) || h.includes('초중고 학생이 내는 공고예요')) && !h.includes('<h2>누가 낼 수 있나요?</h2>'))) expect(h, l.slug).toContain('<blockquote');
        else if (h.includes('초중고 학생이 내는 공고예요')) expect(h, l.slug).not.toContain('data-me=');   // §110 초중고 공고는 첫 물음에서 바로 답한다
        else if (rowQuote(h)) expect(rowQuote(h)!.length, l.slug).toBeLessThanOrEqual(32);   // 12/25 자격 줄: 원문 줄이 위에 — 자격 원문 소멸 0
        else for (const t of chipNames(l)) expect(h, `${l.slug} 자격 칩 ${t}`).toMatch(new RegExp(`<span class="iv">(?:<a class="iv-jump"[^>]*>[^<]*${reEsc(t)}|.*>${reEsc(t)}</a>|${reEsc(t)}<)`)); // 자격이 아래에 있으면 목록 대신 그 자리로(AC-66-27)
      }
    }
    expect(readdirSync('dist/g').filter((s) => existsSync(`dist/g/${s}/index.html`)).length).toBe(all.length);
  });
  it('마감 상세의 비슷한 공고는 열린 공고 3건, 열린 상세는 5건 — 모두 열린 공고', () => {
    const openSlugs = new Set(open.map((l) => l.slug));
    for (const l of pick(closed, 15)) {
      const links = [...detail(l.slug).matchAll(/class="row nr" href="\/g\/([^/]+)\/"/g)].map((m) => m[1]);
      // §37 AC-167: 분류·주제어가 겹치는 열린 공고가 3건 안 되면 채우지 않는다 — 기대 건수 = 화면과 같은 색인 함수의 답(최대 3)
      expect(links.length, l.slug).toBe(idx.related(l as any, 3).length);
      for (const s of links) expect(openSlugs.has(s), `${l.slug}→${s}`).toBe(true);
    }
  });
});

describe('읽는 법 화면 — 마감 표시·빈칸 0·칸별 행·글자 3단·부가 도구 한 묶음', () => {
  const cl = pick(withRead.length ? all.filter((l) => l.category !== '장학' && !isAudition(l) && l.deadline && !isOpenAt(l, today, buildTime())) : [], 8);
  const op = pick(withRead, 10);
  it('마감 공고: 맨 위 「마감됐어요」 1번 + 열린 비슷한 공고 링크 3개, 준비 권유 문장 없음', () => {
    expect(cl.length).toBeGreaterThan(0);
    for (const l of cl) {
      const h = readPage(l.slug);
      const t = text(h);
      expect((t.match(/마감됐어요/g) ?? []).length, l.slug).toBe(1);
      expect(t.indexOf('마감됐어요'), l.slug).toBeLessThan(t.indexOf('니즈'));
      expect((h.match(/class="row" href="\/g\/[^"]+\/"/g) ?? []).length, l.slug).toBeLessThanOrEqual(3); // §37 AC-167 안 맞으면 채우지 않는다(§47 분류 정합 뒤 x-event 2건)
      expect(t, l.slug).not.toMatch(/마감은 .{1,12}이에요/);
    }
  });
  it('빈칸 문구(원문에서 확인해 주세요) 0, 글머리 점(.dot-ic) 0', () => {
    for (const l of [...cl, ...op]) { const h = readPage(l.slug); expect(text(h), l.slug).not.toContain('원문에서 확인해 주세요'); expect(h, l.slug).not.toContain('dot-ic'); expect(h, l.slug).not.toContain('4칸으로 훑어봐요'); }
  });
  it('칸별 목록 행(구분선 .rc-row) 4개, 같은 글머리 12줄 목록 아님(li.rc-check 0)', () => {
    for (const l of op) { const h = readPage(l.slug); expect((h.match(/class="rc-row"/g) ?? []).length, l.slug).toBe(4); expect(h, l.slug).not.toContain('rc-check'); }
  });
  it('글자 위계 3단: 칸 제목 17 · 본문 15 · 보조 13 외 크기 없음(.rc-*)', () => {
    const css = (read(`dist/g/${op[0].slug}/read/index.html`).match(/<style[^>]*>[\s\S]*?<\/style>/g) ?? []).join('\n');
    const sizes = new Set([...css.matchAll(/\.rc-[a-z-]+[^{]*\{[^}]*font-size:(\d+)px/g)].map((m) => m[1]));
    expect([...sizes].sort()).toEqual(['13', '15', '17']);
  });
  it('부가 도구(조건 찾기·토스)는 맨 아래 「더 해 볼 수 있어요」 한 묶음 — 4칸 뒤', () => {
    for (const l of op) {
      const h = readPage(l.slug);
      const more = h.indexOf('id="more-h"');
      expect(more, l.slug).toBeGreaterThan(h.indexOf('class="rc-row"'));
      for (const m of ['class="row" href="/check/"', ...(aws ? ['href="/pro/?from=g"'] : []), '/cal/g/']) { const i = h.indexOf(m); if (i >= 0) expect(i, `${l.slug} ${m}`).toBeGreaterThan(more); }
    }
  });
  it('토스 앱 링크 0', () => {
    for (const l of [...cl, ...op]) expect((readPage(l.slug).match(/href="https:\/\/minion\.toss\.im\/L5iKJAEk"/g) ?? []).length, l.slug).toBe(0);
  });
  it('「맨 위로」는 행 폭을 바꾸지 않는다 — tt-on 여백 규칙 없음(SPEC §35 AC-141, 목록이 튀던 원인이라 §32의 52px 규칙을 뺌)', () => {
    expect((readPage(op[0].slug).match(/<style[^>]*>[\s\S]*?<\/style>/g) ?? []).join('\n')).not.toMatch(/tt-on/);
  });
});

describe('/c/<분류>/ 목록 첫 화면 — 결과가 먼저', () => {
  const h = read('dist/c/contest/index.html');
  const body = strip(h);
  const firstRow = body.indexOf('class="row nr"');
  it('첫 결과 행 앞에 회색 상자(.card·.tile)·캘린더 구독이 없다, 건수는 머리 한 줄', () => {
    expect(firstRow).toBeGreaterThan(0);
    const before = body.slice(0, firstRow);
    expect(before).not.toContain('class="card"');
    expect(before).not.toContain('class="tile"');
    expect(before).not.toContain('구글 캘린더'); // §44 AC-195 머리 「구독」 아이콘(aria-label)은 상자가 아니라 허용, 구독 절은 없음
    expect(before).not.toContain('class="cal-sub"');
    expect(before).toMatch(/\d+건/);
  });
  it('결과 ≥3건이 Pro·캘린더 상자보다 앞', () => {
    const rows = [...body.matchAll(/class="(?:row nr|cd)"/g)].map((m) => m.index!);
    expect(rows.length).toBeGreaterThanOrEqual(idx.byCategory.get('공모전')!.length); // 목록에 실릴 공고가 다 실렸다
    const tile = body.indexOf('class="tile"');
    if (tile >= 0) expect(rows[2]).toBeLessThan(tile);
    const cal = body.indexOf('구글 캘린더');
    if (cal >= 0) expect(rows[2]).toBeLessThan(cal);
  });
  it('목록 행은 구분선 행과 날짜(상세의 비슷한 공고와 같은 모양)', () => {
    expect(body).toMatch(/class="row nr" href="\/g\/[^"]+\/"/);
    expect(body).not.toContain('class="item"');
  });
});

describe('AI 금지 공고 하단 단추', () => {
  it('열린 AI 금지 공고 전부 — 초안을 만들라고 하지 않는다', () => {
    const banned = open.filter((l) => aiUseOf.get(l.slug) === 'FORBIDDEN');
    supplyFloor('AI를 금지한 열린 공고', banned.length, 1);
    for (const l of banned) expect(detail(l.slug), l.slug).toContain(`>${kindLine(l.category as never, ctaFor('FORBIDDEN', true))}</a>`);
  });
});
