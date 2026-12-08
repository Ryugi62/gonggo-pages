// 12/08 웹 5회차 검수 r1(78점) 감점 반영 — 글자는 전부 core 키, 문 쪽 새 글자는 보고에 적는다(core 요청).
// 순수 판정은 시험이, 화면 배선은 소스 검사가 잡는다.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { SCREEN_COPY, EMPTY_STATE, buildScreenCopy } from '@gonggokok/core';
import { FILTER_DUES, FILTER_CATEGORIES, findRows, sortChipLabel, activeFilterCount, parseFind, serializeFind, FIND_PAGE, cleanTitle, type FindQuery } from '../src/application/findFlow.ts';
import { nextPickStart } from '../src/application/picksNav.ts';
import { banQuoteLine, draftView } from '../src/application/draftFlow.ts';
import { infoRows } from '../src/application/detailFit.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const frame = src('src/components/StartFrame.astro');
const picks = src('src/components/StartPicks.astro');
const find = src('src/components/FindScreen.astro');
const me = src('src/components/MeScreen.astro');
const sub = src('src/components/StartSubscribeDecision.astro');
const conds = src('src/components/StartConditions.astro');
const detail = src('src/pages/g/[slug].astro');
const detailFit = src('src/components/DetailFit.astro');

describe('1 알림 약속 0', () => {
  it('내 정보에 알림 행·안내문이 없다 · 구독 화면에도 없다', () => {
    expect(me).not.toContain('alertRow');
    expect(me).not.toMatch(/알림/);
    expect(sub).not.toMatch(/알림/);
    expect(SCREEN_COPY.subscribe.title).not.toMatch(/알림/);
  });
});

describe('2 「다른 대회 먼저 볼게요」 = 다음 카드', () => {
  it('p+1, 마지막이면 첫 카드(0칸 기준)', () => {
    expect(nextPickStart(1, 3)).toBe(1);
    expect(nextPickStart(2, 3)).toBe(2);
    expect(nextPickStart(3, 3)).toBe(0);
    expect(nextPickStart(1, 1)).toBe(0);
    expect(nextPickStart(0, 3)).toBe(0);
    expect(nextPickStart(2, 0)).toBe(0);
  });
  it('구독 화면 링크가 p를 싣고 추천 화면이 읽는다', () => {
    expect(sub).toContain('after=');
    expect(picks).toContain('nextUnusedPick');   // 20회차 r1: nextPickStart 위에 무료를 쓴 대회 건너뛰기
  });
  it('뒤로 가는 줄이 추천·찾기·상세·내 정보에도 같은 자리(본문 맨 위)에 있다', () => {
    expect(existsSync('src/components/BackLine.astro')).toBe(true);
    for (const s of [picks, find, me]) expect(s).toContain('<BackLine');
    expect(detail).toContain('<BackLine');
  });
});

describe('3 웹 잠김 CTA = prep.webCta', () => {
  it('맛보기 잠김 주 버튼 글자는 prep.webCta', () => {
    const copy = buildScreenCopy(true).prep;
    const v = draftView({ ready: true, name: '대회', allowed: true, free: false, result: { kind: 'ok', preview: { heading: 'h', text: 't', truncated: false }, headings: ['h', 'x'] } });
    expect(v!.cta).toEqual({ kind: 'subscribe', label: copy.webCta });   // 8회차 r1: SPEC 47줄 — 웹 잠김 주 버튼은 webCta
    expect(v!.cta.label).toBe('토스 앱에서 이어서 보기');
  });
  it('모바일은 바로 이어받기(lockedCtaHref), PC는 구독 결정 화면(QR) — 혜택 목록은 잠김 화면 안에', () => {
    expect(frame).toContain('lockedCtaHref');
    expect(readFileSync('src/components/StartSubscribeDecision.astro', 'utf8')).toContain('SCREEN_COPY.prep.webCta');
  });
});

describe('4 준비 화면', () => {
  it('A에도 공고 원문 보기(detail.source), 원문 링크 글자는 core', () => {
    expect(frame).toContain('id="draft-src"');
    expect(frame).toContain('SCREEN_COPY.detail.source');
    expect(frame).not.toMatch(/>원문 보기</);
  });
  it('B 원문 금지 문장 한 줄 — 「원문: “…”」 꼴', () => {
    expect(banQuoteLine('AI 사용 금지')).toBe('원문: “AI 사용 금지”');
    expect(banQuoteLine(null)).toBeNull();
    expect(banQuoteLine('  ')).toBeNull();
    expect(banQuoteLine('가'.repeat(200))!.length).toBeLessThan(130);
    expect(frame).toContain('id="title-ban"');
    expect(frame).toContain('banQuoteOf(');
  });
  it('제목은 말줄임 대신 줄바꿈(그림을 제목 위로 올려 폭을 다 쓴다)', () => {
    expect(frame).toMatch(/#title, #draft-title \{[^}]*white-space: normal/);
    expect(frame).not.toMatch(/#(?:draft-)?title[^{]*\{[^}]*text-overflow/);   // 말줄임 한 줄 0 — 6회차 r1: core titleNameFull을 최대 2줄(line-clamp 2)로 감싼다
    expect(frame).not.toMatch(/#(?:draft-)?title[^{]*\{[^}]*line-clamp: (?:1|3|4|5)\b/);
    expect(frame).toMatch(/\.f-titlerow \{[^}]*flex-direction: column/);
  });
  it('복사 알림은 copyDone·frameCopyDone 두 글자만 · 알림은 하단 CTA 바로 위', () => {
    expect(frame).not.toContain('목차·점검표만 복사했어요');
    expect(frame).not.toContain('질문까지 담았으니');
    expect(frame).toContain('frameCopyDone');
    expect(frame).not.toMatch(/\.toast \{[^}]*bottom: calc\(176px/);
    expect(frame).toContain('offsetHeight');   // 보이는 하단 바 높이 위에 얹는다
    expect(buildScreenCopy(true).prep.frameCopyDone).toBe('틀을 복사했어요');
  });
  it('잠김 안내 위 여백 ≥16px', () => {
    expect(frame).toMatch(/\.draft-lockline \{ margin: (2[4-9]|[3-9]\d)px/);
  });
  it('A 맨 위 「뼈대 예시예요」와 CTA 위 copyNote가 같은 말을 두 번 하지 않는다', () => {
    expect(frame).toContain("v.state !== 'A'");
  });
});

describe('5 상세 새 꼴 — 판정 배지 → 정보 행 3줄 → 하단 주 버튼 + 보조', () => {
  it('정보 행 3줄(마감·자격·상금), 회색 띠·구독 미리 보기·되풀이 0', () => {
    expect(detailFit).toContain('info-rows');
    expect(infoRows({ deadlineText: '12월 8일(화)', ddayLabel: 'D-day', tags: ['대학생'], prize: '총 상금 500만원' }).map((r) => r.label)).toEqual(['마감', '자격', '상금']);
    expect(infoRows({ deadlineText: '12월 8일(화)', ddayLabel: 'D-day', tags: [], eligLine: 'Eligibility: All' })[1].value).toBe('원문에서 확인해 주세요');
    expect(infoRows({ deadlineText: null, ddayLabel: null, tags: [], prize: null })[0].value).toBe('상시 모집');
    expect(infoRows({ deadlineText: '12월 8일(화)', ddayLabel: 'D-day', tags: [] }).length).toBe(2);   // 21회차 r1: 값 없는 상금 행은 숨긴다
    expect(detail).toContain('infoRows(');
    expect(detailFit).not.toContain('fit-quote');
    expect(detail).not.toContain('hero-d');
    expect(detail + detailFit).not.toContain('구독 미리 보기');
  });
  it('자격 행은 아래 인용이 있으면 인용을 되풀이하지 않고, 마감 상세는 배지 하나만 「마감됐어요」', () => {
    expect(detail).toContain('const eligShort = !elig &&');
    expect(detail).toContain('l.deadline && !closed ? dDayLabel');
    expect(detailFit).toContain('fit-badge no">마감됐어요');
  });
  it('보조 = 저장 + detail.source, 주 버튼은 하단 1개(detail.cta = picksCta)', () => {
    expect(detailFit).toContain('DETAIL_COPY.source');
    expect(detailFit).toContain('id="save-btn"');
    expect(detail).toContain('ctaFor(l.aiUse, DRAFT_ON)');
  });
  it('맞는 대회 카드에 상세로 가는 셰브론 1개', () => {
    expect((picks.match(/class="go"/g) ?? []).length).toBe(1);
  });
});

describe('6 찾기 — 순서·필터', () => {
  const T = '2026-12-08';
  const row = (name: string, deadline: string | null, category = '공모전') => ({ name, organizer: null, category, deadline } as never);
  it('기본 순서는 마감 가까운 순, 오늘 마감(D-day)은 맨 앞(core 26af404)', () => {
    const q: FindQuery = { text: '', chip: 'all', sort: 'soon' };
    const out = findRows([row('오늘', T), row('내일', '2026-12-09'), row('상시', null), row('닷새', '2026-12-13')], q, T).map((l) => l.name);
    expect(out).toEqual(['오늘', '내일', '닷새', '상시']);
  });
  it('「순서」 칩 글자는 현재 값', () => {
    expect(sortChipLabel('soon')).toBe('마감 가까운 순');
    expect(sortChipLabel('late')).toBe('마감 먼 순');
    expect(find).toContain('sortChipLabel(');
  });
  it('마감 범위: 이번 주(일요일까지)·이번 달·전체, 분류에 대외활동', () => {
    const rows = [row('오늘', T), row('주말', '2026-12-13'), row('다음주', '2026-12-14'), row('월말', '2026-12-31'), row('내년', '2027-01-05'), row('상시', null), row('활동', '2026-12-10', '대외활동')];
    const names = (due: 'all' | 'week' | 'month', chip: FindQuery['chip'] = 'all') => findRows(rows, { text: '', chip, sort: 'soon', due }, T).map((l) => l.name);
    expect(names('week')).toEqual(['오늘', '활동', '주말']);
    expect(names('month')).toEqual(['오늘', '활동', '주말', '다음주', '월말']);
    expect(names('all')).toHaveLength(7);
    expect(names('all', 'activity')).toEqual(['활동']);
  });
  it('적용 수 배지 = 기본값이 아닌 조건 수', () => {
    expect(activeFilterCount({ text: '', chip: 'all', sort: 'soon' })).toBe(0);
    expect(activeFilterCount({ text: '', chip: 'activity', sort: 'soon', due: 'week' })).toBe(2);
    expect(activeFilterCount({ text: 'ai', chip: 'all', sort: 'late', due: 'all' })).toBe(0);
  });
  it('저장·복원에 마감 범위가 실린다(옛 저장 값은 전체)', () => {
    const p = parseFind(serializeFind({ text: '', chip: 'activity', sort: 'soon', due: 'month', shown: FIND_PAGE }, 10));
    expect(p!.state.due).toBe('month'); expect(p!.state.chip).toBe('activity');
    expect(parseFind(JSON.stringify({ chip: 'contest' }))!.state.due).toBe('all');
  });
  it('필터 아이콘 → 전체 화면 필터 페이지, 하단 고정 「N건 보기」·초기화, 결과 위 칩 ≤5', () => {
    expect(existsSync('src/pages/find/filter/index.astro')).toBe(true);
    const f = src('src/pages/find/filter/index.astro') + src('src/components/FindFilter.astro');
    expect(f).toContain('건 보기');
    expect(f).toContain('data-reset');
    expect(f).toContain('bottomCta');
    expect(f).toContain('마감 범위');
    const labels = [...FILTER_DUES, ...FILTER_CATEGORIES].map((x) => x.label);   // 12/08: 선택지는 core findRules 한 곳 — 문 쪽은 다시 내보내기만
    for (const k of ['이번 주', '이번 달', '공모전', '지원사업', '대외활동']) expect(labels).toContain(k);
    expect(find).toContain('href="/find/filter/"');
    expect(find).toContain('flt-badge');
    expect(find).not.toMatch(/data-sheet|role="dialog"/);
    expect((find.match(/class=\{?`?chip /g) ?? []).length).toBeLessThanOrEqual(5);
  });
});

describe('7 글자·꼴 정리', () => {
  it('빈·오류 상태 버튼은 EMPTY_STATE.cta 하나', () => {
    expect(EMPTY_STATE.cta).toBe('나한테 맞는 대회 보기');
    expect(frame).not.toContain('>추천 보기<');
    expect(frame).toContain('EMPTY_STATE.cta');
  });
  it('질문 보기는 ListRow 꼴(구분선·눌림 반응)', () => {
    expect(conds).toMatch(/\.opt \{[^}]*border-top: 1px solid var\(--line\)/);
    expect(conds).not.toMatch(/\.opt \{[^}]*border-radius: 16px/);
    expect(conds).toMatch(/\.opt:active/);
  });
  it('구독 🎫 제목 위 왼쪽 40(12회차: 첫 화면만 96 가운데, 나머지 화면은 제목 위 왼쪽 40)', () => {
    expect(sub).toMatch(/\.sd-hero \{[^}]*margin: 0 0 12px/);
    expect(sub).toMatch(/#sd-body \{ text-align: left/);
  });
  it('cleanTitle은 core cleanName 하나 — 문 쪽 임시 이모지 걷기 0', () => {
    expect(src('src/application/findFlow.ts')).not.toContain('Extended_Pictographic');
    expect(cleanTitle('🥟 [한입중국어] 크루 모집 🇨🇳 ✨ (한입중국어)')).not.toMatch(/\[|🥟|✨/);
  });
  it('대필 고지 NO_GHOSTWRITING 바이트 그대로 — 문 쪽에서 새로 쓰지 않는다', () => {
    expect(me).toContain('{NO_GHOSTWRITING}');
  });
});
