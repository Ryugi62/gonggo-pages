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
