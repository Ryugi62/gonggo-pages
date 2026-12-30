// SPEC §110 새 틀(12/28) — 주제부터 고르는 첫 화면, 색 첫머리 상세, 새 줄. 움직임은 scripts/topic-e2e.mjs
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { HOME_SHELF_COPY, SHELF_TOPICS, SHELF_COLOR } from '@gonggokok/core';
import { attachShelf, withShelf } from '../src/application/shelfRows.ts';
import { canFold } from '../src/application/soonFold.ts';
import { topicRows, shelfTopics, shelfPool, shelfLead, whoText } from '../src/adapters/site/shelf.ts';
const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
const find = src('components/FindScreen.astro'), layout = src('layouts/Layout.astro'), page = src('pages/g/[slug].astro');

describe('AC-110-1 열린 공고는 빠짐없이 한 주제에만 든다', () => {
  it('주제 19개, 색 19개, 합은 열린 공고 수', () => {
    expect(SHELF_TOPICS).toHaveLength(19); expect(Object.keys(SHELF_COLOR).sort()).toEqual([...SHELF_TOPICS].sort());
    const all = shelfTopics.flatMap((x) => topicRows(x.t).map((l) => l.slug));
    expect(new Set(all).size).toBe(all.length); expect(shelfTopics.reduce((n, x) => n + x.n, 0)).toBe(all.length);
    expect(all.length).toBe(shelfPool().length);
  });
  it('큰 칸은 그 주제의 열린 공고다', () => { for (const x of shelfTopics) { const own = new Set(topicRows(x.t)); for (const l of shelfLead(x.t, 3)) expect(own.has(l), x.t).toBe(true); } });
});
describe('AC-110-2 화면이 받는 자료', () => {
  it('주제와 자격을 붙였다가 그대로 되읽는다', () => {
    const rows = [['a', 1], ['b', 2]] as unknown as Parameters<typeof attachShelf>[0];
    const raw = attachShelf(rows, new Map([['a', { t: 3, who: '대학생', lead: true }]]) as never);
    const back = withShelf([{ slug: 'a' }, { slug: 'b' }] as never, raw as never);
    expect(back[0]).toMatchObject({ shelf: SHELF_TOPICS[3], who: '대학생', lead: true });
  });
  it('자격 글에 끊긴 쉼표나 빈 묶음이 없다', () => { for (const x of shelfTopics) for (const l of topicRows(x.t)) expect(whoText(l), l.slug).not.toMatch(/^[,·\s)]|[,·(]\s*$/); });
});
describe('AC-110-3 첫 화면', () => {
  it('첫 화면과 찾기는 같은 부품, 찾는 칸은 머리줄 하나', () => {
    for (const p of ['pages/index.astro', 'pages/find/index.astro']) expect(src(p), p).toContain('<FindScreen');
    expect(find).not.toContain('type="search"'); expect(layout.match(/type="search"/g)).toHaveLength(1);
  });
  it('이어서 하기, 저장한 검색, 마감 달력, 필터, 질문 3개, 분류 링크가 남아 있다', () => {
    expect(find).toMatch(/id="home-continue"[^>]*hidden/); expect(find).toContain('HOME_SHELF_COPY.continueTitle');
    for (const s of [HOME_SHELF_COPY.continueTitle, HOME_SHELF_COPY.frameSub]) expect(find.replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')).not.toContain(`>${s}<`);
    for (const s of ['data-watch-list', 'data-watch-toggle', 'id="due-box"', 'data-to-filter', 'data-q3', 'id="soon-row"', 'id="more-btn"', 'id="retry"', '/c/${c.slug}/', '/t/${t.slug}/']) expect(find, s).toContain(s);
  });
  it('주제는 주소에, 나머지 조건은 저장소에', () => { expect(find.match(/history\.pushState/g)).toHaveLength(1); expect(find).toContain("KEY, serializeFind("); });
  it('곧 마감 접기는 기본 차례에서만', () => { const q = { text: '', chip: 'all', sort: 'prep', due: 'all' } as never as Parameters<typeof canFold>[0]; expect(canFold(q)).toBe(true); expect(canFold({ ...q, sort: 'soon' })).toBe(false); });
});
describe('AC-110-4 상세', () => {
  it('색 첫머리에 주최, 이름, 마감과 남은 날이 있고 질문은 열린 공고에만', () => {
    expect(page).toContain('data-panel'); expect(page).toMatch(/class="d-org"><Keep text=\{slots\.org \?\? l\.category\}/); expect(page).toMatch(/!closed && !notice && <CanApply/);
  });
});
describe('AC-110-5 줄은 한 모양', () => {
  it('목록, 묶음, 내 공고, 이어서 하기가 같은 줄을 쓴다', () => {
    for (const p of ['components/RelatedRows.astro', 'pages/c/[cat]/[bundle]/index.astro']) expect(src(p), p).toContain('<RowLink');
    for (const p of ['components/MeScreen.astro', 'pages/index.astro', 'components/FindScreen.astro']) expect(src(p), p).toContain('rowLink(');
    for (const p of ['components/RowLink.astro', 'application/rowView.ts']) for (const c of ['row nr', "'rt'|\"rt\"", "'q'|\"q\"", "'d'|\"d\""]) expect(src(p), `${p} ${c}`).toMatch(new RegExp(c));
  });
});

it('폰 상세 고정 단추 아래에는 하루 횟수 글이 없고 준비 화면에는 있다(AC-110-8)', () => {
  expect(readFileSync('src/components/DetailActs.astro', 'utf8')).toMatch(/@media \(max-width: 760px\) \{ \.acts \.cta-below \{ display: none; \}/);
  expect(readFileSync('src/components/StartFrame.astro', 'utf8')).toContain('DRAFT_NOTE');
});
it('목록을 그리기 전에 저장한 공고 자리를 정한다', () => { const reserve=find.indexOf('gk_side_h'); expect(reserve).toBeGreaterThan(0); expect(reserve).toBeLessThan(find.indexOf('id="topic-view"')); });
