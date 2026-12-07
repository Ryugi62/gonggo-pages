// 12/07 웹 독립 검수(r1·r2) 막힘 2·감점 4 — 같은 core 꼴로 세 문 공통. 순수 판정은 이 시험이, 화면 배선은 소스 검사가 잡는다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { EMPTY_STATE } from '@gonggokok/core';
import { shouldConsumeFree, showAiCopy, draftRowsOf, type DraftView } from '../src/application/draftFlow.ts';
import { stepPick, metaLine } from '../src/application/picksNav.ts';

const view = (o: Partial<DraftView>): DraftView => ({
  state: 'A', title: 't', note: null, heading: null, body: null, sections: [], lockedHeadings: [], forbiddenLine: null, showFrame: false,
  cta: { kind: 'subscribe', label: null }, ...o,
});
const frameSrc = readFileSync('src/components/StartFrame.astro', 'utf8');
const picksSrc = readFileSync('src/components/StartPicks.astro', 'utf8');

describe('막힘 1 — B(AI 금지)에는 AI 버튼이 없다', () => {
  it('showAiCopy: B만 false', () => {
    expect(showAiCopy(view({ state: 'B' }))).toBe(false);
    expect(showAiCopy(view({ state: 'C' }))).toBe(true);
    expect(showAiCopy(null)).toBe(true);
  });
  it('화면이 B에서 #copy-ai를 지운다', () => {
    expect(frameSrc).toContain('showAiCopy(');
    expect(frameSrc).toMatch(/copy-ai'\)\.remove\(\)|copy-ai[^\n]*remove\(\)/);
  });
});

describe('막힘 2 — 카드 넘김: 점 버튼·←/→, 주 버튼은 보이는 카드', () => {
  it('stepPick: ←/→는 끝에서 멈추고 Home/End', () => {
    expect(stepPick(0, 'ArrowRight', 3)).toBe(1);
    expect(stepPick(2, 'ArrowRight', 3)).toBe(2);
    expect(stepPick(1, 'ArrowLeft', 3)).toBe(0);
    expect(stepPick(0, 'ArrowLeft', 3)).toBe(0);
    expect(stepPick(0, 'End', 3)).toBe(2);
    expect(stepPick(2, 'Home', 3)).toBe(0);
    expect(stepPick(1, 'a', 3)).toBeNull();
  });
  it('점은 접근성 라벨 있는 버튼, 누르면 그 카드로, 키 이벤트를 듣는다', () => {
    // 8회차 r1: 점·키 넘김을 뺐다 — 「다른 맞는 대회」 행(button.row)을 누르면 그 카드(goTo)
    expect(picksSrc).toContain("createElement('button')");
    expect(picksSrc).toContain('goTo(k)');
    expect(picksSrc).not.toContain("'keydown'");
  });
  it('주 버튼 주소는 활성 카드의 hrefs[active]', () => {
    expect(picksSrc).toContain("hrefs[i] ?? '/start/'");
  });
});

describe('감점 3 — 초안 본문은 core skeletonRows', () => {
  it('이름표 + 글 줄, 「- 」·「**」 없음', () => {
    const rows = draftRowsOf('- **쓸 것:** 지원 동기\n- 넣을 근거: 수상 이력\n\n- 예시 문장: 저는 ...');
    expect(rows).toEqual([
      { label: '쓸 것', text: '지원 동기' }, { label: '넣을 근거', text: '수상 이력' }, { label: '예시 문장', text: '저는 ...' },
    ]);
    for (const r of rows) { expect(r.text).not.toContain('**'); expect(r.text.startsWith('-')).toBe(false); }
  });
  it('화면이 본문을 통째 textContent로 넣지 않고 줄로 그린다', () => {
    expect(frameSrc).toContain('draftRowsOf(');
    expect(frameSrc).not.toContain("$('draft-p').textContent");
  });
});

describe('감점 4 — 카드 이유 core pickWhy · 메타 한 줄', () => {
  it('문 쪽 이유 거르기 코드 없음, core pickWhy 사용', () => {
    expect(picksSrc).toContain('pickWhy(');
    expect(picksSrc).not.toContain("startsWith('자격 조건')");
    expect(picksSrc).not.toContain('whys.find');
  });
  it('metaLine: 이유가 상금이면 상금을 뺀다', () => {
    const l = { category: '공모전', prize: '1,000만원', organizer: '주최' };
    expect(metaLine(l, '상금 최고 1,000만원')).toBe('공모전 · 주최');
    expect(metaLine(l, '이력서에 쓰는 대회')).toBe('공모전 · 1,000만원 · 주최');
    expect(metaLine(l, null)).toBe('공모전 · 1,000만원 · 주최');
  });
  it('메타 줄은 한 줄 말줄임(넘침 0)', () => {
    expect(picksSrc).toMatch(/\.meta\s*\{[^}]*font-size: 14px/);   // 12/07 재검수: 메타는 마감 · 주최 한 줄(줄바꿈 허용, 카드 높이는 내용만큼)
    expect(picksSrc).toMatch(/\.head\s*\{[^}]*min-width: 0/);
    expect(picksSrc).toMatch(/\.cards \{/);
  });
});

describe('감점 5 — 무료 1개는 A에서만 쓴다', () => {
  it('shouldConsumeFree: 초안 전체가 보이는 A만', () => {
    expect(shouldConsumeFree(view({ state: 'A', sections: [{ heading: 'h', body: 'b' }] }))).toBe(true);
    expect(shouldConsumeFree(view({ state: 'A', heading: 'h', body: 'b' }))).toBe(false);
    expect(shouldConsumeFree(view({ state: 'B' }))).toBe(false);
    expect(shouldConsumeFree(view({ state: 'C' }))).toBe(false);
  });
  it('꺼짐(null)이면 기존대로 소모', () => expect(shouldConsumeFree(null)).toBe(true));
  it('화면이 B·C는 읽기 전용 저장소로 연다', () => {
    expect(frameSrc).toContain('shouldConsumeFree(');
    expect(frameSrc).toContain('readOnlyStore');
  });
});

describe('감점 6 — 빈 상태 그림은 core EMPTY_STATE', () => {
  it('core 그림은 📬(u1F4EC)', () => expect(EMPTY_STATE.emoji).toContain('u1F4EC'));
  it('준비 화면의 빈·오류 꼴이 EMPTY_STATE.emoji를 쓰고 그림 주소를 직접 쓰지 않는다', () => {
    expect(frameSrc).toContain('EMPTY_STATE');
    const missing = frameSrc.slice(frameSrc.indexOf('id="missing"'), frameSrc.indexOf('id="err"'));
    expect(missing).not.toContain('3d-emojis');
    expect(missing).toContain('EMPTY_GRAPHIC.missing');   // 9회차 r1: 우체통 돌려쓰기 금지 — 뜻마다 다른 그림(emptyGraphics.ts 한 곳)
  });
});
