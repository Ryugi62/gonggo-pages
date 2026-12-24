// SPEC §77 — 글을 받는 장학금에서만 초안. 어느 공고가 있는지는 날마다 바뀌므로 자료에서 고른다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { allListings, prepOf } from '../../src/adapters/site/data.ts';

const html = (slug: string) => readFileSync(`dist/g/${slug}/index.html`, 'utf8');
const server = JSON.parse(readFileSync('dist/app-data/draft-input.json', 'utf8')) as Record<string, { l: { aiUse: string }; criteria: { name: string }[] }>;
const open = allListings.filter((l) => l.category === '장학').map((l) => ({ slug: l.slug, h: html(l.slug), d: prepOf(l.slug)?.deliverable ?? '' })).filter((x) => x.h.includes('id="acts-list"') && server[x.slug]);
const ESSAY = /자기\s*소개\s*서|자소서|에세이|계획서|지원\s*동기|글로\s*답/;

describe('§77 장학 초안', () => {
  it('글을 안 받으면 초안 단추가 없고 요건 검토 줄이 있다. 서버 자료도 자격, 서류, 접수다', () => {
    const wrong = open.filter((x) => !ESSAY.test(x.d)).filter((x) => x.h.includes('초안 만들기</') || !x.h.includes('data-act="review"') || server[x.slug]!.criteria[0]?.name !== '자격 확인');
    expect(wrong.map((x) => x.slug)).toEqual([]);
  });
  it('글을 받으면 초안 단추가 그대로다(AI를 막은 공고만 빼고)', () => {
    const wrong = open.filter((x) => ESSAY.test(x.d) && server[x.slug]!.l.aiUse !== 'FORBIDDEN').filter((x) => !x.h.includes('초안 만들기</') || x.h.includes('data-act="review"'));
    expect(wrong.map((x) => x.slug)).toEqual([]);
  });
});
