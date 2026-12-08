// 12/08 27회차 r1 감점 (가) — 내 정보 「저장한 대회가 아직 없어요」 빈 상태에 행동 버튼 1개(미니앱 ME_EMPTY_GO 「대회 찾아보기」와 같은 글자, 대회 찾기로 간다)
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { SCREEN_COPY } from '@gonggokok/core';

const src = (p: string) => readFileSync(p, 'utf8');
const MINIAPP_EMPTY_GO = '대회 찾아보기'; // ~/dev/gonggo-appsintoss/src/prep/screens.ts ME_EMPTY_GO 바이트

describe('내 정보 저장 빈 상태 행동 버튼', () => {
  it('소스: saved-empty 안에 한 줄 다음 「대회 찾아보기」 링크 1개', () => {
    const s = src('src/components/MeScreen.astro');
    const i = s.indexOf('id="saved-empty"');
    const block = s.slice(i, s.indexOf('</div>', i));
    expect(block).toContain('{SAVED.empty}');
    expect(SCREEN_COPY.saved.empty).toBeTruthy();
    expect(block).toContain('href="/find/"');
    expect(block.split('<a ').length - 1).toBe(1);
    expect(block).toContain('ME_EMPTY_GO');
    expect(s).toContain(`ME_EMPTY_GO = '${MINIAPP_EMPTY_GO}'`);
  });
  it('dist: 빈 상태 칸 안 버튼 1개 + 글자 = 미니앱, 주 버튼(.cta)은 여전히 0', () => {
    if (!existsSync('dist/me/index.html')) return;
    const h = src('dist/me/index.html');
    const i = h.indexOf('id="saved-empty"');
    const block = h.slice(i, h.indexOf('</div>', i));
    expect(block.split('<a ').length - 1).toBe(1);
    expect(block).toContain(`>${MINIAPP_EMPTY_GO}</a>`);
    expect(h).not.toMatch(/class="cta"/);
  });
});
