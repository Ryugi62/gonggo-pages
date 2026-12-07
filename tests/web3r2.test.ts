// 12/07 웹 3회차 검수 r1(73점) 감점 반영 — 글자는 전부 core 키, 문 쪽 사본·새 글자 0.
// 순수 판정은 시험이, 화면 배선은 소스 검사가 잡는다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildScreenCopy, titleName, NO_ANSWERS, NO_GHOSTWRITING, listRows, HEADER_ICON } from '@gonggokok/core';
import { draftView, copyNote, lockedFrameHeadings, DRAFT_LOCK_LINE, type DraftResult } from '../src/application/draftFlow.ts';
import { withoutAnyoneForYouth } from '../src/application/listClean.ts';
import { tagsFor, parseConstraints } from '../src/domain/eligibility.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const copy = buildScreenCopy(true).prep;
const LONG = '2026 슈만 챌린지: 한-EU 파트너십 강화를 위한 정책 아이디어 공모전 (주한EU대표부, 총상금 2,500만원)';
const fail: DraftResult = { kind: 'fallback', reason: 'timeout' };

describe('1 제목 이름 — titleName', () => {
  it('C 제목은 titleName 이름 + 준비 틀이에요, 제목 아래 draftFailNote 한 줄, 「초안 대신」 0', () => {
    const v = draftView({ ready: true, name: LONG, allowed: true, free: false, result: fail })!;
    expect(v.title).toBe(copy.draftFailTitle!.replace('{name}', titleName(LONG)));
    expect(v.title.length).toBeLessThan(40);
    expect(v.title).not.toContain('초안 대신');
    expect(v.note).toBe(copy.draftFailNote);
  });
  it('B·A 제목도 titleName', () => {
    expect(draftView({ ready: true, name: LONG, allowed: false, free: false, result: null })!.title).toBe(copy.title.replace('{name}', titleName(LONG)));
    const ok: DraftResult = { kind: 'ok', preview: { heading: 'h', text: 't', truncated: true }, headings: ['h', 'x'] };
    expect(draftView({ ready: true, name: LONG, allowed: true, free: false, result: ok })!.title).toBe(`${titleName(LONG)} 초안 맛보기예요`);   // 11회차: 무료를 쓴 뒤 A는 맛보기라고 말한다
  });
});

describe('2 잠긴 화면 이유 — B·C도', () => {
  it('무료를 쓴 뒤 B·C는 draftLocked 한 줄 + 잠긴 항목 제목', () => {
    const rest = ['해결 방식', '기대 효과'];
    for (const o of [{ allowed: false, result: null }, { allowed: true, result: fail }] as const) {
      const v = draftView({ ready: true, name: 'X', free: false, lockedFrame: rest, ...o })!;
      expect(v.lockLine).toBe(o.allowed ? buildScreenCopy(true).prep.draftFailLocked : DRAFT_LOCK_LINE);   // 13회차: C(초안 없는 대회)는 draftFailLocked, B는 draftLocked 그대로
      expect(v.lockedHeadings).toEqual(rest);
      const open = draftView({ ready: true, name: 'X', free: true, lockedFrame: rest, ...o })!;
      expect(open.lockLine).toBeNull();
      expect(open.lockedHeadings).toEqual([]);
    }
  });
  it('잠긴 제목 = 틀 앞 2개 뒤 평가항목 이름', () => {
    expect(lockedFrameHeadings({ criteria: [{ name: 'a' }, { name: 'b' }, { name: 'c' }, { name: 'd' }] } as never)).toEqual(['c', 'd']);
  });
  it('화면: 틀 앞부분 → 잠김 줄 → 잠긴 목록 순서', () => {
    const s = src('src/components/StartFrame.astro');
    expect(s.indexOf('id="draft-front"')).toBeLessThan(s.indexOf('id="draft-lockline"'));
  });
});

describe('3 C 하단 주 버튼 1개', () => {
  it('하단 바에는 복사 주 버튼만, 「AI 점검」은 본문 글자 링크', () => {
    const s = src('src/components/StartFrame.astro');
    const bar = s.slice(s.indexOf('id="bar"'), s.indexOf('id="draft-bar"'));
    expect(bar).not.toContain('copy-ai');
    expect(bar).toContain('id="copy-md"');
    const body = s.slice(s.indexOf('<article id="body"'), s.indexOf('id="locked"'));
    expect(body).toContain('id="copy-ai"');
    expect(body).toContain('tm-textbtn');
  });
});

describe('3·10 core 새 키', () => {
  it('본문 링크 이름 = FRAME_COPY_LABEL.secondaryLink, 내 정보 구독 행 보조 줄 = me.subOff', () => {
    expect(src('src/components/StartFrame.astro')).toContain('{FRAME_COPY_LABEL.secondaryLink}');
    expect(src('src/components/MeScreen.astro')).toContain('<span>{ME.subOff}</span>');
  });
});

describe('4 복사 바 옆 한 줄·내 정보 고지', () => {
  it('준비 화면 한 줄은 prep.copyNote', () => {
    expect(copyNote(true)).toBe('본인 경험으로 바꿔 써야 제출할 수 있어요');
    expect(copyNote(false)).toBe(buildScreenCopy(false).prep.copyNote);
    const s = src('src/components/StartFrame.astro');
    expect(s).toContain('copyNote(DRAFT_ON)');
    expect(s).not.toContain('{NO_GHOSTWRITING_BAR}');
  });
  it('내 정보 하단 고지는 core NO_GHOSTWRITING 그대로', () => {
    const me = src('src/components/MeScreen.astro');
    expect(me).toContain('{NO_GHOSTWRITING}');
    expect(me).not.toContain('NO_GHOSTWRITING_BAR');
    expect(NO_GHOSTWRITING.length).toBeGreaterThan(10);
  });
});

describe('5 답 없이 들어온 화면', () => {
  it('추천·준비 화면이 NO_ANSWERS 글자와 주 버튼(질문 1로)', () => {
    const p = src('src/components/StartPicks.astro');
    expect(p).toContain('NO_ANSWERS.line');
    expect(p).toContain('NO_ANSWERS.cta');
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('NO_ANSWERS.line');
    expect(f).toContain('NO_ANSWERS.cta');
  });
});

describe('6 추천 부제 — 고른 값 그대로', () => {
  it('intakeSummary를 쓴다', () => {
    expect(src('src/components/StartPicks.astro')).toContain('intakeSummary(');
  });
});

describe('7 찾기 목록 — core listRows', () => {
  it('입주기업 모집·설문조사 참여 0건', () => {
    const r = (name: string, slug: string) => ({ name, slug, organizer: 'A', deadline: '2026-12-30' });
    const out = listRows([r('2026 입주기업 모집 공고', 'a'), r('설문조사 참여자 모집', 'b'), r('진짜 공모전', 'c')], '2026-12-07');
    expect(out.map((x) => x.slug)).toEqual(['c']);
  });
  it('목록·추천 재료가 core listRows를 거치고 문 쪽 사본은 없다', () => {
    expect(src('src/adapters/site/data.ts')).toContain('listRows(');
    expect(src('src/adapters/site/startPool.ts')).toContain('buildPool(listings,');   // 같은 정리 목록(listRows는 data.ts에서 한 번)
    const lc = src('src/application/listClean.ts');
    expect(lc).not.toContain('isNoiseListing');
    expect(lc).not.toContain('cleanForList');
  });
});

describe('8 추천 카드 넘김 점', () => {
  it('누르는 넓이 ≥44px', () => {
    const p = src('src/components/StartPicks.astro');
    expect(p).not.toContain('.dots button');   // 8회차: 점 자체를 뺐다 — 누르는 행(#more-list .row)은 min-height로 맡는다
    expect(p).toContain('#more-list .row');
  });
});

describe('9 상세 자격 칩 — 초·중·고 누구나', () => {
  it('youthOnly 공고에는 「누구나」 칩이 없다', () => {
    const l = { name: '제5회 청소년창작영상제', eligibilityQuote: '국내·외 초·중·고등학생 누구나', tags: ['누구나'] };
    expect(withoutAnyoneForYouth(l).tags).toEqual([]);
    expect(withoutAnyoneForYouth({ name: '대학생 공모전', eligibilityQuote: '누구나', tags: ['누구나'] }).tags).toEqual(['누구나']);
  });
  it('내보내기 쪽 tagsFor도 같은 판정', () => {
    const q = '국내·외 초·중·고등학생 누구나';
    const n = '제5회 청소년창작영상제';
    expect(tagsFor(q, n, parseConstraints(q, n))).not.toContain('누구나');
  });
  it('공개 목록이 이 보정을 거친다', () => {
    expect(src('src/adapters/site/data.ts')).toContain('withoutAnyoneForYouth');
  });
});

describe('11 머리줄 「내 정보」 같은 자리', () => {
  it('질문·준비·구독 화면도 headerAction', () => {
    for (const p of ['src/pages/start/index.astro', 'src/pages/start/frame/index.astro', 'src/pages/start/subscribe/index.astro']) {
      expect(src(p)).toContain('headerAction');
      expect(src(p)).toContain('HEADER_ICON');
    }
    expect(HEADER_ICON.to).toBe('me');
  });
});
