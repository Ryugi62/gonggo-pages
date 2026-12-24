import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { mergeListings } from '../src/application/mergeListings.ts';
import { isOpen, quoteDeadlineTime, reconcileDeadlineTime } from '../src/domain/freshness.ts';
import { buildSiteIndex } from '../src/application/buildSiteIndex.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { PUBLIC_KEYS } from '../src/application/exportPublicListings.ts';

// SPEC §31 — 데이터 신선도: 라이브 URL은 하나도 없애지 않고(9617fee), 지금 열린 공고를 더한다
const mk = (slug: string, deadline: string | null, extra: Record<string, unknown> = {}) => ({
  slug, name: slug, category: '공모전', kind: '대회', deadline, deadlineTime: null, rolling: deadline === null,
  url: `https://x.test/${slug}`, organizer: null, prize: null, eligibilityQuote: null, tags: [],
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', ...extra,
}) as any;

describe('AC-111 병합 — 소멸 0·새 공고 추가·갱신 덮어쓰기', () => {
  const prev = [mk('old-closed', '2026-11-02'), mk('both', '2026-12-01', { prize: '옛 상금' }), mk('moved-old', '2026-12-05', { url: 'https://x.test/same' })];
  const fresh = [mk('both', '2026-12-01', { prize: '새 상금' }), mk('new-open', '2026-12-20'), mk('moved-new', '2026-12-05', { url: 'https://x.test/same#top', prize: '갱신' })];
  const out = mergeListings(prev, fresh);
  it('옛 slug 집합 ⊇ 보존(소멸 0)', () => {
    const s = new Set(out.map((l) => l.slug));
    for (const p of prev) expect(s.has(p.slug), p.slug).toBe(true);
  });
  it('새 공고는 더해지고 같은 slug는 새 값으로 덮어쓴다', () => {
    expect(out.find((l) => l.slug === 'new-open')).toBeTruthy();
    expect(out.find((l) => l.slug === 'both')!.prize).toBe('새 상금');
  });
  it('같은 원문 주소인데 slug만 다르면 옛 slug를 쓰고 새 slug는 만들지 않는다(중복 페이지 0)', () => {
    expect(out.find((l) => l.slug === 'moved-new')).toBeUndefined();
    expect(out.find((l) => l.slug === 'moved-old')!.prize).toBe('갱신');
  });
  it('slug 중복 0, 공개 허용 키만', () => {
    expect(new Set(out.map((l) => l.slug)).size).toBe(out.length);
    for (const l of out) for (const k of Object.keys(l)) expect(PUBLIC_KEYS as readonly string[]).toContain(k);
  });
  it('다시 병합해도 같다(멱등)', () => { expect(mergeListings(out, fresh)).toEqual(out); });
  it('마감 임박순으로 정렬', () => {
    const d = out.map((l) => l.deadline ?? '9999');
    expect(d).toEqual([...d].sort());
  });
});

describe('isOpen — 열림 = 상시 또는 마감일 ≥ 오늘', () => {
  it('경계', () => {
    expect(isOpen(mk('a', '2026-11-22'), '2026-11-22')).toBe(true);
    expect(isOpen(mk('a', '2026-11-21'), '2026-11-22')).toBe(false);
    expect(isOpen(mk('a', null), '2026-11-22')).toBe(true);
  });
});

describe('AC-112 마감 시각은 원문 인용과 어긋나지 않는다', () => {
  it('날짜 뒤 「18시까지」를 읽는다', () => {
    expect(quoteDeadlineTime('모집기간 : 2026.10.19.(월)~2026.11.2.(월) 18시까지', '2026-11-02')).toBe('18:00');
    expect(quoteDeadlineTime('접수 11월 2일 오후 6시까지', '2026-11-02')).toBe('18:00');
    expect(quoteDeadlineTime('2026.11.2 17:30 마감', '2026-11-02')).toBe('17:30');
  });
  it('다른 날짜 시각이나 시각 없음은 null', () => {
    expect(quoteDeadlineTime('2026.10.19 10시부터 접수', '2026-11-02')).toBeNull();
    expect(quoteDeadlineTime('누구나 지원 가능', '2026-11-02')).toBeNull();
    expect(quoteDeadlineTime(null, '2026-11-02')).toBeNull();
  });
  it('reconcile: 원문 시각이 있으면 그 시각, 없으면 그대로', () => {
    expect(reconcileDeadlineTime(mk('a', '2026-11-02', { deadlineTime: '23:59', eligibilityQuote: '~2026.11.2.(월) 18시까지' })).deadlineTime).toBe('18:00');
    expect(reconcileDeadlineTime(mk('a', '2026-11-02', { deadlineTime: '23:59' })).deadlineTime).toBe('23:59');
  });
});

describe('AC-113 비슷한 공고는 열린 색인에서 n개', () => {
  const open = [mk('o1', '2026-12-01'), mk('o2', '2026-12-02'), mk('o3', '2026-12-03'), mk('o4', '2026-12-04')];
  const idx = buildSiteIndex(open);
  it('마감된 공고에도 열린 것만 n개', () => {
    const closed = mk('c', '2026-11-02');
    const r = idx.related(closed, 3);
    expect(r.length).toBe(3);
    expect(r.every((x) => x.deadline! >= '2026-12-01')).toBe(true);
  });
});

describe('AC-113 마감 공고의 비슷한 공고는 기준일(오늘+14일) 가까운 열린 공고', () => {
  it('§37 AC-167: 마감 가까운 순(anchor는 더 이상 쓰지 않는다)', () => {
    const open = [mk('o1', '2026-11-22'), mk('o2', '2026-11-23'), mk('o3', '2026-12-05'), mk('o4', '2026-12-06'), mk('o5', '2027-03-01')];
    const r = buildSiteIndex(open).related(mk('c', '2026-11-02'), 2, '2026-12-06');
    expect(r.map((x) => x.slug)).toEqual(['o1', 'o2']);
  });
});

describe('실데이터 — 라이브 스냅숏(9617fee) ⊆ 현재 data/listings.json', () => {
  const live = JSON.parse(execFileSync('git', ['show', '9617fee:data/listings.json'], { maxBuffer: 1 << 28 }).toString()).listings as { slug: string }[];
  const cur = JSON.parse(readFileSync('data/listings.json', 'utf8')) as { generatedAt: string; listings: any[] };
  it('소멸 0', () => {
    const s = new Set(cur.listings.map((l) => l.slug));
    // 예외: 「요청에의한 비공개」 앞머리 공고는 원 사이트 요청으로 공개에서 뺐다(titleScrub, 11/22 핫픽스)
    // SPEC §56: 게시 종료 목록(data/takedown.json)에 올린 공고도 예외
    const PRIVACY_REMOVED = ['g-7857fd5e', ...(JSON.parse(readFileSync('data/takedown.json', 'utf8')) as { slug?: string }[]).flatMap((t) => (t.slug ? [t.slug] : [])), ...Object.keys(JSON.parse(readFileSync('data/moved.json', 'utf8')))]; // §69 합친 쪽은 옛 주소가 남은 쪽으로 간다
    expect(live.filter((l) => !s.has(l.slug) && !PRIVACY_REMOVED.includes(l.slug)).map((l) => l.slug)).toEqual([]);
  });
  it('지난 회차에 있던 공고가 이번 회차에 뭉텅이로 빠지지 않는다 — 쪽은 그대로, 아직 마감 전이면 마감도 그대로거나 까닭이 적혀 있다', () => {
    expect(cur.generatedAt > '2026-11-19').toBe(true);
    // 열린 공고 수는 철마다 달라 숫자를 못 박지 않고, 저장된 지난 자료와 한 건씩 견준다
    const before = JSON.parse(execFileSync('git', ['show', 'HEAD:data/listings.json'], { maxBuffer: 1 << 28 }).toString()).listings as any[];
    const now = new Map(cur.listings.map((l) => [l.slug, l])), moved = JSON.parse(readFileSync('data/moved.json', 'utf8'));
    const down = new Set((JSON.parse(readFileSync('data/takedown.json', 'utf8')) as { slug?: string }[]).map((t) => t.slug)), fixes = readDeadlineFixes('data/deadline-fix.jsonl');
    const gone = before.filter((l) => !now.has(l.slug) && !moved[l.slug] && !down.has(l.slug)).map((l) => l.slug);
    const shut = before.filter((l) => { const n = now.get(l.slug); return n && isOpen(l, cur.generatedAt) && !isOpen(n, cur.generatedAt) && !fixes.has(n.url); }).map((l) => l.slug);
    expect({ gone, shut }).toEqual({ gone: [], shut: [] });
    expect(cur.listings.some((l) => isOpen(l, cur.generatedAt))).toBe(true);
  });
  it('원문 인용에 날짜+시각이 있으면 마감 시각이 같다', () => {
    const bad = cur.listings.filter((l) => l.deadline && quoteDeadlineTime(l.eligibilityQuote, l.deadline) && quoteDeadlineTime(l.eligibilityQuote, l.deadline) !== l.deadlineTime);
    expect(bad.map((l) => l.slug)).toEqual([]);
  });
});

// SPEC §60 AC-60-2 — 매일 수집 행은 목록 표만 담은 얇은 행이다. 이미 아는 공고(같은 slug·주소)를 덮어쓰면 손으로 다듬은 자격 인용·조항·분류가 사라지므로 옛 값을 지킨다.
describe('AC-60-2 keepPrev — 옛 공고는 그대로, 새 공고만 더한다', () => {
  const prev = [mk('both', '2026-12-01', { prize: '옛 상금', category: '해커톤', eligibilityQuote: '대학생' }), mk('moved-old', '2026-12-05', { url: 'https://x.test/same', prize: '옛' })];
  const fresh = [mk('both', '2026-12-09', { prize: null, category: '공모전', eligibilityQuote: null }), mk('new-open', '2026-12-20'), mk('moved-new', '2026-12-05', { url: 'https://x.test/same#top', prize: '얇은 값' })];
  const out = mergeListings(prev, fresh, [], { keepPrev: true });
  it('같은 slug·같은 주소는 옛 값 그대로', () => {
    const b = out.find((l) => l.slug === 'both')!;
    expect([b.prize, b.category, b.eligibilityQuote, b.deadline]).toEqual(['옛 상금', '해커톤', '대학생', '2026-12-01']);
    expect(out.find((l) => l.slug === 'moved-old')!.prize).toBe('옛');
    expect(out.find((l) => l.slug === 'moved-new')).toBeUndefined();
  });
  it('새 공고는 더해지고 옛 slug는 하나도 안 사라진다', () => {
    expect(out.find((l) => l.slug === 'new-open')).toBeTruthy();
    expect(out.map((l) => l.slug).sort()).toEqual(['both', 'moved-old', 'new-open']);
  });
});
