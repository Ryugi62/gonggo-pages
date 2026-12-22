import { describe, it, expect } from 'vitest';
import { mkdtempSync, readFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { scrubTitle } from '../src/domain/titleScrub.ts';
import { applyFill } from '../src/application/applyFill.ts';
import { fillTargets } from '../src/application/fillTargets.ts';
import { supplyCap, supplyFloor } from './_supplyFloor.ts';

// SPEC §60 개정(12/22) — 12/16~12/22 공급 회차 7번 연속 실패: 새 공고의 자격 칸이 비고, 자료 양 기준 하나가 배포 전체를 세웠다
const mk = (slug: string, p: object = {}) => ({
  slug, name: `${slug} 공모전`, category: '공모전', kind: '공모', deadline: '2026-12-31', deadlineTime: null, rolling: false,
  url: `https://www.wevity.com/?ix=${slug}`, organizer: null, prize: null, eligibilityQuote: null, tags: [],
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false }, clauses: [], aiUse: 'UNSTATED', ...p,
}) as any;

describe('제목 앞 영문 담당자 메모', () => {
  it('「gjw // 파세오 …」는 메모만 걷는다', () => expect(scrubTitle('gjw // 파세오 브랜드 패키지 디자인 공모전').name).toBe('파세오 브랜드 패키지 디자인 공모전'));
  it('「A//B」·대문자 이름·주소는 그대로', () => {
    for (const t of ['2026 A//B 해커톤', 'AI // Human 해커톤', 'http://x.kr 공모']) expect(scrubTitle(t).name).toBe(t);
  });
});

describe('원문 자격 칸 채우기', () => {
  it('이미 공개한 공고도 빈 자격 칸을 채우고 조건·칩을 다시 읽는다, 있던 인용은 안 바꾼다', () => {
    const a = mk('1'), b = mk('2', { eligibilityQuote: '누구나' });
    const [x, y] = applyFill([a, b], new Map([[a.url, '대학생'], [b.url, '대학생']]));
    expect(x.eligibilityQuote).toBe('대학생');
    expect(x.constraints.studentOnly).toBe(true);
    expect(x.tags).toContain('대학생');
    expect(y).toEqual(b);
  });
  it('받을 대상 = 열린 공고 중 자격 칸이 빈 것, 새 공고가 먼저, 채웠거나 최근에 없다고 확인한 주소는 빼고 중복 없음', () => {
    const open = mk('1'), closed = mk('2', { deadline: '2026-12-01' }), has = mk('3', { eligibilityQuote: '누구나' }), done = mk('4'), fresh = mk('5'), foreign = mk('6', { url: 'https://example.com/6' });
    expect(fillTargets([fresh], [open, closed, has, done, foreign], '2026-12-22', new Set([done.url])).map((t) => t.slug)).toEqual(['5', '1']);
  });
});

describe('자료 양 기준은 배포를 세우지 않고 경고로 남긴다(기준 숫자는 그대로)', () => {
  const file = () => join(mkdtempSync(join(tmpdir(), 'floor-')), 'w.jsonl');
  it('공급 회차 밖에서는 그대로 실패', () => expect(() => supplyFloor('자격 인용', 0.49, 0.5, { round: false, file: file() })).toThrow());
  it('공급 회차에서는 이름·값·기준을 적고 통과, 기준을 채우면 안 적는다', () => {
    const f = file();
    supplyFloor('자격 인용', 0.49, 0.5, { round: true, file: f });
    expect(JSON.parse(readFileSync(f, 'utf8'))).toEqual({ name: '자격 인용', value: 0.49, min: 0.5 });
    const c = file();
    expect(() => supplyCap('크기', 300, 250, { round: false, file: c })).toThrow();
    supplyCap('크기', 300, 250, { round: true, file: c });
    expect(JSON.parse(readFileSync(c, 'utf8'))).toEqual({ name: '크기', value: 300, max: 250 });
    const g = file();
    supplyFloor('자격 인용', 0.5, 0.5, { round: true, file: g });
    expect(existsSync(g)).toBe(false);
  });
});
