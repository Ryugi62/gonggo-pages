// SPEC §91 — 지원사업, 대외활동, 장학 상세에 「이 대회로」「비슷한 대회」가 나오던 것(12/27)
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ctaLabelFor, banLineOf } from '../src/application/draftFlow.ts';
import { fillRelEmpty } from '../src/application/relEmpty.ts';

const src = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), 'utf8');
describe('종류에 맞는 말', () => {
  it('주 버튼: 만들기 전, 만든 뒤, 만들 수 없을 때', () => {
    const ok = { kind: 'ok', sections: [{ heading: 'a', body: 'b' }] } as any;
    expect([ctaLabelFor('UNSTATED', null, '지원사업'), ctaLabelFor('UNSTATED', ok, '지원사업'), ctaLabelFor('FORBIDDEN', null, '장학')])
      .toEqual(['이 공고로 초안 만들기', '이 공고 초안 보기', '이 공고로 준비 시작하기']);
    expect([ctaLabelFor('UNSTATED', null, '공모전'), ctaLabelFor('UNSTATED', ok, '해커톤')]).toEqual(['이 대회로 초안 만들기', '이 대회 초안 보기']);
  });
  it('AI 금지 줄', () => {
    expect(banLineOf(null, '지원사업')).toBe('이 공고는 AI 사용이 금지돼 있어요');
    expect(banLineOf(null, '공모전')).toBe('이 대회는 AI 사용이 금지돼 있어요');
  });
  it('비슷한 공고가 다 숨었을 때 글', () => {
    for (const [c, w] of [['지원사업', '공고'], ['공모전', '대회']] as const) {
      const added: any[] = [];
      const ul = { children: [{ hidden: true }], nextElementSibling: null, after: (p: any) => added.push(p) };
      fillRelEmpty({ querySelectorAll: () => [ul], createElement: () => ({ className: '', textContent: '' }) } as any, c);
      expect(added[0].textContent).toBe(`지금 접수 중인 비슷한 ${w}가 없어요.`);
    }
  });
  it('상세와 읽는 법 쪽에 종류를 안 거친 「대회」 글이 없다', () => {
    for (const p of ['pages/g/[slug].astro', 'pages/g/[slug]/read.astro', 'components/DetailActs.astro', 'components/DetailFit.astro']) {
      const body = src(p).replace(/\/\*[\s\S]*?\*\//g, '').split('\n').map((l) => l.replace(/(^|\s)\/\/.*$/, ''));
      expect(body.filter((l) => /대회/.test(l.replace(/kindLine\([^)]*\)/g, '').replace(/say\('[^']*'\)/g, ''))), p).toEqual([]);
    }
  });
});
