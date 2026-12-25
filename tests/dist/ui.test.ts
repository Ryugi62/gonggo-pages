import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';

// SPEC §8 UI 수용기준 10항 ↔ 테스트 1:1 (10/14 규칙 감사 #1). 번호 = SPEC §8 번호.
// 수동 판정(2 스텝 구성의 시각 확인·5 캡처·6 위치·7 근거 접힘의 시각·8 문안)은 SPEC에 「수동 — UI검수 기록」로 표시하고 볼트 UI검수 파일에 판정을 남긴다.
const aws = process.env.DEPLOY_TARGET === 'aws';
const read = (f: string) => readFileSync(f, 'utf8');
const slug = readdirSync('dist/g').sort()[0];
const pages: Record<string, string> = { home: 'dist/index.html', detail: `dist/g/${slug}/index.html`, check: 'dist/check/index.html' };
if (aws) pages.pro = 'dist/pro/index.html';
const css = (s: string) => (s.match(/<style[^>]*>[\s\S]*?<\/style>/g) ?? []).join('\n');

describe('SPEC §8 UI 수용기준 — 자동 검사 가능 항목', () => {
  it.each(Object.entries(pages))('1 모바일 퍼스트·10 성능: %s — viewport(확대 차단 없음)·외부 의존 0', (_n, f) => {
    const s = read(f);
    expect(s).toMatch(/<meta name="viewport" content="width=device-width, initial-scale=1"/);
    expect(s).not.toMatch(/user-scalable=no|maximum-scale=1\b/);
    expect(s).not.toMatch(/<script[^>]+src="https?:\/\//);
    expect(s).not.toMatch(/<link[^>]+rel="stylesheet"[^>]+href="https?:/);
    expect(s).not.toMatch(/@import|fonts\.googleapis|cdn\./);
  });
  it('1 본문 폭 ≤720px 중앙', () => {
    expect(css(read(pages.detail))).toMatch(/\.wrap\{[^}]*max-width:720px;margin:0 auto/);
  });
  it.each(Object.entries(pages))('3 타이포: %s — 본문 16px · 12px 미만 글자 0 · 굵기 300 이하 0', (_n, f) => {
    const c = css(read(f));
    expect(c).toMatch(/body\{[^}]*font:16px\/1\.[56]/);
    expect(c).not.toMatch(/font-size:\s*(?:[0-9]|1[01])(?:\.\d+)?px/);
    expect(c).not.toMatch(/font-weight:\s*[123]00\b/);
  });
  it('4·5 터치 목표: 버튼 min-height ≥52px(≥44), 하단 고정 CTA 높이 ≥52px·전폭 바', () => {
    const c = css(read(pages.detail));
    expect(c).toMatch(/\.btn\{[^}]*min-height:52px/);
    expect(c).toMatch(/\.cta\{[^}]*height:56px/);
    expect(c).toMatch(/\.cta-bar\{[^}]*position:fixed[^}]*bottom:0[^}]*left:0[^}]*right:0/);
  });
  it('5 하단 고정 CTA: 상세 = 「원문 공고 보기」 1개, btn primary 0 (캘린더는 보조)', () => {
    const s = read(pages.detail);
    expect((s.match(/class="cta"/g) ?? []).length).toBe(1);
    expect(s).toMatch(/class="cta"[^>]*>(?:원문 공고 보기|접수 중인 (?:공모전|해커톤|지원사업|장학|대외활동) [\d,]+건 보기)</); // 열림=원문, 마감=열린 공고 목록(SPEC §32)
    expect(s).not.toMatch(/class="btn primary/);
  });
  it('6 숫자 먼저: 상세 첫 카드 = D-n(.big ≥28px)', () => {
    const s = read(pages.detail);
    const card = s.indexOf('class="info-rows"');   // 5회차: 판정 배지 → 정보 행 3줄(마감 날짜 · D-n)
    expect(card).toBeGreaterThan(0);
    // 16회차 r1·22회차 r1: 마감 행의 D-n은 목록과 같은 색 규칙의 글자(<span class="dn …">D-n</span>) — 첫 행 값이 날짜 · D-n 이거나 마감 표기
    // 마감된 공고는 판정 자리가 「마감됐어요」이고 첫 행이 마감 날짜(D-n 없음)
    const head = s.slice(card, card + 600).replace(/<span class="nb">([^<]*)<\/span>/g, '$1');   // 한 줄로 묶은 칸(§79)은 벗기고 글자만
    if (/class="fit-badge no">마감됐어요</.test(s)) expect(head).toMatch(/class="il">마감<\/span><span class="iv">(?:\d{4}년 )?\d+월 \d+일/); // 해가 바뀌면 지난해 마감에 연도가 붙는다(formatDate)
    else expect(head).toMatch(/class="iv">[^<]*(?:<span class="dn[^"]*">)?(?:D-|마감)/);
    expect(css(s)).toMatch(/\.bd\{[^}]*border-radius:8px/);
  });
  it('6 /pro는 무료 안내(가격 카드 폐지)', () => {
    if (!aws) return;
    const s = read(pages.pro);
    expect(s).not.toContain('data-arm=');
    expect(s).toContain('공고콕은 모두 무료예요');
  });
  it('7 근거는 접힘: 모든 <details>는 닫힘(open 속성 0)', () => {
    for (const f of Object.values(pages)) {
      const s = read(f);
      expect(s, f).not.toMatch(/<details[^>]*\sopen/);
    }
    expect(read('dist/week/index.html')).toContain('<details'); // 상세·홈은 못 찾은 조항 줄을 숨겨 details가 없을 수 있다(SPEC §35 AC-145)
  });
  it('9 색: 다크 대응 + 포커스 outline 제거 없음', () => {
    const c = css(read(pages.detail));
    expect(c).toContain('prefers-color-scheme:dark');
    expect(c).not.toMatch(/outline:\s*(none|0)\b/);
  });
  it('1·3·4·5·9·10 ui_audit.py: 4 대표 페이지 fail 0', () => {
    const audit = `${homedir()}/jarvis/_system/ui_audit.py`;
    if (!existsSync(audit)) return; // 볼트 밖 환경(CI)에서는 위 정적 검사만
    for (const f of Object.values(pages)) {
      const r = spawnSync('python3', [audit, f, '--json'], { encoding: 'utf8' });
      const j = JSON.parse(r.stdout);
      expect(j.summary.fail, `${f} ${r.stdout.slice(0, 400)}`).toBe(0);
    }
  }, 60_000);
});

import { execSync } from 'node:child_process';
// SPEC §18 AC-60·61·62 — 산출 HTML 전체 대상
describe('SPEC §18 감사 2차 — dist 전수', () => {
  const htmls = execSync('find dist -name "*.html"', { encoding: 'utf8' }).trim().split('\n');
  it('AC-60 이중 엔티티 0', () => {
    const bad = htmls.filter((f) => /&amp;(#\d+|#x[0-9a-f]+|lt|gt|quot|amp);/i.test(readFileSync(f, 'utf8')));
    expect(bad).toEqual([]);
  }, 60_000);   // 1만 장 전수라 다른 시험과 나란히 돌면 5초를 넘는다
  it('AC-62 btn primary 0 (홈·목록·상세·체커)', () => {
    const bad = htmls.filter((f) => !f.includes('/404') && /class="btn primary(?! block" id="(?:read|sub)-send")/.test(readFileSync(f, 'utf8'))); // 읽는 법 폼 제출 버튼 2개는 주 색(SPEC §35 AC-147)
    expect(bad).toEqual([]);
  }, 60_000);
  it('AC-61 체커: 오류·빈 상태·뒤로 문안이 번들에 있다', () => {
    const s = readFileSync('dist/check/index.html', 'utf8') + readdirSync('dist/_astro').filter((f) => f.endsWith('.js')).map((f) => readFileSync(`dist/_astro/${f}`, 'utf8')).join('');
    expect(s).toContain('공고를 불러오지 못했어요');
    expect(s).toContain('아직 맞는 공고가 없어요');
    expect(s).toContain('id="back"');
  });
});

describe('AC-66 캘린더 재방문 비콘 (C5)', () => {
  it('상세에 from=cal 판별 + load 뒤 지연 + /intent/cal/return/<slug>', () => {
    const s = read(pages.detail);
    expect(s).toMatch(/from=cal/);
    expect(s).toMatch(/addEventListener\('load'/);
    expect(s).toMatch(/setTimeout\([\s\S]{0,200}1500/);
    expect(s).toContain("/intent/cal/return/'+slug");
    expect(s).toContain(JSON.stringify(slug)); // define:vars 로 슬러그가 값으로 들어간다
  });
});
