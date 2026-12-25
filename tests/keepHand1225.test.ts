import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { mergeListings } from '../src/application/mergeListings.ts';
import { keepPrep, type PrepSource } from '../src/application/prepSources.ts';
import { confirmElig } from '../src/domain/eligConfirm.ts';
import { noAnswerQuote } from '../src/domain/extract.ts';
import type { PublicListing } from '../src/domain/listing.ts';
import { markPending } from '../scripts/criteria-verify-lib.ts';

// SPEC §80 — 자료를 새로 뽑아도 사람이 고친 값은 그대로다. 12/25 새벽: 맥에서 뽑으면 1,215쪽이 장부의 날것으로 덮였다(자격 116개, 평가항목 18개, 대만 영상).
const root = resolve('.');
type Row = Pick<PublicListing, 'slug' | 'name' | 'url' | 'kind' | 'deadline' | 'rolling'>;
const read = (dir: string) => JSON.parse(readFileSync(join(dir, 'data/listings.json'), 'utf8')) as { generatedAt: string; listings: PublicListing[] };
const now = read(root), today = now.generatedAt.slice(0, 10);
const TAIWAN = '23-5-n-east-of-taiwan-23-5-n-international-touri-c795827c';

/** 실린 자료 사본에서 진짜 명령을 돌린다. rows = 장부. 두 길: 맥(표시 없음)과 아침 회차(KEEP_PREV=1) */
function round(rows: object[], morning: boolean): { dir: string; by: Map<string, PublicListing>; prep: string; took: number } {
  const dir = mkdtempSync(join(tmpdir(), 'gk-keep-'));
  cpSync(join(root, 'data'), join(dir, 'data'), { recursive: true });
  mkdirSync(join(dir, '.cache'));
  writeFileSync(join(dir, 'opps.jsonl'), rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
  const { KEEP_PREV: _k, MERGE: _m, ...env } = process.env;
  const run = (s: string) => execFileSync(process.execPath, [join(root, 'scripts', s)], { cwd: dir, env: { ...env, TODAY: today, OPPS_PATH: 'opps.jsonl', ...(morning ? { KEEP_PREV: '1' } : {}) }, stdio: 'pipe', encoding: 'utf8' });
  const took = Number(/→ 공개 (\d+)/.exec(run('export.ts'))![1]); run('body-elig.ts');
  if (!morning) run('export-prep.ts');
  return { dir, by: new Map(read(dir).listings.map((l) => [l.slug, l])), prep: readFileSync(join(dir, 'data/prep.json'), 'utf8'), took };
}
/** 이미 실린 열린 공고를 모두 엉뚱한 값으로 다시 적은 장부 */
const thin = (l: Row) => ({ state: '후보', kind: l.kind, name: l.name, url: l.url, due_date: l.rolling ? null : l.deadline, due: l.rolling ? '상시' : l.deadline, note: '자격: 대상 제한 없음', why: '총 상금 1원', brief: { judging: '장부의 날것 100', deliverable: '장부의 날것' } });

describe.each([['맥에서 뽑는 길', false], ['아침 회차 길', true]] as const)('%s — 이미 실린 공고는 그대로(AC-80-1)', (_n, morning) => {
  let base: ReturnType<typeof round>, again: ReturnType<typeof round>;
  beforeAll(() => {
    base = round([], morning);
    again = round(now.listings.filter((l) => l.rolling || l.deadline! >= today).map(thin), morning);
  }, 120_000);
  afterAll(() => { for (const r of [base, again]) if (r) rmSync(r.dir, { recursive: true, force: true }); });
  it('장부가 다른 값을 줘도 한 칸도 안 바뀐다', () => {
    const changed = [...base.by].filter(([s, l]) => JSON.stringify(again.by.get(s)) !== JSON.stringify(l)).map(([s]) => s);
    expect(again.took).toBeGreaterThan(1000); // 장부가 정말 읽혔다
    expect(changed).toEqual([]);
  });
  it.runIf(now.listings.some((l) => l.slug === TAIWAN))('대만 관광 영상의 원문은 한국어 글이다', () => {
    expect(again.by.get(TAIWAN)).toMatchObject({ url: 'https://linkareer.com/activity/366099' });
    expect(again.by.get(TAIWAN)!.eligibilityQuote).toContain('만 20세 이상');
  });
  it('준비 자료의 채워진 칸도 그대로다', () => {
    const a = JSON.parse(base.prep) as Record<string, PrepSource>, b = JSON.parse(again.prep) as Record<string, PrepSource>;
    const lost = Object.keys(a).filter((s) => (['judging', 'deliverable'] as const).some((k) => a[s]![k] && a[s]![k] !== b[s]?.[k]));
    expect(lost).toEqual([]);
  });
});

describe('확인한 마감은 다른 사본의 날짜로 덮지 않는다(AC-80-2)', () => {
  const mk = (slug: string, deadline: string, deadlineTime: string | null = null) => ({ slug, name: '엔알오 여름 음악제 단원 영상 오디션', category: '공모전', kind: '공모전', deadline, deadlineTime, rolling: false, url: `https://x.test/${slug}`, organizer: null, prize: null, eligibilityQuote: null, tags: [], constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false }, clauses: [], aiUse: 'UNSTATED' }) as unknown as PublicListing;
  const due = (ls: PublicListing[]) => Object.fromEntries(ls.map((l) => [l.slug, `${l.deadline} ${l.deadlineTime}`]));
  it('확인한 쪽은 두고 새 사본을 그날로 맞춘다', () => {
    const out = mergeListings([mk('ok', '2027-01-26', '15:59')], [mk('copy', '2027-01-25')], [], { keepPrev: true, verified: new Map([['https://x.test/ok', '2027-01-26']]) });
    expect(due(out)).toEqual({ ok: '2027-01-26 15:59', copy: '2027-01-26 15:59' });
  });
  it('확인한 쪽이 없으면 전처럼 이른 날', () => {
    expect(due(mergeListings([mk('ok', '2027-01-26', '15:59')], [mk('copy', '2027-01-25')], [], { keepPrev: true })).ok).toBe('2027-01-25 null');
  });
});

describe('준비 자료와 평가항목 확인(AC-80-3)', () => {
  it('채워진 칸은 두고 빈 칸만 장부에서 채운다. 이름을 적은 공고만 새로 읽는다', () => {
    const old = { a: { judging: '원문 기준', deliverable: null }, b: { judging: '추후 확정', deliverable: '소프트웨어' } };
    const made = { a: { judging: '날것', deliverable: '신청서' }, b: { judging: '혁신 25', deliverable: '주소' }, c: { judging: '새 공고', deliverable: null } };
    expect(keepPrep(old, made)).toEqual({ a: { judging: '원문 기준', deliverable: '신청서' }, b: old.b, c: made.c });
    expect(keepPrep(old, made, new Set(['b'])).b).toEqual(made.b);
  });
  it('확인을 기다리는 공고만 공식 아님으로 더하고, 이미 확인한 것은 안 건드린다', () => {
    const yes = { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: 'u', criteriaVerified: { agree: true, items: [{ name: '창의성', weight: null }] } };
    const out = markPending({ yes }, ['yes', 'wait'], { wait: 'https://x.test/w' });
    expect(out.yes).toEqual(yes);
    expect(out.wait).toMatchObject({ source: 'https://x.test/w', criteriaVerified: { agree: false, items: [] } });
  });
  it('뽑는 명령이 자격 확인과 평가항목 확인까지 한 번에 한다', () => {
    const cmd = JSON.parse(readFileSync('package.json', 'utf8')).scripts.export as string;
    const at = ['export.ts', 'body-elig.ts', 'export-prep.ts', 'verify-criteria.ts --pending', 'export-draft-input.ts'].map((s) => cmd.indexOf(s));
    expect(at.every((x, i) => x >= 0 && (!i || x > at[i - 1]!))).toBe(true);
  });
});

describe('자격 칸에 자격이 아닌 글을 넣지 않는다(AC-80-4)', () => {
  const none = { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: false };
  const l = (eligibilityQuote: string, tags: string[]) => ({ name: '서포터즈 15기 모집', tags, eligibilityQuote, constraints: none }) as Parameters<typeof confirmElig>[0];
  it('원문의 자격 칸이 활동 고르기뿐이면 분류칸을 그대로 둔다', () => {
    const said = ['3개의 분야 중 택1 하여 지원! (*동시 활동 불가)', '포스팅 (네이버 블로그)', '카드뉴스 (인스타그램)'];
    const once = confirmElig(l('대학생, 대학원생, 일반인', ['대학생', '누구나']), said, null);
    expect(once.eligibilityQuote).toBe('대학생, 대학원생, 일반인');
    expect(once.constraints.unsure).toBe(true);
  });
  it('원문이 사람을 말하면 전처럼 원문을 쓴다', () => {
    expect(confirmElig(l('대학생', ['대학생']), ['강남구에 사는 대학생', '3인 1팀'], null).eligibilityQuote).toContain('강남구에 사는 대학생');
  });
  it('전공만 안 가리는 학부생 공고는 누구나로 거르지 않는다. 나이와 성별을 안 가리면 거른다', () => {
    expect(confirmElig(l('대학생', ['대학생']), ['학부생 및 석사과정생', '3인 1팀으로 참가', '전공 제한 없음'], null).tags).toEqual(['대학생']);
    expect(confirmElig(l('제한 없음', ['누구나']), ['나이 / 성별 제한 없음'], null).tags).toEqual(['누구나']);
  });
  it('대답이 아닌 글', () => {
    for (const q of ['원문에 없음', '원문에 없음(확인 범위: CampusPick 본문)', '❍ 신청대상', '[붙임]해외규격인증대상.pdf 바로보기']) expect(noAnswerQuote(q)).toBe(true);
    for (const q of ['없음', '신청대상 : 창업 3년 이내 기업', '제한 없음']) expect(noAnswerQuote(q)).toBe(false);
  });
});
