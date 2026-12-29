// §126 준비 화면은 종이 한 장 — 정한 글 준비화면-세가지-2026-12-29 (#6ec9). 눌러 보기는 scripts/frame-paper-e2e.mjs
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildPrepFrame } from '@gonggokok/core';
import { frameBoard, itemsLine } from '../src/application/frameBoard.ts';

const f = readFileSync('src/components/StartFrame.astro', 'utf8');
const css = f.slice(f.indexOf('<style is:global>'), f.indexOf('</style>\n\n<script>'));
const L = (kit: object | null) => ({ slug: 'a', name: '대회', category: '공모전', deadline: '2027-01-15', url: 'https://ex.org/a', organizer: null, prize: null, constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', judging: null, deliverable: null, kit }) as never;

describe('종이 한 장', () => {
  it('평가항목 칸은 한 벌이고 자리만 옮긴다', () => {
    for (const id of ['kit', 'h-quote', 'crit-weight', 'quote-en', 'quote', 'quote-more', 'kit-src', 'title', 'items']) expect(f.split(`id="${id}"`).length, id).toBe(2);
    expect(f).toContain("$('links').before($('kit')); else $('say').before($('kit'));");
  });
  it('만들기 전, 만드는 중, 만든 뒤가 같은 항목 자리', () => {
    expect((f.match(/\$\('items'\)\.replaceChildren\(/g) ?? []).length).toBe(2);
    expect(css).toMatch(/#frame\[data-making\] \.hole i/);
  });
  it('형광 옆에 빈틈을 만들지 않는다', () => expect(css).toMatch(/\.lead mark \{ padding: 1px 0;/));
  it('움직임 줄이기면 회색 줄이 멈춘다', () => expect(css).toMatch(/prefers-reduced-motion: reduce\) \{ \.sk, #frame\[data-making\] \.hole i \{ animation: none/));
  it('초안 아이디어 줄, 링크는 한 묶음이고 접힘 뒤', () => {
    const at = ['id="more-d"', 'id="bar"', 'id="kit"', 'id="orig"', 'class="to-editor"', 'id="body-next"'].map((x) => f.indexOf(x));
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
});

describe('항목 위 한 줄은 인용이 있을 때만', () => {
  it('인용이 있고 공식 배점이 아니면 보통 보는 기준이라고 말한다', () => {
    const c = frameBoard(buildPrepFrame(L({ criteriaQuote: 'Innovation & Originality Does the project introduce a novel idea?', source: 'https://ex.org/a' }), '2026-12-29'), null).criteria;
    expect(itemsLine(c)).toBe('아래 항목은 보통 보는 기준으로 정리했어요.');
  });
  it('인용이 없으면 줄이 없고 안내는 평가항목 칸에만', () => {
    const c = frameBoard(buildPrepFrame(L(null), '2026-12-29'), null).criteria;
    expect(itemsLine(c)).toBeNull(); expect(c.sub).toContain('원문에 평가항목이 없어');
  });
});

describe('배점이 없는 공고', () => {
  it('항목은 원문에 있는데 배점이 없으면 배점을 말하지 않는다', () => {
    const b = buildPrepFrame(L({ criteriaQuote: '창의성 40점, 실현 가능성 30점, 완성도 30점', purposeQuote: null, judgesQuote: null, source: 'https://ex.org/a' }), '2026-12-29');
    expect(itemsLine(frameBoard(b, null).criteria)).toBe('배점이 큰 항목부터 준비해요.');
    expect(itemsLine(frameBoard({ ...b, criteria: b.criteria.map((c) => ({ ...c, weight: null })) }, null).criteria)).toBeNull();
  });
});
