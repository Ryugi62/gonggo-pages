import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { subscriptionOffer } from '@gonggokok/core';
import { planFunnelPath } from '../src/application/funnel.ts';

// SPEC §54 구독 메인 v4(2026-12-04) — 웹 입구 잠김 화면이 앱 문과 같은 구독 약속을 말하고, 가격 숫자는 없다(11/24 「가격 숨겨」).
const src = readFileSync(new URL('../src/components/StartFrame.astro', import.meta.url), 'utf8');

describe('§54 구독 잠김 화면', () => {
  it('계측 경로 — 메일 구독(/intent/sub/)과 겹치지 않는 /intent/plan/', () => {
    expect(planFunnelPath('LOCK')).toBe('/intent/plan/lock');
    expect(planFunnelPath('DOOR')).toBe('/intent/plan/door');
  });
  it('AC-4 혜택 3줄·CTA·부제는 core subscriptionOffer(web)에서 온다(문장 하드코딩 0)', () => {
    expect(src).toMatch(/subscriptionOffer\('web'\)/);
    expect(src).toMatch(/OFFER\.benefits\.map/);
    expect(src).toMatch(/OFFER\.cta/);
    expect(src).toMatch(/OFFER\.headline/);
    expect(src).not.toContain('마감 순으로 낼 만한 공고를 모아 봐요');
  });
  it('AC-4 「토스 앱 공고콕 구독하면」 머리줄, 이름 복사 유지', () => {
    expect(src).toContain('토스 앱 공고콕 구독하면');
    expect(src).toContain('id="copy-name"');
  });
  it('AC-4·AC-5 잠김 보기와 CTA 누름이 계측된다', () => {
    expect(src).toMatch(/planFunnelPath\('LOCK'\)/);
    expect(src).toMatch(/data-intent=\{planFunnelPath\('DOOR'\)\}/);
  });
  it('웹 약속 문장에 가격 숫자 0', () => {
    const o = subscriptionOffer('web');
    expect([o.headline, ...o.benefits, o.cta].join(' ')).not.toMatch(/\d[\d,]*\s*원|₩/);
  });
});
