// 12/08 U9 2차 판정 웹 몫 — ① 잠금 준비 화면 제목은 core draftTitle 그대로 ② 내 정보에 주 버튼 없음(core me.cta null)
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { SCREEN_COPY, titleNameFull } from '@gonggokok/core';
import { draftView } from '../src/application/draftFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const ok = { kind: 'ok', preview: { heading: '개요', text: '본문', truncated: true }, headings: ['개요', '다음'] } as const;

describe('1 잠금(무료 다 씀) 준비 화면 제목 = core draftTitle', () => {
  it('free=false A 제목 = core 값, 「맛보기」 낱말 없음', () => {
    const name = '가 공모전';
    const want = SCREEN_COPY.prep.draftTitle!.replace('{name}', titleNameFull(name));
    const v = draftView({ ready: true, name, allowed: true, free: false, result: ok })!;
    expect(v.title).toBe(want);
    expect(v.title).not.toContain('맛보기');
  });
  it('문 코드에 「초안 맛보기예요」 리터럴이 없다', () => {
    expect(src('src/application/draftFlow.ts')).not.toContain('초안 맛보기예요');
  });
});

describe('2 내 정보 주 버튼 없음(core me.cta null)', () => {
  it('core me.cta는 null', () => {
    expect(SCREEN_COPY.me.cta).toBeNull();
  });
  it('MeScreen 소스에 주 버튼·고정 바가 없다', () => {
    const s = src('src/components/MeScreen.astro');
    expect(s).not.toContain('me-cta');
    expect(s).not.toContain('meCtaFor');
    expect(s).not.toContain('class="cta"');
  });
  it('dist 내 정보에 주 버튼 0 + 행 글자 = core', () => {
    if (!existsSync('dist/me/index.html')) return;
    const h = src('dist/me/index.html');
    expect(h).not.toMatch(/class="cta"/);
    expect(h).not.toContain('내 맞는 대회 보기');
    for (const t of [SCREEN_COPY.me.savedRow, SCREEN_COPY.me.answersRow, SCREEN_COPY.me.subRow, SCREEN_COPY.me.cancelRow]) expect(h).toContain(t);
  });
});
