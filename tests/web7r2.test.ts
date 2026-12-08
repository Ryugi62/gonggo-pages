// 12/08 웹 7회차 r1(80·막힘 0) 반영 — 무료를 다른 대회에 쓴 뒤 버튼·잠긴 맛보기→구독 결정→토스 앱·하단 고정 바 여백·해지 안내 한 글.
// 순수 판정은 시험이, 화면 배선은 소스 검사가 잡는다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildScreenCopy, DRAFT_COPY, ME_CANCEL_NOTE, ctaFor } from '@gonggokok/core';
import { freeNoticeFor, ctaLabelFor, draftView } from '../src/application/draftFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');

describe('1 무료를 다른 대회에 쓴 뒤 — 눌러야 아는 길 0', () => {
  it('다른 대회에 썼으면 주 버튼은 ctaFor(…, true)이고 바로 아래 이유 한 줄은 draftLocked(10회차 r1)', () => {
    const o = { draft: true, aiUse: 'UNSTATED', opened: ['b'], slug: 'a' };
    expect(ctaLabelFor(o)).toBe(ctaFor('UNSTATED', true, true));
    expect(ctaLabelFor(o)).not.toBe(ctaFor('UNSTATED', true, false));
    expect(freeNoticeFor(o)).toBe(DRAFT_COPY.draftLocked.split(' · ')[0]);   // 16회차: 앞 반쪽만
  });
  it('이 대회에 쓴 것이면 그대로 열린다 — 잠금 글자 0', () => {
    const o = { draft: true, aiUse: 'UNSTATED', opened: ['a'], slug: 'a' };
    expect(ctaLabelFor(o)).toBe(ctaFor('UNSTATED', true, false, true));   // 12회차 14: 바로 이 대회에 썼으면 「이 대회 초안 다시 보기」
    expect(freeNoticeFor(o)).toBeNull();
  });
  it('안 썼으면 예고, 금지·꺼짐이면 보조 글자 0', () => {
    expect(freeNoticeFor({ draft: true, aiUse: 'UNSTATED', opened: [], slug: 'a' })).toBe(DRAFT_COPY.draftFreeNotice);
    expect(freeNoticeFor({ draft: true, aiUse: 'FORBIDDEN', opened: ['b'], slug: 'a' })).toBeNull();
    expect(freeNoticeFor({ draft: false, aiUse: 'UNSTATED', opened: ['b'], slug: 'a' })).toBeNull();
    expect(ctaLabelFor({ draft: true, aiUse: 'FORBIDDEN', opened: ['b'], slug: 'a' })).toBe(ctaFor('FORBIDDEN', true, true));
  });
  it('카드·상세 화면이 ctaLabelFor로 글자를 바꾼다', () => {
    expect(src('src/components/StartPicks.astro')).toContain('ctaLabelForCard(');   // 19회차 r1: 카드마다 초안 유무까지 본다(안에서 ctaLabelFor)
    expect(src('src/components/DetailFit.astro')).toContain('ctaLabelFor(');
    expect(src('src/components/DetailFit.astro')).toContain(".cta-bar > a.cta");
  });
});

describe('2 잠긴 맛보기 → 구독 결정 → 토스 앱', () => {
  const copy = buildScreenCopy(true).prep;
  it('잠긴 맛보기 주 버튼은 prep.webCta(8회차 r1 SPEC 47줄) — 구독 결정 화면 주 버튼도 webCta지만 모바일은 건너뛰어 연달아 0', () => {
    const v = draftView({ ready: true, name: 'X', allowed: true, free: false, result: { kind: 'ok', preview: { heading: 'h', text: 't', truncated: true }, headings: ['h', 'x'] } })!;
    expect(v.cta).toEqual({ kind: 'subscribe', label: copy.webCta });
    expect(src('src/components/StartSubscribeDecision.astro')).toContain('SCREEN_COPY.prep.webCta');
  });
  it('준비 화면 잠김 버튼: 모바일은 토스 앱 이어받기(새 창), PC는 구독 결정(QR)', () => {
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('lockedCtaHref');
    expect(f).toMatch(/cta\.target = '_blank'/);
  });
  it('가격·결제·SUBSCRIBE_LABEL 노출 0', () => {
    expect(src('src/components/StartSubscribeDecision.astro')).not.toMatch(/SUBSCRIBE_LABEL|\d+,\d{3}원/);
  });
});

describe('3 하단 고정 바 — 본문·푸터 아래 여백이 바 높이(92) + 24 이상', () => {
  const files = ['src/layouts/Layout.astro', 'src/components/MeScreen.astro', 'src/components/StartPicks.astro', 'src/components/FindScreen.astro', 'src/components/FindFilter.astro', 'src/pages/check.astro'];
  it('padding-bottom 값이 92 미만이 아니고, 옛 값(92·96·120·132·148)이 남지 않는다', () => {
    for (const f of files) {
      const s = src(f);
      for (const m of s.matchAll(/(?:body[^{}<>]*\{[^}]*)padding-bottom: (\d+)px/g)) expect(Number(m[1]), `${f}: ${m[0]}`).toBeGreaterThanOrEqual(116);
    }
  });
});

describe('5 세 문 같은 꼴 — 카드·상세·준비 제목이 같은 이름(core titleNameFull)', () => {
  it('카드·상세 제목·준비 제목 모두 titleNameFull, 상세엔 원문 이름 보조 한 줄', () => {
    expect(src('src/components/StartPicks.astro')).toContain('titleNameFull(c.title)');
    const g = src('src/pages/g/[slug].astro');
    expect(g).toContain('titleNameFull(l.name)');
    expect(g).toContain('d-orig');
    expect(src('src/components/StartFrame.astro')).toContain('prepTitleShown(f.title)');   // 16회차: titleNameFull 위에 18자 줄임
  });
  it('준비 틀 소제목·글머리: 맛보기·열린 틀·잠긴 틀이 같은 ol.crit·.ch·.ev 한 꼴(한 화면 한 컴포넌트)', () => {
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('<ol class="crit" id="draft-front"');
    expect(f).toContain('<ol class="crit" id="crit"');
  });
});

describe('5③ 맞는 대회 카드 아래 — 나머지 맞는 대회 짧은 행(이름·마감 배지, 누르면 그 카드로)', () => {
  const p = src('src/components/StartPicks.astro');
  it('행 목록 자리가 있고 setActive가 다시 그리며 눌림은 goTo로 간다', () => {
    expect(p).toContain('id="more-picks"');
    expect(p).toContain('paintMore(');
    expect(p).toMatch(/more.*goTo\(|goTo\(.*more/s);
  });
  it('행은 ListRow 꼴(.row·.rt·.bd) — 새 컴포넌트 0', () => {
    expect(p).toContain("className = 'row'");
  });
});

describe('4 해지 안내 한 글', () => {
  it('내 정보 펼침 글은 core ME_CANCEL_NOTE, 옛 문장 0', () => {
    const me = src('src/components/MeScreen.astro');
    expect(me).toContain('{ME_CANCEL_NOTE}');
    expect(me).not.toContain('해지는 구독을 시작한 토스 앱에서 해요');
    expect(ME_CANCEL_NOTE).toContain('해지');
  });
  it('NO_GHOSTWRITING 바이트 유지', () => {
    expect(src('src/components/MeScreen.astro')).toContain('{NO_GHOSTWRITING}');
  });
});
