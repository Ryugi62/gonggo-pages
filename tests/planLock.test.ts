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
  it('AC-4 약속 머리줄 = core BENEFITS_HEADING(§55 4회차: 앱과 같은 「구독하면 더해져요」)', () => {
    expect(src).toContain('{BENEFITS_HEADING}');
    expect(src).not.toContain('id="copy-name"');   // 2회차: 하단 버튼과 같은 일을 하는 글자 버튼은 뺐다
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

describe('§54 검수 v4 1회차(r1 63·r3 64 막힘) 반영', () => {
  it('§55: 버튼 하나 — 앱에 틀이 있으면 「토스 앱에서 이 공고 준비 틀 열기」(그 틀로 바로), 없으면 「토스 앱에서 공고콕 열기」+이름 복사', () => {
    expect(src).toMatch(/lockedCta\.addEventListener\('click'/);
    expect(subscriptionOffer('web').cta).toBe('토스 앱에서 이 공고 준비 틀 열기');
    expect(subscriptionOffer('web').ctaHome).toBe('토스 앱에서 공고콕 열기');
  });
  it('휴대폰에서도 도착 안내 줄이 보인다(PC 전용 숨김 없음) — 앱 첫 화면 검색 → 상세 「이 공고 준비 틀 보기」', () => {
    expect(src).not.toMatch(/#locked-bar \.pc-note \{ display: none;/);
    expect(src).toContain('공고콕 첫 화면이 열려요');
  });
  it('약속 3줄은 체크 표시(앱 결제 블록과 같은 모양)', () => {
    expect(src).toMatch(/\.gain li::after \{[^}]*rotate\(-45deg\)/); // §55 4회차: 원 안 체크(::before 원 + ::after 체크)
  });
  it('잠김 화면 복사 알림은 하단 버튼 바로 위(약속 목록을 가리지 않게)', () => {
    expect(src).toMatch(/\.toast\.low \{/);
  });
});

describe('§54 검수 v4 2회차(r1 72·r2 77·r3 69) 반영', () => {
  it('붙여 넣기 안내는 한 문장(PASTE_HINT) — 알림과 버튼 아래 줄이 같은 말, 「공고콕 검색칸」', () => {
    // 5회차부터 알림은 「공고 이름을 복사했어요」 한 문장, 붙여 넣기 안내는 버튼 아래 줄 하나뿐
    expect(src).toContain('공고콕 첫 화면이 열려요 · 위 이름으로 검색해요');   // §55: 첫 화면으로 가는 공고만 — 이름 칸이 바로 위에 보인다
    expect(src).toContain('토스 앱에서 구독하면 이 공고 준비 틀이 바로 열려요');   // §55 6회차: 바로 가는 공고 — 도착 화면(잠긴 틀·구독)과 같은 말
  });
  it('PC는 복사 대신 휴대폰에서 찾을 공고 이름을 화면에 보여 주고, 버튼은 「휴대폰 토스 앱으로 열기」', () => {
    expect(src).toContain('휴대폰 토스 앱으로 열기');
    expect(src).toContain('id="pc-name"');
    expect(src).toMatch(/if \(isPC\) return;/);
  });
});

describe('§54 검수 v4 3회차(r1 71·r2 73·r3 78) 반영', () => {
  it('복사가 실패하면 공고 이름을 고를 수 있는 칸으로 보여 준다(웹을 떠난 뒤 알림만 뜨지 않게)', () => {
    expect(src).toContain('id="name-box"');
    expect(src).toMatch(/if \(!ok\) showNameBox\(/);
  });
  it('부제와 「연 틀 다시 보기」가 같은 말을 두 번 하지 않는다', () => {
    expect(src).not.toContain('이미 연 틀은 언제든 다시 볼 수 있어요');
  });
});

describe('§54 검수 v4 4회차 r3: 조사 오류', () => {
  it('공고 이름 뒤에 「을」을 붙이지 않는다(받침 없는 이름에서 틀림) — 부제는 core 문장 그대로', () => {
    expect(src).not.toMatch(/」을 찾으면/);
  });
});
describe('§54 검수 v4 4회차: PC 안내 조사', () => {
  it('PC 안내도 이름 뒤에 조사를 붙이지 않는다', () => { expect(src).not.toMatch(/<\/b>를 검색해요/); });
});

describe('§54 검수 v4 5회차(r1 80·r2 82·r3 83) 반영', () => {
  it('첫 화면으로 가는 공고는 검색할 이름을 처음부터 보인다 · §55: 그 틀로 바로 가는 공고는 이름 칸 없음', () => {
    expect(src).toMatch(/if \(want && !direct\) showNameBox\(want\.name\);/);
  });
  it('복사 알림은 한 문장 「대회 이름을 복사했어요」(12회차: 화면 글자는 대회) — 버튼 아래 안내와 같은 말 반복 금지', () => {
    expect(src).toContain("copy(want.name, '대회 이름을 복사했어요')");
  });
  it('두 문 같은 이름: 「무료로 연 틀 다시 보기」', () => {
    expect(src).toContain('>무료로 연 틀 다시 보기</a>');
  });
});

describe('§54 검수 v4 6회차(r1 83·r2 84) 반영', () => {
  it('순서: 부제 → 구독 약속 3줄 → 이름표+이름 칸 → 다시 보기(맨 아래)', () => {
    const i = (s: string) => src.indexOf(s);
    expect(i('class="gain"')).toBeGreaterThan(i('id="lock-sub"'));
    expect(i('id="name-box"')).toBeGreaterThan(i('class="gain"'));
    expect(i('id="reopen"')).toBeGreaterThan(i('id="name-box"'));
    expect(src).toContain('토스 앱에서 검색할 이름');
  });
  it('이름 칸을 누르면 복사된다', () => {
    expect(src).toMatch(/\$\('name-box'\)\.onclick = /);
  });
});
