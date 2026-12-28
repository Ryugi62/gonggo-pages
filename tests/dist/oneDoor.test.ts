import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

// 12/23 무료 전환 — 완성본 전체에 토스 앱으로 가는 길과 유료 글자가 없다
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const all = walk('dist');
const text = all.filter((f) => /\.(html|js|json|txt|xml|ics|css)$/.test(f));
const read = (f: string) => readFileSync(f, 'utf8');
const LEGAL = ['dist/terms/index.html', 'dist/refund/index.html', 'dist/privacy/index.html'];
/** 화면에 보이는 글자만 — 스크립트·꾸밈 뺌 */
const seen = (h: string) => h.replace(/<(script|style)\b[\s\S]*?<\/\1>/g, ' ').replace(/<[^>]+>/g, ' ');

describe('토스 앱으로 가는 길 0', () => {
  it('모든 파일에 토스 앱 주소·앱 문 기록 0', () => {
    const bad: string[] = [];
    for (const f of text) if (/minion\.toss\.im|intoss(?:-private)?:\/\/|onelink\.me|data-intoss|data-intent="\/intent\/app-card"|data-bridge-card/.test(read(f))) bad.push(f);
    expect(bad.slice(0, 5)).toEqual([]);
  }, 240_000);
});

describe('유료 글자 0', () => {
  it('우리 화면(공고 상세 밖)에 구독 권유·잠금·횟수 무료 글자 0', () => {
    const bad: string[] = [];
    for (const f of all.filter((x) => x.endsWith('.html') && !x.startsWith('dist/g/') && !LEGAL.includes(x))) {
      const m = seen(read(f)).match(/구독하면|구독하기|구독은 |무료 1회|무료 1개|무료로 연|이번 달 무료|잠긴|커피 한 잔|토스 앱에서/);
      if (m) bad.push(`${f}: ${m[0]}`);
    }
    expect(bad.slice(0, 5)).toEqual([]);
  }, 120_000);
  it('공고 상세에도 우리가 붙이던 구독·잠금 글자 0', () => {
    const bad: string[] = [];
    for (const f of all.filter((x) => /^dist\/g\/.*\.html$/.test(x))) { const m = seen(read(f)).match(/토스 앱에서 (?:이 공고|공고콕|구독|이어)|이번 달 무료|무료로 연 틀/); if (m) bad.push(`${f}: ${m[0]}`); }
    expect(bad.slice(0, 5)).toEqual([]);
  }, 120_000);
  it('약관·환불 안내 밖 전체에 옛 가격 0', () => {
    const bad = text.filter((f) => !LEGAL.includes(f) && /19,900|49,000|4,895원|창립가|Pro 사전|Pro가 열리면/.test(read(f)));
    expect(bad.slice(0, 5)).toEqual([]);
  }, 240_000);
  it('/pro/는 무료 안내로 남아 있고 폼·결제 0', () => {
    const h = read('dist/pro/index.html');
    expect(seen(h)).toContain('무료');
    expect(h.replace(/<header[\s\S]*?<\/header>/, '')).not.toMatch(/<form|<table|<input|id="pro"|api\/pro-request|static\.toss\.im/);
  });
  it('약관·환불·처리방침은 그대로 존재', () => { for (const f of LEGAL) expect(existsSync(f), f).toBe(true); });
});

describe('맨 위로 안정(11/24 walk: 홈에서 행 여백 변화→스크롤 보정→버튼 깜빡임)', () => {
  it('보정을 끈 규칙(overflow-anchor:none)도 원인(행 폭 변화)과 함께 없다(SPEC §35 AC-141)', () => {
    expect(read('dist/index.html')).not.toMatch(/overflow-anchor:\s*none/);
  });
});

describe('주소·메모 불변', () => {
  it('관리자 메모 제목·비공개 g-7857fd5e 없음', () => {
    expect(existsSync('dist/g/g-7857fd5e/index.html')).toBe(false);
  });
  it.skipIf(!process.env.GK_LIVE_SITEMAP)('사이트맵 주소가 라이브에서 소멸 0', () => {
    const loc = (s: string) => new Set(s.match(/<loc>(.*?)<\/loc>/g));
    const live = loc(readFileSync(process.env.GK_LIVE_SITEMAP!, 'utf8'));
    const now = loc(read('dist/sitemap.xml'));
    const gone = [...live].filter((u) => !now.has(u));
    expect(gone.length).toBe(0);
  });
});
