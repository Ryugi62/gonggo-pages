import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { LIBERAL_ARTS, liberalArtsReason, recommend, type Listing } from '@gonggokok/core';
import { quickFromSearch, LIBERAL_QUICK_HREF, recommendQuick } from '../src/application/quickStart.ts';

// SPEC §52 빈칸 5 — 홈 첫 화면과 /start/ 첫 단계의 「문과·상경」 빠른 조건 1개 → 바로 /start/picks/
const mk = (o: Partial<Listing>): Listing => ({
  slug: 'x', name: '청년 마케팅 아이디어 공모전', category: '공모전', deadline: '2026-12-30', deadlineTime: null, rolling: false, url: 'https://ex.org/x',
  organizer: '창원시청', prize: '대상 300만원', eligibilityQuote: '대학생 누구나', constraints: { minAge: null, maxAge: null, studentOnly: true, region: null, business: null, open: true },
  clauses: [], aiUse: 'UNSTATED', judging: null, deliverable: null, ...o,
});

describe('빠른 조건 해석', () => {
  it('?mode=liberal이면 문과·상경 조건, 아니면 null(기존 5단계 답을 쓴다)', () => {
    const q = quickFromSearch('?mode=liberal');
    expect(q?.label).toBe(LIBERAL_ARTS.label);
    expect(q?.conditions.field).toBe('상경');
    expect(q?.conditions.status).toBe('대학생');
    expect(quickFromSearch('')).toBeNull();
    expect(quickFromSearch('?mode=other')).toBeNull();
  });
  it('빠른 조건으로 추천하면 기업·기관 기획·마케팅 공모가 앞서고 이유 첫 줄이 실제 유형·주최 문장(liberalArtsReason)', () => {
    const pool = [
      mk({ slug: 'dev', name: '대학생 AI 개발 해커톤', category: '해커톤', organizer: '민간 커뮤니티' }),
      mk({ slug: 'mk', name: '청년 마케팅 아이디어 공모전', organizer: '창원시청' }),
      mk({ slug: 'mk2', name: '브랜드 광고 기획 공모전', organizer: '한국관광공사' }),
      mk({ slug: 'mk3', name: '소비자 캠페인 제안 공모전', organizer: '한국소비자원' }),
    ];
    const q = quickFromSearch('?mode=liberal')!;
    const r = recommendQuick(pool, q, '2026-12-02', 3);
    expect(r.map((x) => x.listing.slug)).not.toContain('dev');
    expect(r[0].reasons[0]).toBe(liberalArtsReason(r[0].listing));
    expect(r[0].reasons[0]).toMatch(/(이|가) 여는 .+(공모전|대외활동)이에요$/);
    // 일반 추천과 달리 옵션이 켜졌는지(같은 조건 + 옵션 없음이면 이유에 없다)
    expect(recommend(pool, q.conditions, '2026-12-02', 3)[0].reasons[0]).not.toMatch(/여는 .+(공모전|대외활동)이에요$/);
  });
  it('빠른 조건 링크는 /start/picks/?mode=liberal', () => { expect(LIBERAL_QUICK_HREF).toBe('/start/picks/?mode=liberal'); });
});

describe('화면 소스', () => {
  it('/start/ 첫 단계와 홈에 빠른 조건 행(LIBERAL_ARTS 문안)', () => {
    expect(readFileSync('src/components/StartConditions.astro', 'utf8')).toContain('LIBERAL_ARTS.label');
    expect(readFileSync('src/components/StartConditions.astro', 'utf8')).toContain('LIBERAL_QUICK_HREF');
    expect(readFileSync('src/pages/index.astro', 'utf8')).toContain('LIBERAL_QUICK_HREF');
  });
  it('추천 화면은 빠른 조건이면 liberalArts 옵션으로 추천하고 조건 줄에 문과·상경', () => {
    const s = readFileSync('src/components/StartPicks.astro', 'utf8');
    expect(s).toContain('quickFromSearch');
    expect(s).toContain('recommendQuick');
  });
});

import { quickLine } from '../src/application/quickStart.ts';
describe('검수 r1·r2 — 빠른 조건 줄', () => {
  it('상경이 두 번 나오지 않고 고르지 않은 값을 답처럼 늘어놓지 않는다', () => {
    const q = quickFromSearch('?mode=liberal')!;
    const l = quickLine(q);
    expect((l.match(/상경/g) ?? []).length).toBe(1);
    expect(l).toContain('문과·상경');
    expect(l).toContain('기본 조건');
  });
  it('추천 화면에 눌러지지 않는 「커피 한 잔」 문장이 없다', () => { expect(readFileSync('src/components/StartPicks.astro', 'utf8')).not.toContain('id="pitch"'); });
});

describe('검수 r1 — 작은 정리', () => {
  it('무료 틀 시트 「무료 틀 쓰기」는 채운 파랑 주 버튼', () => {
    const s = readFileSync('src/components/StartPicks.astro', 'utf8');
    expect(s).not.toContain('btn secondary fs-yes');
    expect(s).toMatch(/\.fs-yes \{[^}]*background: var\(--btn\)[^}]*color: var\(--on-brand\)/);
  });
  it('등록하기가 꺼진 이유를 한 줄로', () => { expect(readFileSync('src/components/TeamProfile.astro', 'utf8')).toContain('id="save-hint"'); });
  it('후보 카드 이유 줄은 칩과 겹치지 않게 한 줄로 합친다', () => { expect(readFileSync('src/components/TeamHub.astro', 'utf8')).toContain("whys.join(' · ')"); });
});

import { tidyQuote, LIBERAL_SUB_SHOWN } from '../src/application/quickStart.ts';
describe('2회차 r1 — 약속 문장·자격 줄', () => {
  it('빠른 조건 약속은 기업·공공기관 먼저(core c99afea와 같다)', () => { expect(LIBERAL_SUB_SHOWN).toBe('기업·공공기관이 여는 기획·마케팅·아이디어 공모부터 볼게요'); });
  it('자격 인용의 다음 절 꼬리(● 공모 분야 …)는 잘라 낸다', () => {
    expect(tidyQuote('참가 자격 - 홍천군 소재 대학 학생 등) ● 공모 분야 : 기획')).toBe('홍천군 소재 대학 학생 등)');
    expect(tidyQuote('대학생 누구나')).toBe('대학생 누구나');
    expect(tidyQuote('※ 참고')).toBe('※ 참고');
    expect(tidyQuote('참가 자격 - 홍천군 지역 홍보에 관심 있는 누구나')).toBe('홍천군 지역 홍보에 관심 있는 누구나');
    expect(tidyQuote('모집 대상 및 인원 - 대학생')).toBe('대학생');
  });
  it('홈·시작 화면 행이 넓힌 문장을 쓴다', () => {
    expect(readFileSync('src/pages/index.astro', 'utf8')).toContain('LIBERAL_SUB_SHOWN');
    expect(readFileSync('src/components/StartConditions.astro', 'utf8')).toContain('LIBERAL_SUB_SHOWN');
    expect(readFileSync('src/components/StartPicks.astro', 'utf8')).toContain('tidyQuote');
  });
});

describe('5회차 — 추천 카드 한 장 = 행동 1개, 아랫줄은 두 행', () => {
  const s = readFileSync('src/components/StartPicks.astro', 'utf8');
  it('카드에 후기 링크를 두지 않는다(틀 화면 맨 끝 한 줄로만)', () => { expect(s).not.toContain('수상 후기 틀'); expect(s).not.toContain("className = 'rv'"); });
  it('준비 부담 줄 / 행동 줄 두 행(390폭에서 줄바꿈 0)', () => {
    expect(s).toMatch(/\.pick \.pfoot \{[^}]*flex-direction: column/);
    expect(s).toMatch(/\.pick \.frame \{[^}]*white-space: nowrap/);
  });
});

import { eligibilitySnippet } from '../src/application/quickStart.ts';
describe('5회차 — 자격 줄은 판정 낱말이 남게 자른다', () => {
  it('짧으면 그대로', () => { expect(eligibilitySnippet('대학생 누구나')).toBe('대학생 누구나'); });
  it('길면 「누구나·제한 없음」이 있는 쪽을 남긴다', () => {
    const q = '참가 자격: 우리 지역 문화와 관광에 대해 깊은 애정과 아이디어를 가지고 있으며 콘텐츠 제작에 관심 있는 누구나';
    const r = eligibilitySnippet(q);
    expect(r.endsWith('관심 있는 누구나')).toBe(true);
    expect(r.length).toBeLessThanOrEqual(46);
    expect(r.startsWith('…')).toBe(true);
  });
  it('판정 낱말이 없으면 앞부분을 자른다', () => { expect(eligibilitySnippet('가'.repeat(100))).toBe(`${'가'.repeat(43)}…`); });
  it('화면이 쓴다', () => { expect(readFileSync('src/components/StartPicks.astro', 'utf8')).toContain('eligibilitySnippet'); });
});

import { picksHrefFor } from '../src/application/quickStart.ts';
describe('5회차 r3 — 추천 순서 고정·돌아가는 링크', () => {
  const pool = ['a', 'b', 'c', 'd', 'e', 'f'].map((slug, i) => mk({ slug, name: `청년 마케팅 아이디어 공모전 ${i}`, organizer: '창원시청' }));
  it('같은 조건·같은 날이면 풀 순서·무료 틀 상태와 상관없이 추천 3건이 같다', () => {
    const q = quickFromSearch('?mode=liberal')!;
    const a = recommendQuick(pool, q, '2026-12-02', 3).map((r) => r.listing.slug);
    const b = recommendQuick([...pool].reverse(), q, '2026-12-02', 3).map((r) => r.listing.slug);
    expect(b).toEqual(a);
  });
  it('「추천으로」는 빠른 조건을 잃지 않는다', () => {
    expect(picksHrefFor('?g=x&p=2&m=liberal', '2')).toBe('/start/picks/?mode=liberal#pick-2');
    expect(picksHrefFor('?g=x', null)).toBe('/start/picks/');
    expect(picksHrefFor('?g=x&m=liberal', null)).toBe('/start/picks/?mode=liberal');
    expect(picksHrefFor('?g=x&p=9x', '9x')).toBe('/start/picks/');
  });
  it('추천 카드가 빠른 조건이면 틀 주소에 m=liberal을 싣고, 틀 화면이 쓴다', () => {
    expect(readFileSync('src/components/StartPicks.astro', 'utf8')).toContain('m=liberal');
    expect(readFileSync('src/components/StartFrame.astro', 'utf8')).toContain('picksHrefFor');
  });
});
