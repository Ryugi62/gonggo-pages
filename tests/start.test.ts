import { POOL_GZIP_MAX, POOL_RAW_MAX, supplyCap, supplyFloor } from './_supplyFloor.ts';
import { compressPool } from '../scripts/pool-gzip.mjs';
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { buildPrepSources } from '../src/application/prepSources.ts';
import { buildPool, encodePool, decodePool, toCoreListing, pickCard, START_STEPS, answersToConditions, canAdvance, frameSourceLabel, NO_GHOSTWRITING, recommend, buildPrepFrame, hasOfficialCriteria } from '../src/application/startFlow.ts';
import { findForbidden } from '../src/domain/privacy.ts';
import { buildDay } from '../src/infrastructure/config.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { isAudition } from '../src/domain/topic.ts';
import { criteriaConfidence } from '@gonggokok/core';
import type { PublicListing } from '../src/domain/listing.ts';

const base = (o: Partial<PublicListing> = {}): PublicListing => ({
  slug: 'a', name: 'AI 데이터 공모전', category: '공모전', kind: '공모전', deadline: '2026-12-31', deadlineTime: null, rolling: false,
  url: 'https://ex.org/a', organizer: '기관', prize: '대상 300만원', eligibilityQuote: '대학생 누구나', tags: ['대학생'],
  constraints: { minAge: null, maxAge: null, studentOnly: true, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', ...o,
});

describe('SPEC v1.0 — 공식 평가 문장 내보내기(prepSources)', () => {
  it('url이 같은 원천 행의 brief.judging·deliverable만 가져온다', () => {
    const p = buildPrepSources([{ name: 'x', kind: '', due: '', due_date: null, url: 'https://ex.org/a', state: '후보', brief: { judging: '창의성 30%, 완성도 70%', deliverable: '기획서 A4 5쪽', source: 'projects/비공개 메모' } }], [base()]);
    expect(p.a).toEqual({ judging: '창의성 30%, 완성도 70%', deliverable: '기획서 A4 5쪽' });
    expect(JSON.stringify(p)).not.toContain('projects/');
  });
  it('「언급 없음」 judging은 버리고, 금지 토큰·내부 표지가 섞이면 그 칸을 버린다', () => {
    const p = buildPrepSources([
      { name: 'x', kind: '', due: '', due_date: null, url: 'https://ex.org/a', state: '후보', brief: { judging: '언급 없음(첨부 공고문 미열람)', deliverable: 'opp-1234 메모 GO' } },
    ], [base()]);
    expect(p.a).toBeUndefined();
  });
});

describe('SPEC v1.0 — 내부 메모 정제', () => {
  const one = (judging: string, deliverable = '') => buildPrepSources([{ name: 'x', kind: '', due: '', due_date: null, url: 'https://ex.org/a', state: '후보', brief: { judging, deliverable } }], [base()]).a;
  it('「못 읽음」 judging은 버린다', () => { expect(one('못 읽음: 요강에 없음')).toBeUndefined(); });
  it('괄호 속 판독 메모는 지우고 본문은 남긴다', () => { expect(one('기획창의30·AI활용25 (11/01 판독)')?.judging).toBe('기획창의30·AI활용25'); });
  it('ASK·note·로그인 벽 같은 내부 낱말이 남으면 그 칸을 버린다', () => {
    expect(one('창의성 30%', '3분 데모영상(YouTube 공개 — 공개 업로드는 ASK)')?.deliverable).toBe('3분 데모영상');
    expect(one('창의성 30%', '구글폼 신청, 분량 상세 못 읽음: 구글폼 로그인 벽')?.deliverable ?? null).toBeNull();
  });
});

describe('SPEC v1.0 — 추천 재료(pool)', () => {
  it('열린 공고만, 인용은 120자 이하, 쓰는 조항만', () => {
    const long = '가'.repeat(400);
    const pool = buildPool([base({ eligibilityQuote: long, clauses: [{ kind: 'ONSITE', quote: '본선 오프라인', source: 'u' }, { kind: 'DUPLICATE_AWARD', quote: '중복 수상 불가', source: 'u' }] }), base({ slug: 'old', deadline: '2026-11-01' })], {}, '2026-12-02');
    expect(pool.map((l) => l.slug)).toEqual(['a']);
    expect(pool[0].eligibilityQuote!.length).toBeLessThanOrEqual(121);
    expect(pool[0].clauses.map((c) => c.kind)).toEqual(['ONSITE']);
  });
  it('압축 인코딩 왕복이 같다', () => {
    const pool = buildPool([base({ clauses: [{ kind: 'TEAM', quote: '4인 이하', source: 'u' }] }), base({ slug: 'r', rolling: true, deadline: null, constraints: { minAge: 19, maxAge: 34, studentOnly: false, region: '경남', business: ['예비창업'], open: false } })], { a: { judging: '창의성 30%', deliverable: '기획서' } }, '2026-12-02');
    expect(decodePool(JSON.parse(JSON.stringify(encodePool(pool))))).toEqual(pool);
  });
  it('core 공고 모양으로 옮긴다(judging 연결)', () => {
    const l = toCoreListing(base(), { judging: '창의성 30%', deliverable: null });
    expect(l.judging).toBe('창의성 30%');
    expect(l.constraints.studentOnly).toBe(true);
  });
});

describe('SPEC v1.0 AC-40 — 질문 5단계', () => {
  it('질문은 신분 → 전공 계열 → 목표 → 주당 시간 → 지역·대면', () => {
    expect(START_STEPS.map((s) => s.key)).toEqual(['status', 'field', 'goals', 'hours', 'place']);
  });
  it('답이 없으면 다음으로 못 가고, 지역은 비워도 된다', () => {
    expect(canAdvance('status', {})).toBe(false);
    expect(canAdvance('status', { status: '대학생' })).toBe(true);
    expect(canAdvance('goals', { goals: [] })).toBe(false);
    expect(canAdvance('place', { mode: '온라인만' })).toBe(true);
  });
  it('답 → 조건', () => {
    const c = answersToConditions({ status: '대학생', field: '이공', goals: ['상금'], hours: 8, mode: '온라인만', region: '', age: '' });
    expect(c).toEqual({ status: '대학생', age: null, field: '이공', goals: ['상금'], hoursPerWeek: 8, region: null, mode: '온라인만' });
  });
});

describe('SPEC v1.0 AC-41 — 추천 카드', () => {
  it('제목·D-n·이유·자격 인용·준비 부담·틀 주소·원문', () => {
    const pool = buildPool([base()], {}, '2026-12-02');
    const [r] = recommend(pool, answersToConditions({ status: '대학생', field: '이공', goals: ['상금'], hours: 8, mode: '온라인만' })!, '2026-12-02');
    const card = pickCard(r, '2026-12-02');
    expect(card.title).toBe('AI 데이터 공모전');
    expect(card.dday).toBe('D-29');
    expect(card.reasons.length).toBeGreaterThanOrEqual(2);
    expect(card.quote).toBe('대학생 누구나');
    expect(card.burden).toMatch(/^준비 부담 (낮음|보통|높음) · 약 \d+시간$/);
    expect(card.frameHref).toBe('/start/frame/?g=a');
    expect(card.url).toBe('https://ex.org/a');
  });
});

describe('SPEC v1.0 AC-42 — 준비 틀 표시', () => {
  it('출처 배지 문구', () => {
    expect(frameSourceLabel('공식')).toBe('공고 원문 평가항목');
    expect(frameSourceLabel('분류 기본')).toMatch(/공식 아님/);
  });
  it('대필 금지 문장은 core 한 곳', () => {
    expect(NO_GHOSTWRITING).toContain('제출용 완성 원고를 대신 쓰거나 제출하지 않습니다');
  });
});

// S2·S3 — 실데이터(커밋된 data/listings.json + data/prep.json)
const hasData = existsSync('data/listings.json') && existsSync('data/prep.json');
describe.runIf(hasData)('SPEC v1.0 S2·S3 — 실데이터', () => {
  // 12/08: 고정 12/02이면 그 뒤 마감된 공고까지 pool에 들어가 실제 빌드(buildDay)보다 부푼다(808KB vs 680KB) — 실제 빌드와 같은 날짜로 잰다
  const today = buildDay();
  const file = hasData ? JSON.parse(readFileSync('data/listings.json', 'utf8')) : { listings: [] };
  const prep = hasData ? JSON.parse(readFileSync('data/prep.json', 'utf8')) : {};
  const pool = buildPool(file.listings, prep, today);
  const samples = [
    ['대학생', '이공', ['상금'], 8, '온라인만'], ['대학생', '인문·사회', ['경력'], 3, '온라인만'], ['대학생', '상경', ['상금', '경력'], 8, '대면 가능'],
    ['대학생', '예체능', ['상금'], 15, '대면 가능'], ['졸업·취준', '이공', ['경력'], 8, '온라인만'], ['졸업·취준', '인문·사회', ['상금'], 3, '온라인만'],
    ['예비창업', '상경', ['창업 자금'], 15, '대면 가능'], ['예비창업', '이공', ['창업 자금', '상금'], 8, '온라인만'], ['대학생', '무관', ['해외', '경력'], 8, '온라인만'],
    ['대학생', '무관', ['상금'], 3, '온라인만'], ['졸업·취준', '예체능', ['경력'], 15, '대면 가능'], ['대학생', '상경', ['창업 자금'], 8, '온라인만'],
  ] as const;
  it('pool이 열린 공고 대부분을 담고 전송 크기(gzip) 250KB 이하·원본 1MB 이하, 금지 토큰 0', async () => {
    expect(pool.length).toBe(file.listings.filter((l: any) => isOpen(l, today) && !isAudition(l)).length); // 열린 공고에서 오디션만 뺀 전부
    const s = JSON.stringify(encodePool(pool));
    // 실측 12/02: 613KB · gzip 161KB → 12/04 데이터(열린 공고 1,869): 691KB. 화면이 받는 건 gzip이라 전송 크기를 컷으로(§55, 데이터 증가 대비)
    supplyCap('추천 자료 전송 크기', (await compressPool(s)).byteLength, POOL_GZIP_MAX);   // 12/21 열린 공고 2,507건(합친 뒤)에 gzip 213KB
    supplyCap('추천 자료 원본 크기', Buffer.byteLength(s), POOL_RAW_MAX); // §60: 매일 공급으로 열린 공고가 늘어 800KB→1MB(전송 크기는 위 gzip 200KB 컷이 지킨다)
    expect(decodePool(JSON.parse(s))).toEqual(pool);
    expect(findForbidden(s)).toEqual([]);
  });
  it('pool은 같은 출처 주소끼리 모여 있다(gzip이 비슷한 글을 한 창에서 접도록) — 열린 공고·내용은 그대로, 추천은 순서와 무관', () => {
    const key = (u: string) => u.replace(/^https?:\/\/(www\.)?/, '');
    const urls = pool.map((l) => key(l.url));
    expect(urls).toEqual([...urls].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    const shuffled = [...pool].reverse();
    const c = answersToConditions({ status: '대학생', field: '이공', goals: ['상금'], hours: 8, mode: '온라인만' })!;
    expect(recommend(shuffled, c, today).map((r) => r.url)).toEqual(recommend(pool, c, today).map((r) => r.url));
  });
  for (const [status, field, goals, hours, mode] of samples) {
    it(`조건 ${status}·${field}·${goals.join('+')}·주${hours}h·${mode} → 3개, 이유≥2·근거·부담·원문`, () => {
      const r = recommend(pool, answersToConditions({ status, field, goals: [...goals], hours, mode })!, today);
      expect(r.length).toBe(3);
      for (const x of r) {
        expect(x.reasons.length).toBeGreaterThanOrEqual(2);
        expect(x.evidence.quote ?? x.evidence.note).toBeTruthy();
        expect(x.burden.level).toBeTruthy();
        expect(x.url).toMatch(/^https?:\/\//);
      }
    });
  }
  it('준비 틀 전수: 공식 표시는 공식 평가 문장이 있을 때만(거짓 표시 0)', () => {
    let official = 0;
    for (const l of pool) {
      const f = buildPrepFrame(l, today);
      // 확신 관문(12/07): 평가 문장이 읽혀도 잘림·배점 합≠100·비항목 낱말이면 공식으로 내세우지 않는다 — 공식이면 읽히는 문장에서, 아니면 관문이 막은 것
      expect(f.source === '공식').toBe(hasOfficialCriteria(l.judging) && criteriaConfidence(l.judging).ok);
      if (f.source === '공식') official++;
      expect(f.criteria.length).toBeGreaterThan(0);
    }
    supplyFloor('준비 틀 공식 평가항목 공고', official, 20); // 실측 12/02: 열린 1,700건 중 35건(2.1%) — 원문 평가항목 수집 확대는 2단계
  });
});
