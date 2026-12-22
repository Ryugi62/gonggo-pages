// §55 의도 설계 판(SPEC 볼트 projects/공고콕-앱인토스-2026/SPEC-의도설계-2026-12-04): 같은 뜻 = 같은 값·같은 말, 첫 사용 과제 T1·T2.
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { APP_HOME_LINK, cssVariables, subscriptionOffer } from '@gonggokok/core';
import { TOSS_MINIAPP_URL, prepFrameLink, appDoorFor, appDoor, LOCK_SUB_NO_PREP } from '../src/domain/tossLink.ts';
import { badgeClassOfDday } from '../src/domain/freshness.ts';

const read = (p: string) => readFileSync(p, 'utf8');
const walk = (d: string): string[] => readdirSync(d).flatMap((n) => { const p = join(d, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

describe('§55 G1·G3 웹 → 앱 준비 틀 공고별 링크', () => {
  it('앱에 준비 틀이 있는 공고면 onelink(deep_link_value = 그 공고 준비 틀 스킴), 없으면 앱 첫 화면 공식 링크', () => {
    const set = new Set(['abc-1']);
    const u = new URL(prepFrameLink('abc-1', set));
    expect(u.host).toBe('toss.onelink.me');
    expect(u.searchParams.get('deep_link_value')).toBe('intoss://gonggokok/prep-frame.html?slug=abc-1');
    expect(prepFrameLink('zzz', set)).toBe(APP_HOME_LINK);
    expect(prepFrameLink('../x', new Set(['../x']))).toBe(APP_HOME_LINK);
  });
  it('앱 첫 화면 링크는 core 한 곳', () => { expect(TOSS_MINIAPP_URL).toBe(APP_HOME_LINK); });
  it('잠김 화면: 공고별 링크·버튼 문구(core cta/ctaHome)를 쓰고, 앱 목록은 /start/app-prep.json에서', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toContain("getSet('/start/app-prep.json')");
    expect(s).toContain('prepFrameLink(');
    expect(s).toContain('OFFER.ctaHome');
    expect(s).not.toContain('검색칸에 붙여 넣어 주세요');
    expect(subscriptionOffer('web').cta).toBe('토스 앱에서 이 공고 준비 틀 열기');
  });
  it('앱 준비 틀 목록 데이터: 비어 있지 않고 전부 웹 공고 slug', () => {
    const app = JSON.parse(read('data/app-prep-slugs.json')) as string[];
    const web = new Set((JSON.parse(read('data/listings.json')).listings as { slug: string }[]).map((l) => l.slug));
    expect(app.length).toBeGreaterThan(100);
    expect(app.filter((s) => !web.has(s))).toEqual([]);
    expect(read('src/pages/start/app-prep.json.ts')).toContain('app-prep-slugs.json');
  });
});

describe('§55 T1 첫 사용 과제 — 홈 → 추천 → 틀 = 이동 3', () => {
  const home = read('src/pages/index.astro');
  const find = read('src/components/FindScreen.astro');
  it('홈에서 조건 입력 없이 바로 탐색하고 추천 질문은 선택해서 연다',()=>{
    expect(home.match(/<FindScreen home \/>/g)).toHaveLength(1);
    expect(home).not.toContain('bottomCta=');
    expect(find).toContain('id="q"');
    expect(find).toContain('id="list-wrap"');
  });
  it('같은 행동 두 번 금지 — 홈 본문에 /start/ 행이 CTA와 겹치지 않는다 · 가격 암시(커피 한 잔) 0', () => {
    expect(home).not.toContain('<a class="row" href="/start/">');
    expect(home).not.toContain('커피 한 잔');
  });
  it('마감 임박 목록은 찾기 목록의 기본 순서로 이어진다(U5: 칩·순서 토글이 옛 「모두 보기」 행을 대신한다)', () => { expect(find).toContain('FIND_SORT_LINE'); expect(find).toContain('id="list-wrap"'); });
});

describe('§55 G4 색 토큰 한 곳 — core cssVariables', () => {
  const layout = read('src/layouts/Layout.astro');
  it('Layout :root 변수는 core cssVariables 출력(손으로 쓴 --text: # 정의 0)', () => {
    expect(layout).toContain("cssVariables('light')");
    expect(layout).toContain("cssVariables('dark')");
    expect(layout).not.toMatch(/--text:\s*#/);
    expect(cssVariables('light')).toContain('--on-brand:#ffffff;');
  });
  it('옛 이름(--blue·--card-hover·--ok-fg 등) 0 — 같은 뜻 두 이름 금지', () => {
    const files = [...walk('src'), ...walk('public').filter((f) => f.endsWith('.css'))].filter((f) => /\.(astro|ts|css)$/.test(f));
    const bad = files.filter((f) => /var\(--(blue|blue-weak|blue-text|card-hover|ok-fg|no-fg|warn-fg)\)/.test(read(f)));
    expect(bad).toEqual([]);
  });
  it('화면 소스의 hex 0(허용: theme-color 메타·HTML 엔티티 주석)', () => {
    const bad: string[] = [];
    for (const f of walk('src').filter((x) => /\.(astro|ts)$/.test(x))) {
      read(f).split('\n').forEach((line, i) => {
        if (/theme-color|&#0/.test(line)) return;
        if (/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b(?![\w-])/.test(line.replace(/https?:\/\/\S+/g, '').replace(/(href|id)=["'{`][^"'}`]*/g, '').replace(/#[a-z][\w-]*/g, ''))) bad.push(`${f}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });
});

describe('§55 G9 D-day 색 한 규칙 — 목록·상세·추천이 같은 경계', () => {
  it('D-day 빨강(soon) · D-1~3 주황(warn) · 그 뒤 회색 — core ddayToneOfDays(앱 AC-549 정본, 4회차)', () => {
    expect(badgeClassOfDday('D-day')).toBe('soon');
    expect(badgeClassOfDday('D-1')).toBe('warn');
    expect(badgeClassOfDday('D-3')).toBe('warn');
    expect(badgeClassOfDday('D-4')).toBe('');
    expect(badgeClassOfDday('D-8')).toBe('');
    expect(badgeClassOfDday('상시')).toBe('');
  });
  it('추천 카드가 같은 함수를 쓴다(자체 정규식 0)', () => {
    const s = read('src/components/StartPicks.astro');
    expect(s).toContain('badgeClassOfDday(');
    expect(s).not.toMatch(/\/\^D-\(day\|\[0-7\]\)\$\//);
  });
});

describe('§55 2회차 — 검수 1회차(68·65·77) 공통 지적', () => {
  it('잠김 화면에 어느 공고인지 이름 한 줄(r1·r2) — 스크립트가 채운다', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toContain('id="lock-name"');
    expect(s).toMatch(/\$\('lock-name'\)\.textContent = want\.name/);
  });
  it('틀 복사 버튼 한 쌍 — 앱과 같은 글자·같은 순서(왼쪽 보조 AI 점검, 오른쪽 주 틀 복사, r3)', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toContain('FRAME_COPY_LABEL.secondary');
    expect(s).toContain('FRAME_COPY_LABEL.primary');
    expect(s.indexOf('FRAME_COPY_LABEL.secondary')).toBeLessThan(s.indexOf('FRAME_COPY_LABEL.primary'));
    expect(s).not.toContain('AI용으로 복사하기');
  });
  it('홈 첫 화면은 마감 임박 목록이 먼저 — 다른 길(문과 빠른 조건·팀원)은 목록 뒤(r1·r2: 같은 과업 두 입구)', () => {
    const home = read('src/components/FindScreen.astro');   // U2: 옛 첫 화면 목록은 /find/로 옮겼고 U5가 검색·칩을 얹었다
    expect(home.indexOf('id="list-wrap"')).toBeLessThan(home.indexOf('find-more'));
    expect(home).not.toContain('start-door');
  });
  it('앱 문 글자는 core ctaHome 「토스 앱에서 공고콕 열기」 한 가지(r3)', () => {
    expect(read('src/domain/tossLink.ts')).toMatch(/label: WEB_OFFER\.ctaHome/);
  });
});

describe('§55 3회차 — 검수 2회차(79·70·76) 지적', () => {
  const s = read('src/components/StartFrame.astro');
  it('앱에 없는 공고는 이름을 이름 칸 한 곳에만(이름 두 번 금지, r3) · 바로 가는 공고는 이름 줄', () => {
    expect(s).toMatch(/if \(want && direct\) \{ \$\('lock-name'\)\.textContent = want\.name; \$\('lock-name'\)\.hidden = false; \}/);
  });
  it('약속 문장은 core 그대로(마침표 덧붙이지 않음 — 앱과 같은 글자, r3)', () => { expect(s).toContain('<p class="sub" id="lock-sub">{OFFER.headline}</p>'); });
  it('잠김 화면 아래 여백 — 이름 칸이 하단 고정 바에 가리지 않는다(r1·r3)', () => { expect(s).toMatch(/#locked \{ padding-bottom: 1[2-9]\dpx; \}/); });
});

describe('§55 4회차 — 검수 3회차(r1 74) 지적', () => {
  it('웹 답(gk_start) 중 같은 뜻 2개가 앱 링크에 실린다(r1·r3 심각도 3)', () => {
    const u = new URL(prepFrameLink('abc-1', new Set(['abc-1']), { hours: 'mid', place: 'online' }));
    expect(u.searchParams.get('deep_link_value')).toBe('intoss://gonggokok/prep-frame.html?slug=abc-1&h=mid&p=online');
    const s = read('src/components/StartFrame.astro');
    expect(s).toMatch(/carryFromWeb\(JSON\.parse\(localStorage\.getItem\('gk_start'\)/);
    expect(s).toContain('prepFrameLink(slug, inAppPrep, carry, inAppDetail)');
  });
  it('혜택 목록 머리 = core BENEFITS_HEADING(앱과 같은 말, r2·r3) · 보조 복사 버튼 = 회색(앱과 같은 색, r2·r3)', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toContain('<p class="gain-h">{BENEFITS_HEADING}</p>');
    expect(s).not.toContain('구독하면 열리는 것');
    expect(s).toMatch(/\.copy-md \{[^}]*background: var\(--card\); color: var\(--sub\);[^}]*font-weight: 600;/); // 4회차 r2: 앱 회색 보조 버튼 글자와 같게
  });
  it('잠김 화면은 앱 잠긴 틀과 같은 왼쪽 정렬(같은 상태 한 배치, r1)', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toMatch(/#locked \{ text-align: left; \} #locked img \{ margin: 0 0 16px; \}/);
    expect(s.indexOf('#locked { text-align: left; }')).toBeGreaterThan(s.indexOf('.state { text-align: center;'));
  });
});

describe('§55 4회차 — PC 잠김 QR(r1·r2·r3)', () => {
  it('qrSvg: 같은 공고별 링크를 SVG QR로 · 빈 글자는 빈 값', async () => {
    const { qrSvg } = await import('../src/application/qrSvg.ts');
    const svg = qrSvg(prepFrameLink('abc-1', new Set(['abc-1'])));
    expect(svg).toMatch(/^<svg[^>]*viewBox/);
    expect(svg.length).toBeGreaterThan(500);
    expect(qrSvg('')).toBe('');
  });
  it('잠김 화면: PC에서만 QR 칸을 채운다(같은 href)', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toContain('id="lock-qr"');
    expect(s).toMatch(/if \(isPC\) \{ \$\('lock-qr-img'\)\.innerHTML = qrSvg\(lockHref\); \$\('lock-qr'\)\.hidden = false; \$\('locked-bar'\)\.hidden = true; \}/);
  });
});

describe('§55 4회차 — 검수 4회차 r1', () => {
  it('준비 틀이 없어도 앱에 상세가 있는 공고 → 앱 그 공고 상세(onelink p/<slug>.html) · 둘 다 없으면 앱 첫 화면', () => {
    const u = new URL(prepFrameLink('d-1', new Set(), {}, new Set(['d-1'])));
    expect(u.searchParams.get('deep_link_value')).toBe('intoss://gonggokok/p/d-1.html');
    expect(prepFrameLink('z-1', new Set(), {}, new Set(['d-1']))).toBe(APP_HOME_LINK);
    expect(subscriptionOffer('web').ctaDetail).toBe('토스 앱에서 이 공고 열기');
  });
  it('잠김 화면은 앱 상세 목록을 /start/app-detail.json에서 받고(준비 틀 공고 빼고), 버튼 글자 3갈래', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toContain("getSet('/start/app-detail.json')");
    expect(s).toContain('OFFER.ctaDetail');
    const ep = read('src/pages/start/app-detail.json.ts');
    expect(ep).toContain('app-slugs.json');
    expect(ep).toContain('!inPrep.has(s)');
  });
});

describe('§55 4회차 — 검수 4회차 r2', () => {
  it('혜택 3줄 체크 = 연파랑 원 안 체크(앱과 한 모양)', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toMatch(/\.gain li::before \{[^}]*border-radius: 50%; background: var\(--brand-weak\);/);
    expect(s).toMatch(/\.gain li::after \{/);
  });
});

describe('§55 5회차 — 검수 4회차 r1·r3', () => {
  it('세 문 통일 U3: 질문 3개 모두 고르면 바로 다음(5회차의 두 질문만 → 전부)', () => {
    const s = read('src/components/StartConditions.astro');
    expect(s).toMatch(/setTimeout\(advance, AUTO_ADVANCE_MS, step\)/);
  });
});

describe('§55 6회차 — 검수 5회차 r1·r2·r3', () => {
  it('세 문 통일 U3: 질문 화면에 꺼진 「다음」·안내 줄 없음(고르면 바로 넘어감)', () => {
    const s = read('src/components/StartConditions.astro');
    expect(s).not.toContain('id="next"');
    expect(s).not.toContain('id="auto-hint"');
  });
  it('홈 입구와 빠른 길은 core 공통 문안 · 잠김 힌트는 도착 화면 그대로(구독하면 열린다) · 추천 카드 「잠긴」 말 0', () => {
    expect(read('src/components/FindScreen.astro')).toContain('HOME_SHELF_COPY.exploreTitle');
    expect(read('src/pages/index.astro')).toContain('HOME_SHELF_COPY.savedLink');
    expect(read('src/components/StartFrame.astro')).toContain('토스 앱에서 구독하면 이 공고 준비 틀이 바로 열려요');
    expect(read('src/components/StartPicks.astro')).not.toContain("'잠긴 틀 보기'");
  });
});

describe('§55 7회차 — 검수 6회차 r1·r2', () => {
  it('앱에 틀이 없는 공고의 잠김 부제는 지킬 수 있는 말(모든 공고 약속 대신)', () => {
    const s = read('src/components/StartFrame.astro');
    expect(s).toMatch(/if \(!prepDirect\) \$\('lock-sub'\)\.textContent = direct \? LOCK_SUB_NO_PREP\.detail : LOCK_SUB_NO_PREP\.home;/);
    expect(LOCK_SUB_NO_PREP.home).not.toContain('모든 공고');
  });
  it('웹 공고 상세 앱 문 = 공고별(틀 → 상세 → 첫 화면), 상세 페이지가 slug를 넘긴다', () => {
    const p = appDoorFor('a', new Set(['a']), new Set(['a']));
    expect(new URL(p.href).searchParams.get('deep_link_value')).toBe('intoss://gonggokok/prep-frame.html?slug=a');
    const d = appDoorFor('b', new Set(), new Set(['b']));
    expect(new URL(d.href).searchParams.get('deep_link_value')).toBe('intoss://gonggokok/p/b.html');
    expect(appDoorFor('c', new Set(), new Set()).href).toBe(appDoor().href);
    expect(read('src/pages/g/[slug].astro')).toMatch(/<TossMiniappLink slug=\{l\.slug\}[^>]*\/>/); // 4차 검수: 마감 상세는 부제만 바꿔 넘김
  });
});
