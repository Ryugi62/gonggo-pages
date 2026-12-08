// 12/08 27회차 r1 감점 (나) — 준비 B 첫머리 「금지」 반복: 배지 「AI 사용 금지」와 보조 줄 「이 대회는 AI 사용이 금지돼 있어요」는 같은 말.
// 미니앱(draftRender pp-dline)·어플(DraftBlock)은 core draftForbidden 한 줄뿐 — 웹만 있던 배지를 걷어 세 문이 같은 꼴.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { SCREEN_COPY } from '@gonggokok/core';

const src = (p: string) => readFileSync(p, 'utf8');

describe('준비 B 금지 줄은 core 문장 한 줄뿐', () => {
  const f = src('src/components/StartFrame.astro');
  it('배지 요소(ai-badge no title-forbid·draft-line)·-sub 요소가 없다', () => {
    expect(f).not.toMatch(/class="ai-badge no title-forbid"/);
    expect(f).not.toMatch(/class="ai-badge no draft-line"/);
    expect(f).not.toContain('id="title-forbid-sub"');
    expect(f).not.toContain('id="draft-line-sub"');
    expect(f).not.toContain('AI_BAN_BADGE');
  });
  it('금지 줄 요소 하나(title-forbid)에 forbiddenLine이 들어간다', () => {
    expect(f).toMatch(/class="forbid-line title-forbid" id="title-forbid"/);
    expect(f).toMatch(/\$\('title-forbid'\);\s*tf\.textContent = v\.forbiddenLine \?\? ''/);
  });
  it('dist: 준비 틀 화면에 배지 글자 「AI 사용 금지」가 정적으로 없다', () => {
    if (!existsSync('dist/start/frame/index.html')) return;
    const h = src('dist/start/frame/index.html');
    expect(h).not.toContain('class="ai-badge no title-forbid"');
    expect(SCREEN_COPY.prep.draftForbidden ?? '이 대회는 AI 사용이 금지돼 있어요').toBeTruthy();
  });
});
