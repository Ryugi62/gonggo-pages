// 준비 화면 완성본 — 초안 자리, 키 0, 가격 0, 옛 구독 주소
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const page = (p: string) => readFileSync(`dist${p}index.html`, 'utf8');

describe('옛 구독 주소', () => {
  it('/start/subscribe/는 준비 화면으로 넘기고 색인되지 않는다', () => {
    const s = page('/start/subscribe/');
    expect(s).toContain('/start/frame/'); expect(s).toContain('noindex'); expect(s).not.toMatch(/\d[\d,]*\s*원|커피 한 잔|토스 앱/);
  });
});

describe('U4 준비 틀 화면의 초안 자리', () => {
  const s = page('/start/frame/');
  it('초안 자리 하나·만들기 버튼 하나·가격 숫자 0', () => {
    expect((s.match(/id="draft"/g) ?? []).length).toBe(1);
    expect((s.match(/id="draft-make"/g) ?? []).length).toBe(1);
    expect(s).not.toMatch(/\d[\d,]*\s*원/);
  });
  it('API 키 꼴이 번들·페이지 어디에도 0 (AIza·GEMINI_API_KEY)', () => {
    const files = readdirSync('dist/_astro').filter((f) => f.endsWith('.js')).map((f) => `dist/_astro/${f}`);
    for (const f of [...files, 'dist/start/frame/index.html', 'dist/start/subscribe/index.html']) {
      const t = readFileSync(f, 'utf8');
      expect(t, f).not.toMatch(/AIza[0-9A-Za-z_-]{20}/);
      expect(t, f).not.toContain('GEMINI_API_KEY');
    }
  });
});
