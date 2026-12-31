import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { borrowLines, factsOf, noticeKey, putBorrowed, mergeSame, withMoved, foldMoved } from '../src/application/mergeSame.ts';
import { moveStored } from '../src/application/movedStore.ts';
import { movedMaps } from '../src/application/movedMaps.ts';
import { readBorrow, shownBodies } from '../src/adapters/bodyStore.ts';
import { alarmDays, alarmNote } from '../src/domain/ics.ts';
import { isClosed } from '../src/domain/freshness.ts';
import { todayKst } from '../src/infrastructure/config.ts';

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

describe('AC-69 추가(12/24 밤 4차) 정부 공고 두 사이트', () => {
  const biz = (n: string, x = {}) => mk('biz', { name: n, organizer: null, url: 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_1', ...x });
  const ks = (n: string, x = {}) => mk('ks', { name: n, organizer: null, url: 'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?pbancSn=1', deadlineTime: '16:00', ...x });
  it('기업마당과 K스타트업은 주최가 둘 다 비어도 긴 이름과 마감이 같으면 합친다', () => {
    const r = run([biz('2027년 모두의 창업 프로젝트 멘토기관 모집 공고'), ks('2027년 「모두의 창업 프로젝트」 멘토기관 모집 공고')], { keep: ['biz'] });
    expect(r.listings).toHaveLength(1);
    expect(r.listings[0]).toMatchObject({ slug: 'biz', deadlineTime: '16:00' });
  });
  it('마감이나 지역이 다르거나, 이름이 짧거나, 같은 사이트끼리면 따로 둔다', () => {
    const n = '2027년 모두의 창업 프로젝트 멘토기관 모집 공고';
    expect(run([biz(n), ks(n, { deadline: '2027-01-21' })]).listings).toHaveLength(2);
    expect(run([biz('[경남] ' + n), ks(n)]).listings).toHaveLength(2);
    expect(run([biz('2027 마을기업 모집'), ks('2027 마을기업 모집')]).listings).toHaveLength(2);
    expect(run([biz(n), { ...biz(n), slug: 'biz2' }]).listings).toHaveLength(2);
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

describe('AC-69-7 사라지는 쪽의 글에만 있던 줄이 남는다', () => {
  const kept = ['## 주제', '바다 사진', '2. 원본 작품 뒷면에 이름을 적어 주세요'];
  it('남는 글에 없는 대목은 이름표까지 통째로 옮긴다(「2. 원본」은 금액이 아니다)', () => {
    const o = ['## 시상 내역', '고등부', '대상: 1명 100만 원', '중등부', '대상: 1명 100만 원', '## AI 활용 규정', '사진형: AI 활용 불가', '## 출품 규격', '30초 이상, MP4 500MB 이내', '## 제출 서류', '신청서와 증명서 사본'];
    expect(borrowLines([...kept, '고등부 중등부 모집'], [[...o, '## 주제', '바다']])).toEqual(o);
  });
  it('전형료는 이름표와 환불까지', () => {
    expect(borrowLines([...kept, '## 접수 방법', '온라인 접수'], [['## 접수 방법', '온라인 접수', '전형료', '고등부: 90,000원', '불합격하면 60,000원 환불']])).toEqual(['## 접수 방법', '전형료', '고등부: 90,000원', '불합격하면 60,000원 환불']);
  });
  it('부문마다 다른 마감은 날짜가 하나라도 새것이면 옮긴다', () => {
    const k = ['## 공모 일정', '부문1 2026년 12월 15일 19시 ~ 2027년 1월 10일 23시 59분'];
    expect(borrowLines(k, [['## 공모 일정', '부문1 2026. 12. 15. 19:00 ~ 2027. 1. 10. 23:59', '부문2 2026년 12월 15일 19시 ~ 2027년 1월 3일 23시 59분']])).toEqual(['## 공모 일정', '부문2 2026년 12월 15일 19시 ~ 2027년 1월 3일 23시 59분']);
  });
  it('날짜와 숫자는 적는 모양이 달라도 같다', () => {
    expect(factsOf('2027. 1. 3. 23:59')).toEqual(factsOf('2027년 1월 3일 23시 59분'));
    expect(factsOf('원고 10,000자')).toEqual(['10000자']);
    expect(factsOf('1/3까지')).toEqual(['d1-3']);
  });
  it('고등부 자격이 있어도 중등부 자격은 옮긴다', () => {
    const k = ['## 참가 자격', '고등학교 재학생, 만 20세 이하'];
    expect(borrowLines(k, [['## 참가 자격', '고등학교 재학생, 만 20세 이하', '중학교 검정고시에 합격한 경우 참가 제한']])).toEqual(['## 참가 자격', '중학교 검정고시에 합격한 경우 참가 제한']);
  });
  it('학년 조건은 혜택 글에 학년 이야기가 있어도 옮긴다', () => {
    expect(borrowLines(['공학 전공 2027년도', '## 혜택', '2학년은 3학년까지 지원'], [['## 선발대상', '2027년도 공학 전공 2~3학년']])).toEqual(['## 선발대상', '2027년도 공학 전공 2~3학년']);
  });
  it('떼어 오면 뜻이 뒤집히는 목록 줄, 이미 있는 줄, 인사는 옮기지 않는다', () => {
    const k = ['## 활동 내용', '세로 영상 촬영', '## 상금', '총상금 50만원', '## 자격', '대한민국 국민 누구나'];
    expect(borrowLines(k, [['## 활동 내용', '이런 영상은 채택되지 않아요', '다른 사람 얼굴이 크게 나오는 영상', '## 상금', '총상금: 50만 원', '## 자격', '대한민국 국민이면 누구나', '많은 관심과 참여 바랍니다!']]).filter((l) => /얼굴|총상금|국민|관심/.test(l))).toEqual([]);
  });
  it('같은 제목이 있으면 그 대목 끝에 넣는다', () => {
    expect(putBorrowed(['## 시상 내역', '상장', '## 문의', '전화'], ['## 시상내역', '대상 100만 원', '## 규격', 'A4'])).toEqual(['## 시상 내역', '상장', '대상 100만 원', '## 문의', '전화', '## 규격', 'A4']);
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
    const no = { agree: false, items: [] }; // 확인 안 됨 표시가 빠지면 확인 안 된 평가항목이 공식이 된다(12/24 에몬스)
    expect(foldMoved({ a: { criteriaQuote: null, criteriaVerified: no }, b: { criteriaQuote: null } } as any, moved)).toEqual({ b: { criteriaQuote: null, criteriaVerified: no } });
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
  });
});

describe('실제 자료', () => {
  it('12/23 검수에서 사라졌던 줄이 남은 쪽에 실린다', () => {
    const L = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as any[];
    const lines = new Map(readBorrow().map((b) => [b.url, b.lines.join('\n')]));
    const shown = shownBodies();
    for (const [slug, want] of [['g-1834fe0e', 'AI 활용 불가'], ['3-5-27681a22', '1,100만 원'], ['2-e6e4571d', '400만 원'], ['1-ai-cm-sns-d22c842a', '총상금 100만 원'], ['20-957842ee', '200만 원 상당'], ['koai-2027-0526024d', '중학교 검정고시'], ['koai-2027-0526024d', '전형료'], ['ai-co-scientist-challenge-korea-2027-ai-ddc0d5b5', '신진연구자'], ['2027-2-ddf6ffe8', '2~3학년'], ['1-ai-a4edc117', '만 18세 이상'], ['1-ai-a4edc117', '2026년 01월 이후'], ['1-9d9ea7f9', '1월 3일 23시 59분'], ['g-1834fe0e', '500MB'], ['5-k-women-in-paris-b778ac86', '이름을 기입하면 안되며'], ['2026-90def615', '임시저장'], ['2027-12-31-189a790d', '복지카드'], ['4-06538a63', '10,000자 이상'], ['8-14860782', '300매'], ['2027-1-b911bd30', '규칙서']]) {
      const l = L.find((x) => x.slug === slug);
      const said = l && (lines.get(l.url) ?? shown.get(l.url)?.lines.join('\n'));
      if (l && (said !== undefined || !isClosed(l, process.env.TODAY ?? todayKst()))) expect(said, slug).toContain(want); // 마감되면 회차가 글을 치운다. 열려 있는데 없으면 멈춘다. // 원문대로 다시 쓴 쪽은 화면에 나가는 글에서 본다(12/28 빛의소리)
      // 공고가 내려가면 볼 것이 없다
    }
    expect([...lines.values()].join('\n')).not.toContain('3, 4학년 재학생');
  });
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

// 12/24 검수 — 영어 이름 쪽이 따로 남아 옛 주소 넷이 4년제 조건 없는 쪽으로 갔다
it('롯데 디자인 챌린지는 한 쪽이고 옛 주소가 모두 그쪽으로 간다', () => {
  const moved = JSON.parse(readFileSync('data/moved.json', 'utf8')) as Record<string, { to: string }>;
  const { listings } = JSON.parse(readFileSync('data/listings.json', 'utf8')) as { listings: { slug: string; name: string; eligibilityQuote: string }[] };
  const one = listings.filter((l) => /lotte design challenge|롯데 디자인 챌린지/i.test(l.name));
  expect(one.map((l) => l.slug)).toEqual(['2027-7ab3dad6']);
  expect(one[0]!.eligibilityQuote).toMatch(/4년제.*2년제/s);
  for (const [old, m] of Object.entries(moved)) if (old.startsWith('lotte-design-challenge-2027')) expect(m.to, old).toBe('2027-7ab3dad6');
});
