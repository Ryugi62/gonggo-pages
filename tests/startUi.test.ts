import { TO_TOP_SCRIPT } from '../src/application/doorScript.ts';
import { subscriptionOffer } from '@gonggokok/core';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// SPEC §50 — 실제 조작 막힘(12/02 walk: 「켜진 버튼 흐림」·체크박스 13px)이 소스에서 다시 생기지 않게
const src = (f: string) => readFileSync(`src/components/${f}`, 'utf8');

describe('§50 화면 소스 규칙', () => {
  it('선택지 입력은 보이는 24px 마크(투명 입력으로 덮지 않는다)', () => {
    const s = src('StartConditions.astro');
    expect(s).toMatch(/\.opt input \{[^}]*appearance: none[^}]*width: 24px/);
    expect(s).not.toMatch(/\.opt input \{[^}]*opacity: 0/);
  });
  it('스크립트가 요소를 만드는 화면(추천·준비 틀)은 전역 스타일', () => {
    expect(src('StartPicks.astro')).toContain('<style is:global>');
    expect(src('StartFrame.astro')).toContain('<style is:global>');
  });
  it('주 색 버튼은 하단 고정 CTA뿐(§18 AC-62)', () => {
    for (const f of ['StartConditions.astro', 'StartPicks.astro', 'StartFrame.astro']) expect(src(f)).not.toContain('btn primary');
  });
});

describe('§50 검수 2회차 반영 규칙', () => {
  it('질문 화면에 기본 select 없음(세 문 통일 U3: 지역은 묻지 않는다)', () => {
    expect(src('StartConditions.astro')).not.toContain('<select');
  });
  it('저장 안내 한 줄은 core INTAKE_NOTE(세 문 글자 차이 0, 직접 문자열 금지)', () => {
    const s = src('StartConditions.astro');
    expect(s).toContain('{INTAKE_NOTE}');
    expect(s).not.toContain('이 기기에만 저장돼요.');
  });
  it('카드 버튼은 「이 공고 틀 보기」 — 무료는 1개뿐이라 3장 모두 「무료」라 쓰지 않고 위쪽 한 줄에만(7회차 r20)', () => {
    expect(src('StartPicks.astro')).toContain('ctaFor(');   // U3b: 카드 옆 버튼 대신 하단 고정 주 버튼 하나(core 글자)
    expect(src('StartPicks.astro')).not.toContain('무료로 이 틀 보기');
  });
  it('준비 틀 사용법(두 복사의 차이)은 제목 아래가 아니라 하단 고정 바 한 줄로 합침(4회차 r1 — 평가항목이 첫 화면에)', () => {
    const s = src('StartFrame.astro');
    expect(s).not.toContain('class="howto"');
    expect(s).toContain('{copyNote(DRAFT_ON)}');
  });
});

describe('§50 검수 3회차 반영 규칙', () => {
  it('추천 위치 복원은 즉시 이동(부드러운 스크롤 중 측정되면 위치를 잃는다 — walk 726→600)', () => {
    expect(src('StartPicks.astro')).not.toContain('scrollTo({ left');   // 8회차: 옆 넘김이 없어 위치 복원은 보던 카드를 바로 켠다(setActive)
  });
  it('지역 칩 선택은 주 색 면이 아니다(주 색은 하단 CTA 하나)', () => {
    expect(src('StartConditions.astro')).not.toMatch(/\.rchip input:checked \+ span \{[^}]*background: var\(--btn\)/);
  });
  it('음수 margin 없음', () => {
    for (const f of ['StartConditions.astro', 'StartPicks.astro', 'StartFrame.astro']) expect(src(f)).not.toMatch(/margin[^;:]*:\s*-\d/);
  });
});

describe('§50 검수 5회차 반영 규칙(r10~r12)', () => {
  it('「토스 앱에서 틀 보기」 라벨은 앱 문 링크로 바로 간다(이름=결과)', () => {
    const s = src('StartPicks.astro');
    expect(s).not.toContain('fr.textContent');   // U3b: 무료·잠김 판정은 준비 틀 화면이 맡는다 — 카드에 버튼 글자 분기 없음
  });
  it('추천 요약 줄(#toc)과 카드 중복 없음 — 카드 하나로', () => {
    expect(src('StartPicks.astro')).not.toContain('id="toc"');
  });
  it('고정 문안: 홈 문(추천 화면 하단의 떠 있는 반복은 검수 r1·r2로 뺌), 가격 숫자 없음', () => {
    const line = '커피 한 잔 값으로, 이번 공모전 준비를 시작해요.';
    expect(src('StartPicks.astro')).not.toContain(line);
    expect(readFileSync('src/pages/index.astro', 'utf8')).not.toContain(line);   // §55: 홈도 가격 암시 0 — 추천 입구는 하단 고정 CTA 「나한테 맞는 공고 3개 받기」
    expect(line).not.toMatch(/\d/);
  });
  it('하단 고정 바는 단색 + 위 1px 선(비침 없음)', () => {
    expect(readFileSync('src/layouts/Layout.astro', 'utf8')).toMatch(/\.cta-bar \{[^}]*background: var\(--bg\);[^}]*border-top: 1px solid var\(--line\)/);   // 20회차 r1: 고정 바 꼴은 Layout 한 곳
    // 세 문 통일 U3: 질문 화면은 고르면 바로 넘어가 하단 바가 없다(tests/unifiedStart.test.ts)
  });
  it('틀 첫 화면: 사용법은 파란 상자 없이 보조 글자, 원문 보기는 배지 줄', () => {
    const s = src('StartFrame.astro');
    expect(s).toMatch(/\.howto \{[^}]*font-size: 13px/);
    expect(s).not.toMatch(/\.howto \{[^}]*background/);
    expect(s).toMatch(/class="kit-h"><h2 id="h-quote">평가항목<\/h2><span class="src-badge"[^>]*><\/span><\/div>/);   // 14회차 결정 B: 배지는 평가항목 머리줄로, 원문 링크는 본문 안
  });
  it('선택 표시: 고른 줄은 연파랑 채움(세 문 통일 U3 — 「무관」은 core 선택지 「아직 모르겠어요」)', () => {
    expect(src('StartConditions.astro')).toMatch(/\.opt:has\(input:checked\) b \{[^}]*color: var\(--brand-text\)/);   // 5회차: 보기는 ListRow 꼴 — 고른 줄은 글자색+체크
  });
  it('「추천으로」는 추천에서 왔으면 뒤로, 잠김→연 틀에서 왔으면 기록을 바꿔 이동', () => {
    expect(src('StartFrame.astro')).toContain('location.replace(picksHref)');
  });
});

describe('§50 6회차 — 5회차 검수(r13·r14·r15) 반영', () => {
  const picks = () => readFileSync('src/components/StartPicks.astro', 'utf8');
  const frame = () => readFileSync('src/components/StartFrame.astro', 'utf8');
  it('추천 머리: 보조 줄은 한 줄(무료·순서 합침), 그림은 48px 이하', () => {
    expect(picks()).not.toContain('id="order"');   // U3b: 머리 보조 줄은 조건 한 줄뿐, 3D 그래픽은 빈·오류 꼴 하나
  });
  it('잠김 화면 제목은 사실만(무료 틀을 다 썼다), 보조 문구는 앱 문이 실제로 가는 곳(앱 첫 화면)에 맞춘다', () => {
    expect(frame()).toContain('무료 틀 1개를 다 썼어요');
    expect(frame()).not.toContain('틀은 토스 앱에서 볼 수 있어요');
    // §54부터 부제는 core subscriptionOffer('web').headline — 「찾으면」 안내(앱 첫 화면으로 감)는 그대로 지킨다
    expect(frame()).toContain('{OFFER.headline}');
    expect(subscriptionOffer('web').headline).toBe('구독하면 모든 공고의 준비 틀이 열려요');   // §55 2회차: 두 문 같은 약속(core PROMISE_HEADLINE)
  });
});

describe('§50 7회차 — 6회차 검수(r18) 반영', () => {
  const cond = () => readFileSync('src/components/StartConditions.astro', 'utf8');
  const picks = () => readFileSync('src/components/StartPicks.astro', 'utf8');
  it('질문 화면 컨트롤 ≤8(세 문 통일 U3: 한 질문 선택지 ≤5 + 뒤로)', () => {
    expect(cond()).toContain('INTAKE_QUESTIONS.map');
  });
  it('추천 카드: 위쪽 줄에 상금이 있으면 「상금 최고」 이유 줄은 빼고, 주최는 위쪽 줄로 합친다', () => {
    expect(picks()).toContain('cardMeta(r.listing, kstToday())');   // 12/07 재검수: 카드 아래 한 줄 = 마감 · 주최(picksNav.cardMeta), 이유는 core pickWhy 한 곳
    expect(picks()).not.toContain('metaLine(');
  });
});

describe('§50 7회차 — 6회차 검수(r16) 반영', () => {
  it('추천 머리: 그림은 제목 줄 안(40px)으로 — 첫 화면에 카드 2장 버튼까지', () => {
    const s = readFileSync('src/components/StartPicks.astro', 'utf8');
    expect(s).toContain('<h1 id="h1" data-no-answers={NO_ANSWERS.title}>{PICKS.title}</h1>');   // U3b: 제목 줄은 core picks.title 한 줄(그림은 빈·오류 꼴에서만)
  });
  it('잠김 화면: 공용 앱 링크로 연 뒤 바로 찾게 이름 복사 — §54 검수 v4 2회차부터 하단 버튼 하나가 복사+앱 열기(중복 글자 버튼 없음)', () => {
    const s = readFileSync('src/components/StartFrame.astro', 'utf8');
    expect(s).not.toContain('id="copy-name"'); expect(s).toMatch(/lockedCta\.addEventListener\('click'/);
  });
});

describe('§50 8회차 — 7회차 검수(r19·r20·r21) 반영: 첫 화면에 카드 3장', () => {
  const picks = () => readFileSync('src/components/StartPicks.astro', 'utf8');
  const frame = () => readFileSync('src/components/StartFrame.astro', 'utf8');
  it('맞는 이유는 1줄, D-n과 겹치는 「마감까지」 줄은 빼고, 준비 부담은 짧게', () => {
    expect(picks()).not.toContain("startsWith('마감까지')");   // 12/07: 거르기는 core pickWhy(NOT_WHY)가 맡는다
    expect(picks()).toContain('const why1 = ');   // 이유는 1줄(11회차: 카드끼리 겹치지 않게 고름)
    expect(picks()).not.toContain('.burden');   // U3b: 카드는 이름·이유 한 줄·마감만 — 준비 부담은 준비 틀에서
  });
  it('카드에 자격 인용 줄·고정 높이 없음(12/07 재검수 — 빈 회색 판 0)', () => { expect(picks()).not.toContain('.elig'); expect(picks()).not.toMatch(/\.pick \{[^}]*min-height/); });
  it('잠김 화면: 회색 상자 대신 흰 바탕 목록, 보조 행동은 글자 버튼', () => {
    expect(frame()).not.toMatch(/\.gain \{[^}]*background: var\(--card\)/);
    expect(frame()).toContain('class="reopen" id="reopen"');
  });
});

describe('§50 9회차 — 8회차 검수(r22·r23·r24) 반영', () => {
  const picks = () => readFileSync('src/components/StartPicks.astro', 'utf8');
  const frame = () => readFileSync('src/components/StartFrame.astro', 'utf8');
  it('카드 전체가 누르는 영역(넓은 버튼 대신 글자 행동 + 늘린 링크)', () => {
    expect(picks()).toContain('id="pick-cta"');   // U3b: 행동은 하단 고정 주 버튼 하나
    expect(picks()).not.toContain('<a class="btn secondary frame">');
  });
  it('무료 틀은 쓰기 전에 확인 시트(예고 없이 소모되지 않게)', () => {
    expect(picks()).not.toContain('id="free-sheet"');   // U3b: 무료 확인 시트는 누름을 늘려 없앴다
    expect(picks()).not.toContain('이 공고에 무료 틀을 쓸까요?');
  });
  it('잠김 그래픽은 자물쇠(선물 상자는 「다 썼어요」와 뜻이 반대)', () => {
    expect(frame()).toContain('u1F512.png'); expect(frame()).not.toContain('u1F381.png');
  });
});

describe('§50 10회차 — 9회차 검수 반영', () => {
  it('준비 틀 위 고정은 사이트 상단바 하나만(「추천으로」 줄은 고정 풂)', () => {
    expect(readFileSync('src/components/StartFrame.astro', 'utf8')).not.toMatch(/\.topline \{[^}]*position: sticky/);
  });
  it('D-n 배지 색은 두 가지(임박 빨강·그 밖 파랑) — 이유 안 보이는 회색 없음', () => {
    expect(readFileSync('src/components/StartPicks.astro', 'utf8')).not.toContain("'far'");
  });
});

describe('§50 11회차 — 10회차 검수 반영', () => {
  const picks = () => readFileSync('src/components/StartPicks.astro', 'utf8');
  it('시트가 없으니 뒤로 가기 기록을 더 쌓지 않는다', () => { expect(picks()).not.toContain('history.pushState'); });
  it('맞는 이유는 카드끼리 겹치지 않게 고르고, 판정 방식 괄호는 숨긴다', () => {
    expect(picks()).toContain('usedWhy'); expect(picks()).toContain('pickWhy(');   // 괄호 제거도 core pickWhy 안
  });
  it('카드 아랫줄 글자는 잘리지 않는다(12회차: 말줄임 대신 줄바꿈)', () => { expect(picks()).not.toMatch(/\.burden \{[^}]*white-space: nowrap/); });
  it('조건 선택 상자도 흰 바탕+테두리', () => { expect(readFileSync('src/components/StartConditions.astro', 'utf8')).toMatch(/\.opt \{[^}]*border-top: 1px solid var\(--line\)/); });   // 5회차: 상자 대신 구분선 행
});

describe('§50 12회차 — 11회차 검수(gk11a·gk11b·gk11c) 반영', () => {
  const picks = () => readFileSync('src/components/StartPicks.astro', 'utf8');
  const frame = () => readFileSync('src/components/StartFrame.astro', 'utf8');
  it('카드 아랫줄은 줄바꿈 허용(글자 잘림 없음), 무료 소진 뒤 버튼은 짧게', () => {
    expect(picks()).not.toContain('fr.href = door');   // U3b: 카드에 버튼이 없다
  });
  it('준비 틀 하단 버튼 높이 48(덮는 면적 줄임), 틀 화면 3D 그래픽 1개', () => {
    expect(frame()).toContain('.bar-acts .cta, .copy-md { height: 48px; min-height: 48px; }');
    expect(frame()).toContain('SCREEN_GRAPHIC.frame');   // 12/08: 그래픽 주소는 core SCREEN_GRAPHIC(A 📝·B 🚫·C 📑) 한 곳, 40px 하나
    expect(frame()).toContain('width={HERO_PX} height={HERO_PX}');   // 10회차: 한 상수(HERO_PX = 40)
  });
});

describe('§50 13회차 — 12회차 검수(gk12a·gk12b·gk12c) 반영', () => {
  const picks = () => readFileSync('src/components/StartPicks.astro', 'utf8');
  const frame = () => readFileSync('src/components/StartFrame.astro', 'utf8');
  it('(15회차에서 바뀜) 카드 하단은 준비 부담과 틀 보기 한 줄', () => {
    expect(picks()).not.toContain('class="dots"');   // 8회차: 카드 아래는 점 대신 「다른 맞는 대회」 행, 행동은 하단 고정 버튼
    expect(picks()).toContain('id="more-picks"');
  });
  it('「조건 바꾸기」는 위 한 곳만(아래 다시 받기 줄 없음)', () => { expect(picks()).not.toContain('id="again"'); });
  it('준비 틀 제목 줄은 제목만(안내문 없음)', () => { expect(frame()).toMatch(/<div class="f-tt"><h1 id="title"><span class="f-tn" id="title-name"><\/span><span class="f-ts" id="title-status"><\/span><\/h1><\/div><\/div>/); });   // 10회차: 이름 줄 + 상태 줄
});

describe('§50 14회차 — 13회차 검수 반영', () => {
  const frame = () => readFileSync('src/components/StartFrame.astro', 'utf8');
  it('점검표 체크 칸에 항목 이름(화면 읽기 도구가 「on」으로 읽지 않게)', () => { expect(frame()).toContain("input.setAttribute('aria-label', t)"); });
  it('출처 배지는 자격 배지(초록)와 다른 색', () => { expect(frame()).toMatch(/\.src-badge \{[^}]*background: var\(--brand-weak\)/); });
  it('잠김 화면 보조 행동은 세로 정렬', () => { expect(frame()).toMatch(/\.lock-acts \{[^}]*flex-direction: column/); });
});

describe('§50 15회차 — 14회차 검수(gk14a·gk14b·gk14c) 반영', () => {
  const picks = () => readFileSync('src/components/StartPicks.astro', 'utf8');
  const frame = () => readFileSync('src/components/StartFrame.astro', 'utf8');
  it('카드 안 누르는 곳은 하나 — 「원문 보기」는 카드에서 빼고 준비 틀에서(gk14a·gk14b·gk14c)', () => {
    expect(picks()).not.toMatch(/<a class="src"/);
    expect(picks()).not.toContain("q<HTMLAnchorElement>('.src')");
  });
  it('PC 잠김 캡션은 버튼과 같은 폭 가운데(gk14a·gk14b·gk14c)', () => {
    expect(frame()).toMatch(/#locked-bar \.pc-note \{[^}]*max-width: 680px; margin: 8px auto 0;/);
  });
});

describe('§50 16회차 — 15회차 검수(gk15c) 반영', () => {
  const layout = () => readFileSync('src/layouts/Layout.astro', 'utf8');
  it('「맨 위로」는 보이는 하단 바의 실제 높이 위에 뜬다 — 준비 틀 대필 금지 문장을 가리지 않게(gk15c)', () => {
    expect(TO_TOP_SCRIPT).toMatch(/querySelector\('\.cta-bar:not\(\[hidden\]\)'\)/);
    expect(TO_TOP_SCRIPT).toMatch(/b\.style\.bottom=\(bar\.offsetHeight\+16\)\+'px'/);
  });
});
