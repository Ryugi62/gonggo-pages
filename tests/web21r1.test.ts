// 12/08 웹 21회차 r1(82점·막힘 0) — 상세 주 버튼 약속·A 끝 다음 행동·첫 화면 아래 단서·A 라벨 한 번·잠긴 혜택 머리·더 보기 이름·상세 빈 상금 행.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { infoRows } from '../src/application/detailFit.ts';
import { MORE_OPEN_LABEL, MORE_CLOSE_LABEL } from '../src/application/draftFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const free = { draft: true, aiUse: 'UNSTATED', opened: [] as string[], slug: 'x' };

describe('1 상세 주 버튼은 맞는 대회 카드와 같은 판정(loadDraft)', () => {
  it('상세 스크립트가 loadDraft로 초안 유무를 알아내 글자를 바꾼다', () => {
    const d = src('src/components/DetailFit.astro');
    expect(d).toContain('loadDraft(');
    expect(d).toContain('ctaLabelFor(');
  });
});

describe('3 첫 화면 아래 단서', () => {
  it('첫 화면에 비어 있는 안내 구역을 두지 않고 목록과 분류를 잇는다',()=>{
    const h=src('src/pages/index.astro');
    expect(h).not.toMatch(/100dvh|home-hero|home-art/);
    const f=src('src/components/FindScreen.astro');
    expect(f).toContain('id="list-wrap"');
    expect(f.indexOf('id="list-wrap"')).toBeLessThan(f.indexOf('id="cat-h"'));
  });
});

describe('6 「더 보기」가 펼치는 것', () => {
  it('목차와 점검표 보기 / 접기', () => {
    expect(MORE_OPEN_LABEL).toBe('목차와 점검표 보기');
    expect(MORE_CLOSE_LABEL).toBe('접기');
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('id="more-sum">{MORE_OPEN_LABEL}<');
    expect(f).not.toContain("'더 보기'; });");
  });
});

describe('7 상세 빈 상금 행은 숨긴다', () => {
  const base = { deadlineText: '12/25 마감', ddayLabel: 'D-17', tags: ['대학생'] };
  it('상금이 없으면 마감·자격 두 행', () => {
    expect(infoRows({ ...base, prize: null }).map((r) => r.label)).toEqual(['마감', '자격']);
    expect(infoRows({ ...base, prize: '  ' }).map((r) => r.label)).toEqual(['마감', '자격']);
  });
  it('상금이 있으면 세 행, 자격은 비어도 줄이 있다', () => {
    expect(infoRows({ ...base, prize: '500만원' }).map((r) => r.label)).toEqual(['마감', '자격', '상금']);
    expect(infoRows({ ...base, tags: [], prize: null })[1]!.value).toBe('원문에서 확인해 주세요');
  });
});
