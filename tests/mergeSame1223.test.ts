import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { borrowLines, noticeKey, mergeSame, withMoved, foldMoved } from '../src/application/mergeSame.ts';
import { moveStored } from '../src/application/movedStore.ts';
import { movedMaps } from '../src/application/movedMaps.ts';
import { alarmDays, alarmNote } from '../src/domain/ics.ts';
import { actionRows } from '../src/application/listingActions.ts';

// SPEC §69 — 이름·주최·마감이 모두 같은 공고는 한 쪽
const mk = (slug: string, extra: Record<string, unknown> = {}) => ({
  slug, name: '제1회 바다 사진전', category: '공모전', kind: '대회', deadline: '2027-01-20', deadlineTime: null, rolling: false,
  url: `https://x.test/${slug}`, organizer: '바다재단', prize: null, eligibilityQuote: null, tags: [],
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', ...extra,
}) as any;
const run = (l: any[], o: any = {}) => mergeSame(l, { moved: {}, weight: () => 0, ...o });

describe('AC-69-1 같은 공고 판정', () => {
  it('띄어쓰기·기호·대소문자만 다르면 같다', () => {
    expect(noticeKey(mk('a', { name: '[제1회] 바다 사진전 ABC' }))).toBe(noticeKey(mk('b', { name: '제1회바다사진전 abc', organizer: '바다 재단' })));
  });
  it('주최나 마감이 비면 합치지 않는다', () => {
    expect(noticeKey(mk('a', { organizer: null }))).toBeNull();
    expect(noticeKey(mk('a', { organizer: ' - ' }))).toBeNull();
    expect(noticeKey(mk('a', { deadline: null }))).toBeNull();
    expect(run([mk('a', { organizer: null }), mk('b', { organizer: null })]).listings).toHaveLength(2);
  });
  it('이름·주최·마감 하나라도 다르면 따로', () => {
    expect(run([mk('a'), mk('b', { deadline: '2027-01-21' }), mk('c', { organizer: '산재단' }), mk('d', { name: '제2회 바다 사진전' })]).listings).toHaveLength(4);
  });
});

describe('AC-69-2 남는 쪽과 빈칸 채우기', () => {
  it('내용이 많은 쪽이 남고, 없던 칸은 사라지는 쪽에서 채운다', () => {
    const r = run([mk('a', { prize: '100만 원', deadlineTime: '18:00', eligibilityQuote: '누구나', tags: ['누구나'] }), mk('b', { deadlineTime: '00:00' })], { weight: (l: any) => (l.slug === 'b' ? 9 : 1) });
    expect(r.listings.map((l) => l.slug)).toEqual(['b']);
    expect(r.listings[0]).toMatchObject({ prize: '100만 원', deadlineTime: '18:00', eligibilityQuote: '누구나', tags: ['누구나'], url: 'https://x.test/b' });
    expect(r.moved).toEqual({ a: { to: 'b', url: 'https://x.test/a' } });
  });
  it('모음 사이트가 채운 23:59와 이미 적힌 자격 문장은 옮기지 않는다', () => {
    const r = run([mk('a'), mk('b', { deadlineTime: '23:59', eligibilityQuote: '누구나' })], { keep: ['a'], says: () => true });
    expect(r.listings[0]).toMatchObject({ deadlineTime: null, eligibilityQuote: null });
  });
  it('AI 금지가 한 곳에만 적혀 있어도 남는 쪽이 금지로 안다', () => {
    const ban = { kind: 'AI_USE', quote: 'AI 사용 금지' };
    expect(run([mk('a'), mk('b', { aiUse: 'FORBIDDEN', clauses: [ban] })]).listings[0]).toMatchObject({ slug: 'a', aiUse: 'FORBIDDEN', clauses: [ban] });
  });
  it('이미 남긴 쪽과 꼭 남길 쪽은 내용이 적어도 남는다', () => {
    const weight = (l: any) => (l.slug === 'a' ? 9 : 0);
    expect(run([mk('a'), mk('b')], { weight, moved: { old: { to: 'b', url: 'u' } } }).listings[0].slug).toBe('b');
    expect(run([mk('a'), mk('b')], { weight, keep: ['b'] }).listings[0].slug).toBe('b');
  });
  it('남은 쪽이 다시 합쳐지면 옛 주소도 마지막 쪽으로 바로 간다', () => {
    expect(run([mk('b'), mk('c')], { keep: ['c'], moved: { a: { to: 'b', url: 'ua' } } }).moved).toEqual({ a: { to: 'c', url: 'ua' }, b: { to: 'c', url: 'https://x.test/b' } });
  });
});

describe('AC-69-7 글에만 있던 상금과 AI 규정도 남는다', () => {
  const kept = ['## 주제', '바다 사진', '누구나'];
  it('남는 글에 없는 이야기만 제목째 옮긴다', () => {
    expect(borrowLines(kept, [['## 시상 내역', '대상 1명: 100만 원', '누구나', '상장 수여', '## AI 활용 규정', '사진형: AI 활용 불가', '영상형: AI 부분 활용 가능', '## 주제', '바다']])).toEqual(['## 시상 내역', '대상 1명: 100만 원', '상장 수여', '## AI 활용 규정', '사진형: AI 활용 불가', '영상형: AI 부분 활용 가능']);
  });
  it('다른 제목 아래의 한 줄은 그 줄만', () => {
    expect(borrowLines(kept, [['## 유의 사항', '표절 금지', 'AI 도구 사용 불가']])).toEqual(['## 유의 사항', 'AI 도구 사용 불가']);
  });
  it('금액 앞의 이름표와 학년 조건도 옮긴다', () => {
    expect(borrowLines(kept, [['## 접수 방법', '온라인', '전형료', '고등부: 90,000원', '## 대상', '이공계 2~3학년']])).toEqual(['## 접수 방법', '전형료', '고등부: 90,000원', '## 대상', '이공계 2~3학년']);
    expect(borrowLines(kept, [['## 대상', '2~3학년']], null, '3학년만')).toEqual([]);
    expect(borrowLines([...kept, '## 혜택', '2학년은 3학년까지 지원'], [['## 선발대상', '2~3학년']])).toEqual(['## 선발대상', '2~3학년']);
    expect(borrowLines(['## 자격', '학년 무관'], [['## 자격', '3, 4학년']])).toEqual([]);
  });
  it('이미 있으면 옮기지 않는다', () => {
    expect(borrowLines([...kept, '총상금 50만원', 'AI 사용 금지'], [['## 상금', '100만 원', '## AI', 'AI 허용']])).toEqual([]);
    expect(borrowLines(kept, [['## 상금', '100만 원']], '100만 원')).toEqual([]);
  });
  it('자격 문장이 이미 글에 있어도 찾기 표시는 옮긴다', () => {
    expect(run([mk('a'), mk('b', { eligibilityQuote: '대학생', tags: ['대학생'] })], { keep: ['a'], says: () => true }).listings[0]).toMatchObject({ eligibilityQuote: null, tags: ['대학생'] });
  });
});

describe('AC-69-3 다시 모아도 되살아나지 않는다', () => {
  const moved = { b: { to: 'a', url: 'https://x.test/b' } };
  it('마감이 달라져 들어와도 옛 주소로는 안 생긴다', () => {
    expect(run([mk('a'), mk('b', { deadline: '2027-01-25' })], { moved }).listings.map((l) => l.slug)).toEqual(['a']);
  });
  it('남긴 쪽이 내려가면 옛 쪽을 막지 않는다', () => {
    const r = run([mk('b')], { moved });
    expect(r.listings).toHaveLength(1);
    expect(r.moved).toEqual({});
  });
  it('매일 회차: 새로 모은 사본은 버리되 이미 나간 두 쪽은 건드리지 않는다', () => {
    const r = run([mk('a'), mk('b'), mk('new')], { published: new Set(['a', 'b']), retire: false });
    expect(r.listings.map((l) => l.slug)).toEqual(['a', 'b']);
    expect(r.moved).toEqual({});
  });
  it('두 번 돌려도 같다', () => {
    const one = run([mk('a'), mk('b')]);
    expect(run(one.listings, { moved: one.moved })).toEqual(one);
  });
});

describe('준비 자료도 옮긴다', () => {
  const moved = { a: { to: 'b', url: 'ua' } };
  it('없는 칸만 채우고 확인된 평가 기준은 인용과 짝으로 옮긴다', () => {
    const v = { agree: true, items: [] };
    expect(foldMoved({ a: { criteriaQuote: '창의성', criteriaVerified: v, purposeQuote: '옛' }, b: { criteriaQuote: '다른 글', purposeQuote: '새' } } as any, moved)).toEqual({ b: { criteriaQuote: '창의성', criteriaVerified: v, purposeQuote: '새' } });
    expect(foldMoved({ a: { judging: 'x', deliverable: null } } as any, moved)).toEqual({ b: { judging: 'x', deliverable: null } });
  });
  it('자료를 다시 만들 때 옛 주소의 원문도 읽는다', () => {
    expect(withMoved([mk('b')], moved).map((l) => [l.slug, l.url])).toEqual([['b', 'https://x.test/b'], ['a', 'ua']]);
  });
});

describe('AC-69-4 옛 주소는 남은 쪽으로', () => {
  const m = movedMaps({ a: { to: 'b', url: 'u' } });
  it('상세·읽는 법·캘린더 파일·앱 자료', () => {
    for (const s of ['/g/a /g/b/;', '/g/a/ /g/b/;', '/g/a/read/ /g/b/;', '/cal/g/a.ics /cal/g/b.ics;']) expect(m.pages).toContain(s);
    expect(m.app).toContain('/app-data/g/a.json /app-data/g/b.json;');
    expect(m.slugs).toContain('a b;');
  });
});

describe('AC-69-5 저장한 공고도 옮긴다', () => {
  const box = (o: Record<string, string>) => ({
    o, getItem: (k: string) => o[k] ?? null, setItem: (k: string, v: string) => { o[k] = v; }, removeItem: (k: string) => { delete o[k]; },
    key: (i: number) => Object.keys(o)[i] ?? null, get length() { return Object.keys(o).length; },
  });
  it('저장 목록·연 기록·상태·체크·초안', () => {
    const s = box({ gk_saved: '["a","x","b"]', gk_usage: '{"month":"2026-12","framesOpened":["a"],"paidMonthFrames":[]}', gk_team_g: 'a', 'gonggo-progress-v1:a': 'ready', gk_check_a: '["1"]', 'gk_review:a': '[]', 'gk_draft:a': '{"slug":"a","idea":"글"}', gk_start: '{"a":1}' });
    expect(moveStored(s, { a: 'b' })).toEqual(['b']);
    expect(s.o).toEqual({ gk_saved: '["b","x"]', gk_usage: '{"month":"2026-12","framesOpened":["b"],"paidMonthFrames":[]}', gk_team_g: 'b', 'gonggo-progress-v1:b': 'ready', gk_check_b: '["1"]', 'gk_review:b': '[]', 'gk_draft:b': '{"slug":"b","idea":"글"}', gk_start: '{"a":1}' });
  });
  it('새 쪽에 이미 쓴 글이 있으면 둘 다 남긴다', () => {
    const s = box({ 'gk_draft:a': '{"slug":"a","idea":"옛"}', 'gk_draft:b': '{"slug":"b","idea":"새"}' });
    moveStored(s, { a: 'b' });
    expect(Object.keys(s.o)).toHaveLength(2);
    expect(s.o['gk_draft:b']).toContain('새');
  });
  it('옮길 것이 없거나 깨진 값이면 그대로', () => {
    const s = box({ gk_saved: '{깨짐', gk_usage: 'null' });
    expect(moveStored(s, { a: 'b' })).toEqual([]);
    expect(s.o.gk_saved).toBe('{깨짐');
  });
});

describe('AC-69-6 캘린더 알림 두 번', () => {
  const T = '2026-12-23';
  const sub = (d: string) => actionRows({ slug: 's', team: false, gate: null, deadline: d, today: T }).find((r) => r.kind === 'ics')!;
  it('8일 이상 남으면 둘, 2~7일이면 하루 전만, 오늘·내일은 없음', () => {
    expect(alarmDays('2026-12-31', T)).toEqual([7, 1]);
    expect(alarmDays('2026-12-30', T)).toEqual([1]); // 7일 전 아침 9시가 오늘이라 받는 때에 이미 지났을 수 있다
    expect(alarmDays('2026-12-25', T)).toEqual([1]);
    for (const d of ['2026-12-24', '2026-12-23', '2026-12-01']) expect(alarmDays(d, T)).toEqual([]);
  });
  it('글이 파일의 알림과 같다', () => {
    expect(alarmNote([7, 1])).toBe('7일 전과 하루 전 아침 9시에 알려 줘요');
    expect(alarmNote([1])).toBe('하루 전 아침 9시에 알려 줘요');
    expect(alarmNote([])).toBe('일정 파일을 열면 담겨요');
    expect(sub('2026-12-31').sub).toBe(alarmNote([7, 1]));
    expect(sub('2026-12-24').sub).toBe(alarmNote([]));
  });
  it('상세의 캘린더 줄도 누른 것을 센다', () => {
    expect(sub('2026-12-31').intent).toBe('/intent/cal/add/s');
    expect(readFileSync('src/components/DetailActs.astro', 'utf8')).toContain('data-intent={r.intent}');
  });
});

describe('실제 자료', () => {
  it('겹친 묶음 0, 옛 주소는 모두 있는 쪽을 가리킨다', () => {
    const moved = JSON.parse(readFileSync('data/moved.json', 'utf8')) as Record<string, { to: string }>;
    const L = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as any[];
    const slugs = new Set(L.map((l) => l.slug)), keys = L.map(noticeKey).filter(Boolean);
    if (process.env.SUPPLY_ROUND !== '1') expect(keys.length - new Set(keys).size).toBe(0);
    for (const [a, m] of Object.entries(moved)) {
      expect(slugs.has(m.to), a).toBe(true);
      expect(slugs.has(a), a).toBe(false);
    }
  });
});
