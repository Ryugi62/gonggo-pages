// U4 — 초안 맛보기·구독 결정 산출물: 가격 숫자 0, 키 0, 주 버튼 하나, noindex, 실서비스 빌드에서 초안은 꺼짐(DRAFT_READY)
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const page = (p: string) => readFileSync(`dist${p}index.html`, 'utf8');

describe('U4 /start/subscribe/ 구독 결정', () => {
  const s = page('/start/subscribe/');
  it('가격 숫자·「원」 꼴 0, 3D 🎫 하나, 주 색 버튼 클래스 0, noindex', () => {
    expect(s).not.toMatch(/\d[\d,]*\s*원/);
    expect((s.match(/3d-emojis\/u1F3AB\.png/g) ?? []).length).toBe(1);
    expect(s).not.toContain('btn primary');
    expect(s).toContain('<meta name="robots" content="noindex"');
  });
  it('core 글자(제목·webNote·webQr·link)와 하단 고정 주 버튼 하나', () => {
    expect(s).toContain('커피 한 잔 값');
    expect(s).toContain('구독은 토스 앱에서 해요');
    expect(s).toContain('휴대폰 카메라로 찍으면 토스 앱에서 이어져요');
    expect(s).toContain('다른 대회 먼저 볼게요');
    expect((s.match(/id="sd-cta"/g) ?? []).length).toBe(1);
  });
});

describe('U4 준비 틀 화면의 초안 자리', () => {
  const s = page('/start/frame/');
  it('초안 자리 하나·주 버튼 하나·가격 숫자 0', () => {
    expect((s.match(/id="draft"/g) ?? []).length).toBe(1);
    expect((s.match(/id="draft-cta"/g) ?? []).length).toBe(1);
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
