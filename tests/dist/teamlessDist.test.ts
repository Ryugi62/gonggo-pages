// SPEC §75 — 만든 쪽의 할 일 줄이 종류와 맞는지. 어느 공고가 있는지는 날마다 바뀌므로 자료에서 고른다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { allListings, listings, teamlessOf } from '../../src/adapters/site/data.ts';

const html = (slug: string) => readFileSync(`dist/g/${slug}/index.html`, 'utf8');
const open = allListings.map((l) => ({ l, k: teamlessOf(l), h: html(l.slug) })).filter((x) => x.h.includes('id="acts-list"'));

describe('§75 할 일 줄', () => {
  it('팀이 필요 없는 공고에는 팀원 줄이 없고, 나머지에는 있다', () => {
    expect(open.length).toBeGreaterThan(0);
    expect(open.filter((x) => !!x.k === /data-act="(?:board|team)"/.test(x.h)).map((x) => x.l.slug)).toEqual([]);
  });
  it('서류로만 받는 지원금에는 심사 4가지 줄이 없다', () => {
    expect(open.filter((x) => x.k === 'paper' && x.h.includes('심사에서 보는 4가지 먼저 보기')).map((x) => x.l.slug)).toEqual([]);
  });
  it('줄이 없는 묶음만 숨어 있다', () => {
    const wrong = open.filter((x) => { const box = /<div id="acts-list"([^>]*)>([\s\S]*?)<\/section>/.exec(x.h)!; return /\bhidden\b/.test(box[1]!) === /class="row"/.test(box[2]!); });
    expect(wrong.map((x) => x.l.slug)).toEqual([]);
  });
  it('첫 화면 미리보기가 같은 공고를 뺀다', () => {
    const got = /data-teamless="([^"]*)"/.exec(readFileSync('dist/index.html', 'utf8'))![1]!.split(' ').filter(Boolean).sort();
    expect(got).toEqual(listings.filter((l) => teamlessOf(l)).map((l) => l.slug).sort());
  });
});
