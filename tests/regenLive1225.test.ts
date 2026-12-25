import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { buildPrepSources, dropMemo, keepPrep } from '../src/application/prepSources.ts';
import { confirmElig } from '../src/domain/eligConfirm.ts';
import { parseConstraints } from '../src/domain/eligibility.ts';
import type { PublicListing } from '../src/domain/listing.ts';

// SPEC §80 AC-80-5~7 — 새로 뽑은 것끼리가 아니라 지금 실린 자료와 견준다(12/25 검수: 미미홈 나이, 우리 메모, 누구나 목록 11쪽)
const root = resolve('.');
const none = { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false };
const listings = (d: string) => (JSON.parse(readFileSync(join(d, 'data/listings.json'), 'utf8')) as { generatedAt: string; listings: PublicListing[] });
const now = listings(root), today = now.generatedAt.slice(0, 10);
const open = now.listings.filter((l) => l.rolling || l.deadline! >= today);

describe('나이 칸은 나이 제한만 읽는다(AC-80-5)', () => {
  it.each(['미미를 사랑하는 누구나 연령 제한 없음 만 14세 미만은 법정대리인 동의 필요', '누구나 참여 가능(14세 미만 아동은 보호자 동반)', '만 14세 미만 참가자는 법정대리인이 대신 신청', '만 14세 이하는 부모님 동의서 제출'])('%s', (q) => {
    expect(parseConstraints(q, '')).toMatchObject({ minAge: null, maxAge: null });
  });
  it('못 내는 나이는 아래 끝이다', () => {
    expect(parseConstraints('국민 누구나. 만 14세 미만은 참여 불가', '')).toMatchObject({ minAge: 14, maxAge: null });
  });
  it('진짜 제한은 그대로 읽는다', () => {
    expect(parseConstraints('18세 미만 아동 누구나 (전국 공모)', '').maxAge).toBe(17);
    expect(parseConstraints('만 18세 이하 청소년, 14세 미만은 보호자 동의', '')).toMatchObject({ minAge: null, maxAge: 18 });
    expect(parseConstraints('만 19세 이상 ~ 39세 이하 청년 (지역 제한 없음)', '')).toMatchObject({ minAge: 19, maxAge: 39 });
  });
});

describe('우리 메모는 심사 기준과 제출물 칸에 안 들어간다(AC-80-6)', () => {
  it.each([
    ['원문에 심사 기준 표 미게시(유의사항: 기준 미달 시 수상작 없을 수 있음) — 사이트 FAQ·유의사항 미독', null],
    ['본문에 심사 기준 상세 언급 없음 — 측정 기준: 학습 성과 향상 %p·비용/아동', '측정 기준: 학습 성과 향상 %p·비용/아동'],
    ['혁신성·기술 구현·확장성 (배점 언급 없음(원문 전체 확인))', '혁신성·기술 구현·확장성'],
    ['신청서 검토 후 교부 결정, 배점 언급 없음', '신청서 검토 후 교부 결정'],
    ['방문 접수. 공모안내서가 첨부되어 있으나 내용은 읽지 않음.', '방문 접수.'],
    ['선발 기준·방식 언급 없음(원문 전체 확인). 심사기간만 기재.', null],
    ['완성도 40점, 스토리 30점(씽굿 코치 글 기준)', '완성도 40점, 스토리 30점(씽굿 코치 글 기준)'],
    ['표지에 제목, 본문에 응모자 이름 미기재, 11포인트', '표지에 제목, 본문에 응모자 이름 미기재, 11포인트'],
    ['창의성 30, 완성도 30(사전신청 미확인 시 제외)', '창의성 30, 완성도 30(사전신청 미확인 시 제외)'],
  ])('%s', (a, b) => expect(dropMemo(a)).toBe(b));
  it('장부에서 채울 때도, 이미 실린 칸에서도 뗀다', () => {
    const l = { slug: 's', url: 'u' } as PublicListing;
    expect(buildPrepSources([{ url: 'u', brief: { judging: '원문에 심사 기준 표 미게시 — FAQ 미독', deliverable: '기획서' } }] as never, [l])).toEqual({ s: { judging: null, deliverable: '기획서' } });
    expect(keepPrep({ s: { judging: '창의성 50, 배점 언급 없음', deliverable: null } }, {}).s!.judging).toBe('창의성 50');
  });
  it('실린 열린 공고에 메모가 없다', () => {
    const p = JSON.parse(readFileSync('data/prep.json', 'utf8')) as Record<string, { judging: string | null; deliverable: string | null }>;
    expect(open.flatMap((l) => [p[l.slug]?.judging, p[l.slug]?.deliverable].filter((v): v is string => !!v && dropMemo(v) !== v))).toEqual([]);
  });
});

describe('누구나 목록에는 자격이 정해진 공고가 없다(AC-80-7)', () => {
  const tags = (q: string, name = '공고') => confirmElig({ name, tags: ['누구나'], eligibilityQuote: q, constraints: { ...none, open: true } }, [], null).tags;
  it.each(['학력 제한없음 · 취업 제한없음', '연령 제한없음', '데이터에 관심 있는 대학(원)생 및 취업 준비생 졸업생 참여 가능 현직자 등 일반인 참여 불가', '중앙대학교 K-MOOC 강좌를 이수한 누구나', '서울시 대학생들 전공에 관계없이 열정이 있는 분이라면 누구나 참여할 수 있습니다.', '다이어트에 관심있는 2030 누구나!', '2009년생 및 이후 출생한 남녀 누구나', '투자유치에 관심있는 스타트업 누구나 (업력/분야제한 無)', '충청남도에 거주하며 로컬창업에 관심 있는 청년·중장년 누구나', '음악을 사랑하는 누구나 단 순수 아마추어 한정', '속뜻사전 꽃잎달기 활용 학습자 누구나'])('뺀다: %s', (q) => expect(tags(q)).not.toContain('누구나'));
  it.each(['나이 / 성별 제한 없음', '대한민국 거주자 누구나 (농가, 대학생, 청년, 일반인 등)', '국내 성인 누구나', '대상 제한 없음', '일반인, 대학생', '연령 제한 없이 누구나 참여할 수 있습니다', '관심 있는 누구나 단 1인 1작품 한정'])('둔다: %s', (q) => expect(tags(q)).toContain('누구나'));
  it('실린 열린 공고 가운데 학력과 취업만 안 가리는 칸이 누구나인 것 0', () => {
    expect(open.filter((l) => l.tags.includes('누구나') && !confirmElig({ ...l, tags: ['누구나'] }, [], null).tags.includes('누구나')).map((l) => l.slug)).toEqual([]);
  });
});

describe('실제 명령으로 새로 뽑아 지금 실린 자료와 견준다(AC-80-5)', () => {
  it('같은 공고의 다른 사본이 들어와도 실린 자격과 대상은 한 칸도 안 바뀐다', { timeout: 120_000 }, () => {
    const dir = mkdtempSync(join(tmpdir(), 'gk-live-'));
    try {
      cpSync(join(root, 'data'), join(dir, 'data'), { recursive: true }); mkdirSync(join(dir, '.cache'));
      const { KEEP_PREV: _k, MERGE: _m, ...env } = process.env;
      const copy = open.filter((l) => l.organizer && l.deadline).map((l, i) => ({ state: '후보', kind: l.kind, name: l.name, url: `https://copy.test/${i}`, due_date: l.deadline, due: l.deadline, note: `자격:「누구나 (연령 제한 없음) ※ 만 14세 미만은 법정대리인 동의 필요」 · 주최:${l.organizer}` }));
      writeFileSync(join(dir, 'opps.jsonl'), copy.map((r) => JSON.stringify(r)).join('\n') + '\n');
      for (const s of ['export.ts', 'body-elig.ts']) execFileSync(process.execPath, [join(root, 'scripts', s)], { cwd: dir, env: { ...env, TODAY: today, OPPS_PATH: 'opps.jsonl' }, stdio: 'pipe' });
      const by = new Map(listings(dir).listings.map((l) => [l.slug, l]));
      expect(copy.length).toBeGreaterThan(500);
      const lost = now.listings.filter((l) => { const n = by.get(l.slug); return !n || (l.eligibilityQuote && (n.constraints.minAge !== l.constraints.minAge || n.constraints.maxAge !== l.constraints.maxAge || JSON.stringify(n.tags) !== JSON.stringify(l.tags) || n.eligibilityQuote !== l.eligibilityQuote)); }).map((l) => l.slug);
      expect(lost).toEqual([]);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
