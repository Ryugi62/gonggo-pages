// 12/08 웹 19회차 r1(83점·막힘 0) — 후기 틀 검색어 복원·?draft=1 보조 줄·초안 없는 카드 주 버튼·답 없는 상세·0건 그래픽·AI 금지 배지·상세 그래픽·마감 색·내 정보 접힘·글자.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { pickQueryOf, pickSearchWith, reviewDraft, namedReviewFrame } from '../src/application/awardFlow.ts';
import { ctaLabelForCard, freeNoticeForCard, draftPicksLine } from '../src/application/draftFlow.ts';
import { ASK_ANSWERS_LINE, ASK_ANSWERS_HREF } from '../src/application/detailFit.ts';
import { detailGraphicOf, DETAIL_GRAPHIC } from '../src/application/emptyGraphics.ts';

const src = (p: string) => readFileSync(p, 'utf8');

describe('1 후기 틀 검색어는 주소 ?q=로 되살린다', () => {
  it('?q= 값을 읽고(꺾쇠·공백 정리, 40자) 없으면 빈 글자', () => {
    expect(pickQueryOf('?q=Qxzq')).toBe('Qxzq');
    expect(pickQueryOf('?q=%3Cb%3E%20ai%20%20x')).toBe('b ai x');
    expect(pickQueryOf('')).toBe('');
  });
  it('주소에 쓰는 검색 문자열은 비면 q를 지우고 다른 값(g·n)은 남긴다', () => {
    expect(pickSearchWith('', 'Qxzq')).toBe('?q=Qxzq');
    expect(pickSearchWith('?q=a', '')).toBe('');
    expect(pickSearchWith('?from=pick&q=a', 'bb')).toBe('?from=pick&q=bb');
  });
  it('화면이 입력 때 주소를 고치고 열 때 되살린다', () => {
    const s = src('src/components/StartReview.astro');
    expect(s).toContain('pickQueryOf(');
    expect(s).toContain('history.replaceState');
  });
});

describe('2 초안 없는 카드는 「이 대회로 준비 시작하기」', () => {
  const free = { draft: true, aiUse: 'UNSTATED', opened: [] as string[], slug: 'a' };
  it('초안이 없다고 확인된 카드는 AI 금지 카드와 같은 글자, 예고 줄 없음', () => {
    expect(ctaLabelForCard(free, false)).toBe('이 대회로 준비 시작하기');
    expect(ctaLabelForCard({ ...free, aiUse: 'FORBIDDEN' }, undefined)).toBe('이 대회로 준비 시작하기');
    expect(freeNoticeForCard(free, false)).toBeNull();
  });
  it('초안이 있거나 아직 모르면 「초안 만들기」·예고 줄', () => {
    expect(ctaLabelForCard(free, true)).toBe('이 대회로 초안 만들기');
    expect(ctaLabelForCard(free, undefined)).toBe('이 대회로 초안 만들기');
    expect(freeNoticeForCard(free, true)).toContain('무료는 대회 1개예요');
  });
  it('?draft=1 보조 줄 — 초안 있는 대회가 있으면 「부터 보여 드려요」, 없으면 아직 없다는 한 줄', () => {
    expect(draftPicksLine(1)).toBe('초안이 있는 대회부터 보여 드려요');
    expect(draftPicksLine(null)).toMatch(/아직 초안이 없어요$/);
  });
  it('맞는 대회 화면은 같은 판정 loadDraft로 카드마다 초안 유무를 알아낸다', () => {
    const s = src('src/components/StartPicks.astro');
    expect(s).toContain('ctaLabelForCard(');
    expect(s).toContain('draftPicksLine(');
    expect(s).toContain('id="draft-line"');
  });
});

describe('3 답 없이 연 상세 — 질문으로 잇는 한 줄', () => {
  it('글자와 도착지', () => {
    expect(ASK_ANSWERS_LINE).toBe('질문 3개에 답하면 나한테 맞는지 알려 드려요');
    expect(ASK_ANSWERS_HREF).toBe('/start/?q=1');
    const s = src('src/components/DetailFit.astro');
    expect(s).toContain('ASK_ANSWERS_LINE');
    expect(s).toContain('fit-ask');
  });
});

describe('4 후기 틀 0건 화면 — 그래픽 1개·제목 고정', () => {
  const s = src('src/components/StartReview.astro');
  it('고르기 제목 줄에는 그래픽이 없다(제목 위치가 입력 전후 같다)', () => {
    const pick = s.slice(s.indexOf('id="pick"'), s.indexOf('id="pk-none"'));
    expect(pick).not.toContain('<img');
    expect(s).not.toContain('pk-img');
  });
});

describe('5 B 금지 줄은 눌리는 칩이 아니라 작은 배지', () => {
  it('title-forbid·draft-line은 ai-badge 꼴(.badge 큰 알약 아님)', () => {
    const f = src('src/components/StartFrame.astro');
    expect(f).toMatch(/class="forbid-line title-forbid"/);   // 27회차 r1(web30b): 배지 걷고 core 문장 한 줄
    expect(f).toMatch(/class="forbid-line draft-line"/);
  });
});

describe('6 상세 그래픽은 분류별, 마감 행 D-n 색은 목록 규칙', () => {
  it('표 한 곳 — 모든 분류에 3D 이모지, 모르는 분류는 기본', () => {
    for (const c of ['공모전', '해커톤', '지원사업', '장학', '대외활동']) expect(detailGraphicOf(c)).toMatch(/^https:\/\/static\.toss\.im\/3d-emojis\/u[0-9A-F]+\.png$/);
    expect(new Set(Object.values(DETAIL_GRAPHIC)).size).toBe(5);
    expect(detailGraphicOf('없는분류')).toBe(detailGraphicOf('공모전'));
  });
  it('상세 페이지가 표를 쓰고 마감 행은 badgeClassOfDday', () => {
    expect(src('src/pages/g/[slug].astro')).toContain('detailGraphicOf(l.category)');
    const d = src('src/components/DetailFit.astro');
    expect(d).toContain('badgeClassOfDday');
    expect(d).toMatch(/\.dn\.soon/);
    expect(d).toMatch(/\.dn\.warn/);
  });
});

describe('7 준비 화면 상단 여백', () => {
  it('준비 화면 첫 줄은 상단바 아래 24 안', () => {
    expect(src('src/components/StartFrame.astro')).toMatch(/body:has\(#frame\) main\.wrap \{ padding-top: 24px;/);
    expect(src('src/components/StartFrame.astro')).toContain('#frame > #draft, #frame > #body { margin-top: 0; }');
  });
});

describe('8 내 정보 아래 — 한 접힘', () => {
  it('대필 고지 글자는 core 그대로, 안내는 details 하나', () => {
    const s = src('src/components/MeScreen.astro');
    expect(s).toMatch(/<details class="notice"[^>]*>.*id="ghost-context".*id="no-ghost"/);
    expect(s).toContain('{NO_GHOSTWRITING}');
    expect(s).not.toContain('id="saved-bar"');   // U9 2차: 내 정보 주 버튼 없음
  });
});

describe('9 글자·꼴', () => {
  it('후기 틀 줄머리는 ■가 아니라 ·', () => {
    const t = reviewDraft(namedReviewFrame('가나', '2026-12-08'), '대상', 'https://x');
    expect(t).toMatch(/^· 어떤 공모였나/m);
    expect(t).not.toContain('■');
    expect(src('src/components/StartReview.astro')).not.toContain('■');
  });
  it('어미 통일', () => {
    const s = src('src/components/StartReview.astro');
    expect(s).toContain('어느 대회에서 받았어요?');
    expect(s).not.toContain('받았나요?');
  });
});
