// 12/08 웹 14회차 r1 — 미니앱 12회차 r1에서 나온 세 문 공통 결정(core 26af404·3dbfb75·92e3ccd·2a515a3).
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SCREEN_COPY, DRAFT_COPY } from '@gonggokok/core';
import { findRows } from '../src/application/findFlow.ts';
import { RETURN_SUB, returnSubFor } from '../src/application/returning.ts';
import { freeLeftLineFor } from '../src/application/draftFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const ANS = JSON.stringify({ situation: 'student', interest: 'it', goal: 'prize' });

describe('1 찾기 정렬 — 오늘 마감(D-day)이 맨 앞, 화면 쪽 재정렬 0', () => {
  const T = '2026-12-08';
  const row = (name: string, deadline: string | null) => ({ name, deadline, category: '공모전', slug: name, aiUse: 'UNSTATED' }) as never;
  it('「마감 가까운 순」 첫 행은 오늘 마감', () => {
    const out = findRows([row('내일', '2026-12-09'), row('오늘', T), row('상시', null)], { text: '', chip: 'all', sort: 'soon' }, T) as { name: string }[];
    expect(out[0].name).toBe('오늘');
  });
  it('FindScreen은 core findRows 결과를 그대로 쓴다(.sort( 없음, 옛 「맨 뒤」 말 없음)', () => {
    const f = src('src/components/FindScreen.astro');
    expect(f).not.toMatch(/\.sort\(/);
    expect(f).not.toContain('오늘 마감은 맨 뒤');
    expect(f).toContain('findRows(');
  });
});

describe('2 돌아온 사용자 첫 화면 보조 문장 = home.returnSub', () => {
  it('답이 있으면 returnSub, 없으면 null(home.sub 그대로)', () => {
    expect(RETURN_SUB).toBe(SCREEN_COPY.home.returnSub);
    expect(returnSubFor(ANS)).toBe(SCREEN_COPY.home.returnSub);
    expect(returnSubFor(null)).toBeNull();
  });
  it('재방문 시 실제 작업 종류에 맞춰 저마다 다른 보조 문장을 붙인다',()=>{
    const idx=src('src/pages/index.astro');
    expect(idx).toContain("it.kind === 'frame' ? HOME_SHELF_COPY.frameSub : HOME_SHELF_COPY.savedSub");
    expect(idx).toContain('continueHrefOf(it)');
    expect(idx).toContain('more.hidden = savedN <= savedShown');
  });
});

describe('3 C 준비 화면 무료 남음 한 줄(draftFreeLeft)', () => {
  it('C이면서 무료가 남았을 때만', () => {
    expect(freeLeftLineFor('C', true)).toBe(DRAFT_COPY.draftFreeLeft);
    expect(freeLeftLineFor('C', false)).toBeNull();
    expect(freeLeftLineFor('A', true)).toBeNull();
    expect(freeLeftLineFor('B', true)).toBeNull();
  });
  it('StartFrame이 그 줄을 그린다', () => {
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('freeLeftLineFor');
    expect(f).toContain('id="free-left"');
  });
  it('C 준비 틀은 무료를 쓰지 않는다(shouldConsumeFree 그대로)', () => {
    expect(src('src/application/draftFlow.ts')).toMatch(/shouldConsumeFree[^\n]*v\.state === 'A'/);
  });
});

describe('4 A 준비 화면 끝 글자 링크 사이 간격', () => {
  it('링크 줄은 줄 나눔·간격 16', () => {
    expect(src('src/components/StartFrame.astro')).toMatch(/\.draft-srcrow \{[^}]*flex-direction: column/);
  });
});

describe('5 상세 배지 한 꼴(테두리 없음, 색으로만 구분)', () => {
  it('AI 배지와 자격·마감 배지가 같은 radius·padding·글자', () => {
    const l = src('src/layouts/Layout.astro');
    const d = src('src/components/DetailFit.astro');
    const shape = (s: string, sel: string) => (s.match(new RegExp(`\\${sel} \\{([^}]*)\\}`)) ?? [])[1] ?? '';
    const pick = (b: string) => ['padding', 'border-radius', 'font-size'].map((k) => (b.match(new RegExp(`${k}: ([^;]+);`)) ?? [])[1]);
    expect(pick(shape(l, '.badge'))).toEqual(pick(shape(d, '.fit-badge')));
    expect(shape(l, '.badge')).not.toMatch(/border:/);
    expect(shape(d, '.fit-badge')).not.toMatch(/border:/);
  });
});

describe('6 맞는 대회 카드 — 둘째 줄 이유, 자격 배지는 그 아래', () => {
  it('템플릿 순서: 제목 → 이유 → 자격 배지 → 마감·주최', () => {
    const p = src('src/components/StartPicks.astro');
    const tpl = p.slice(p.indexOf('<template id="card-tpl">'), p.indexOf('</template>'));
    const at = (s: string) => tpl.indexOf(s);
    expect(at('class="name"')).toBeGreaterThan(-1);
    expect(at('class="why"')).toBeGreaterThan(at('class="name"'));
    expect(at('class="vd"')).toBeGreaterThan(at('class="why"'));
    expect(at('class="meta')).toBeGreaterThan(at('class="vd"'));
    expect(tpl.slice(tpl.indexOf('class="head"'), tpl.indexOf('</div>'))).not.toContain('class="vd"');
  });
});

describe('7 화면 위 여백 — 제목 위 그래픽 시작 높이 한 값', () => {
  it('상세·구독·준비 그래픽 위 여백이 모두 0', () => {
    const top = (css: string, sel: string) => (css.match(new RegExp(`\\${sel} \\{[^}]*margin: (\\d+)(?:px)? `)) ?? [])[1];
    expect(top(src('src/layouts/Layout.astro'), '.d-hero')).toBe('0');
    expect(top(src('src/components/StartSubscribeDecision.astro'), '.sd-hero')).toBe('0');
    expect(src('src/components/StartFrame.astro')).not.toMatch(/\.f-hero \{[^}]*margin/);
  });
});

describe('8 구독 결정 — 초안 없는 길(k=f) 제목은 core subscribe.frameTitle', () => {
  it('data-frame-title 출처가 frameTitle', () => {
    expect(SCREEN_COPY.subscribe.frameTitle).toBeTruthy();
    const s = src('src/components/StartSubscribeDecision.astro');
    expect(s).toMatch(/data-frame-title=\{SUB\.frameTitle\}/);
  });
});
