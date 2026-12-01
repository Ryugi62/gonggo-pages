import { describe, it, expect } from 'vitest';
import { buildSiteIndex } from '../src/application/buildSiteIndex.ts';

// SPEC §45 AC-201 — 비슷한 공고: 주제어가 없을 때 대상(태그)이 겹치는 공고를 마감순보다 먼저
const L = (slug: string, name: string, deadline: string, tags: string[]) => ({ slug, name, category: '공모전', kind: '공모', deadline, deadlineTime: null, rolling: false, url: 'https://e.org', organizer: null, prize: null, eligibilityQuote: null, tags, constraints: {}, clauses: [], aiUse: 'UNSTATED' }) as any;
describe('§45 비슷한 공고', () => {
  it('AC-201 태그가 겹치는 공고가 먼저, 그다음 마감순', () => {
    const me = L('me', '제24회 KPR 대학생 PR 아이디어 공모전', '2027-01-05', ['대학생']);
    const idx = buildSiteIndex([me, L('a', '동화 공모전', '2026-12-02', ['누구나']), L('b', '광고 아이디어 대회', '2026-12-10', ['대학생']), L('c', '사진전', '2026-12-03', [])]);
    expect(idx.related(me, 2).map((x) => x.slug)).toEqual(['b', 'a']);
  });
});
