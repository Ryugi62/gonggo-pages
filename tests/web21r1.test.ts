// 12/08 웹 21회차 r1(82점·막힘 0) — 상세 주 버튼 약속·A 끝 다음 행동·첫 화면 아래 단서·A 라벨 한 번·잠긴 혜택 머리·더 보기 이름·상세 빈 상금 행.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { infoRows } from '../src/application/detailFit.ts';
import { ctaLabelForCard, freeNoticeForCard, labelPlan, MORE_OPEN_LABEL, MORE_CLOSE_LABEL, LOCKED_BENEFITS_HEADING, NEXT_PICKS_LABEL } from '../src/application/draftFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const free = { draft: true, aiUse: 'UNSTATED', opened: [] as string[], slug: 'x' };

describe('1 상세 주 버튼은 맞는 대회 카드와 같은 판정(loadDraft)', () => {
  it('초안이 없다고 확인되면 「이 대회로 준비 시작하기」·무료 예고 줄 없음', () => {
    expect(ctaLabelForCard(free, false)).toBe('이 대회로 준비 시작하기');
    expect(freeNoticeForCard(free, false)).toBeNull();
  });
  it('아직 모르거나 있으면 기존 글자', () => {
    expect(ctaLabelForCard(free, true)).toBe('이 대회로 초안 만들기');
    expect(ctaLabelForCard(free, undefined)).toBe('이 대회로 초안 만들기');
  });
  it('상세 스크립트가 loadDraft로 초안 유무를 알아내 글자를 바꾼다', () => {
    const d = src('src/components/DetailFit.astro');
    expect(d).toContain('loadDraft(');
    expect(d).toContain('ctaLabelForCard(');
    expect(d).toContain('freeNoticeForCard(');
  });
});

describe('2 준비 A 끝 「맞는 대회로 돌아가기 ›」 한 행', () => {
  it('글자와 행이 있고 A에서만 보인다', () => {
    expect(NEXT_PICKS_LABEL).toBe('맞는 대회로 돌아가기');
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('id="draft-next"');
    expect(f).toContain("show('draft-next'");
    expect(f).toMatch(/\.draft-srcrow \.orig, \.draft-srcrow \.draft-next/);
  });
});

describe('3 첫 화면 아래 단서', () => {
  it('히어로 높이가 머리줄 아래 한 화면을 채워 분류 묶음은 844 밖에서 시작한다(U9 ②, 옛 −250 비침은 걷음)', () => {
    const h = src('src/pages/index.astro');
    const rule = h.split('\n').find((l) => /^\s*\.home-hero \{/.test(l)) ?? '';
    expect(rule).toMatch(/min-height: calc\(100dvh - 81px\)/);
    expect(rule).toContain('justify-content: center');
  });
});

describe('4 준비 A 라벨은 첫 항목에만, 둘째부터 예시는 인용 꼴', () => {
  const rows = [{ label: '쓸 것', text: 'a' }, { label: '넣을 근거', text: 'b' }, { label: '예시 문장', text: 'c' }];
  it('첫 항목은 라벨 3개 그대로', () => {
    const seen = { labeled: false };
    const p = labelPlan(rows, seen);
    expect(p.map((r) => r.label)).toEqual(['쓸 것', '넣을 근거', '예시 문장']);
    expect(p.every((r) => !r.quote)).toBe(true);
    expect(seen.labeled).toBe(true);
  });
  it('둘째 항목부터 라벨 없이 같은 순서, 예시만 인용', () => {
    const seen = { labeled: true };
    const p = labelPlan(rows, seen);
    expect(p.map((r) => r.label)).toEqual([null, null, null]);
    expect(p.map((r) => r.quote)).toEqual([false, false, true]);
    expect(p.map((r) => r.text)).toEqual(['a', 'b', 'c']);
  });
  it('라벨 없는 줄만 있는 항목은 첫 항목 표시를 쓰지 않는다', () => {
    const seen = { labeled: false };
    labelPlan([{ label: null, text: 'z' }], seen);
    expect(seen.labeled).toBe(false);
  });
  it('인용 꼴 CSS(왼쪽 선 2px)가 있다', () => {
    expect(src('src/components/StartFrame.astro')).toMatch(/\.ms-quote \{[^}]*border-left: 2px solid/);
  });
});

describe('5 잠긴 화면 혜택 머리 「구독하면」', () => {
  it('글자 상수와 화면 연결', () => {
    expect(LOCKED_BENEFITS_HEADING).toBe('구독하면');
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('LOCKED_BENEFITS_HEADING');
    expect(f).not.toContain("show('draft-benefits-h', !aLockNote)");
  });
});

describe('6 「더 보기」가 펼치는 것', () => {
  it('목차와 점검표 보기 / 접기', () => {
    expect(MORE_OPEN_LABEL).toBe('목차와 점검표 보기');
    expect(MORE_CLOSE_LABEL).toBe('접기');
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('id="more-sum">{MORE_OPEN_LABEL}<');
    expect(f).not.toContain("'더 보기'; });");
  });
});

describe('7 상세 빈 상금 행은 숨긴다', () => {
  const base = { deadlineText: '12/25 마감', ddayLabel: 'D-17', tags: ['대학생'] };
  it('상금이 없으면 마감·자격 두 행', () => {
    expect(infoRows({ ...base, prize: null }).map((r) => r.label)).toEqual(['마감', '자격']);
    expect(infoRows({ ...base, prize: '  ' }).map((r) => r.label)).toEqual(['마감', '자격']);
  });
  it('상금이 있으면 세 행, 자격은 비어도 줄이 있다', () => {
    expect(infoRows({ ...base, prize: '500만원' }).map((r) => r.label)).toEqual(['마감', '자격', '상금']);
    expect(infoRows({ ...base, tags: [], prize: null })[1]!.value).toBe('원문에서 확인해 주세요');
  });
});
