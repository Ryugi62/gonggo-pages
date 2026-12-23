import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildPrepFrame, NOT_IN_SOURCE, JUDGES_NOT_PUBLIC, type Listing } from '@gonggokok/core';
import { frameBoard, attachKit, kitFor, NO_GHOSTWRITING_BAR, shownText, mergedChecks, scorecardNotice, kitOfDetail } from '../src/application/frameBoard.ts';

// SPEC §52 빈칸 1 — 채점표가 준비 틀의 주인공(평가항목 인용 → 주최가 왜 여나 → 심사위원 → 채점표로 점검)
const L = (o: Partial<Listing> = {}): Listing => ({
  slug: 'a', name: 'AI 아이디어 공모전', category: '공모전', deadline: '2026-12-31', deadlineTime: null, rolling: false, url: 'https://ex.org/a',
  organizer: '창원시', prize: null, eligibilityQuote: null,
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', judging: null, deliverable: null, ...o,
});
const KIT = { criteriaQuote: '창의성 30점, 실현 가능성 40점, 완성도 30점', purposeQuote: '시민 아이디어를 정책에 반영하기 위해 연다', judgesQuote: '김OO 교수 외 5인', source: 'https://ex.org/a#src' };

describe('frameBoard — 화면 줄', () => {
  it('원문 평가 문장이 항목으로 안 읽혀도 인용은 「원문 인용」으로 보인다(빈칸 1 — 원문 있으면 인용)', () => {
    const f = buildPrepFrame(L({ kit: { ...KIT, criteriaQuote: 'Innovation & Originality Does the project introduce a novel idea?' } }), '2026-12-02');
    const b = frameBoard(f, null);
    expect(b.criteria).toMatchObject({ badge: '원문 인용', quote: 'Innovation & Originality Does the project introduce a novel idea?', official: false });
    expect(b.criteria.sub).toMatch(/원문 평가 문장/);
  });
  it('원문 인용이 있으면 「원문 인용」 배지 + 인용문 + 출처 링크', () => {
    const f = buildPrepFrame(L({ kit: KIT }), '2026-12-02');
    const b = frameBoard(f, '창원시');
    expect(b.criteria).toMatchObject({ badge: '원문 인용', quote: KIT.criteriaQuote, sourceUrl: KIT.source, official: true });
    expect(b.purpose).toMatchObject({ badge: '원문 인용', text: KIT.purposeQuote, sourceUrl: KIT.source });
    expect(b.judges).toMatchObject({ badge: '원문 인용', text: KIT.judgesQuote });
  });
  it('인용이 없으면 평가항목은 「보통 보는 기준 · 공식 아님」, 목적은 「원문에 없음」+주최 이름, 심사위원은 「공개 안 됨」', () => {
    const b = frameBoard(buildPrepFrame(L(), '2026-12-02'), '창원시');
    expect(b.criteria).toMatchObject({ badge: '보통 보는 기준 · 공식 아님', quote: null, official: false });
    expect(b.purpose).toMatchObject({ badge: null, text: '원문에 없어요', organizer: '창원시' });
    expect(b.judges).toMatchObject({ badge: null, text: '공개하지 않았어요' });
  });
  it('주최가 모르는 공고는 organizer null (이름을 지어내지 않는다)', () => {
    expect(frameBoard(buildPrepFrame(L(), '2026-12-02'), null).purpose.organizer).toBeNull();
  });
  it('채점표로 점검 항목이 비어 있지 않고 준비 틀 점검표와 따로 온다', () => {
    const f = buildPrepFrame(L({ kit: KIT }), '2026-12-02');
    const b = frameBoard(f, '창원시');
    expect(b.scorecard.length).toBeGreaterThanOrEqual(3);
    expect(b.scorecard).toEqual(f.scorecard);
  });
  it('인용은 지어내지 않는다 — kit에 없는 칸은 문장이 비어 있어도 만들지 않는다', () => {
    const b = frameBoard(buildPrepFrame(L({ kit: { ...KIT, purposeQuote: null, judgesQuote: null } }), '2026-12-02'), '창원시');
    expect(b.purpose.text).toBe(shownText(NOT_IN_SOURCE));
    expect(b.judges.text).toBe(shownText(JUDGES_NOT_PUBLIC));
  });
});

describe('attachKit — data/kit.json을 pool에 붙인다', () => {
  it('slug가 맞는 공고에만 붙고, 형식이 어긋난 항목은 무시', () => {
    const pool = [L({ slug: 'a' }), L({ slug: 'b' }), L({ slug: 'c' })];
    const out = attachKit(pool, { a: KIT, b: { criteriaQuote: 1 } as unknown as never, zzz: KIT });
    expect(out[0].kit?.criteriaQuote).toBe(KIT.criteriaQuote);
    expect(out[1].kit ?? null).toBeNull();
    expect(out[2].kit ?? null).toBeNull();
  });
  it('kitFor — 열린 공고 slug만, 인용이 하나라도 있는 것만 내보낸다', () => {
    const kit = { a: KIT, b: { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: 'x' }, old: KIT };
    expect(Object.keys(kitFor(kit, ['a', 'b']))).toEqual(['a']);
  });
  it('kitFor — 인용이 없어도 교차 확인 결과(criteriaVerified)가 있으면 내보낸다(없으면 화면이 규칙 판독으로 되돌아가 공식을 되살린다)', () => {
    const kit = { a: { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: 'x', criteriaVerified: { agree: false, items: [] } } };
    expect(kitFor(kit as never, ['a']).a.criteriaVerified).toEqual({ agree: false, items: [] });
  });
  it('kitFor — 인용이 없어도 원문 AI 금지 문장(aiBanQuote)이 있으면 내보낸다(세 문이 초안을 막고 금지 한 줄을 보이게, 12/07 판정 4회차)', () => {
    const kit = { a: { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: 'x', aiBanQuote: 'The use of AI is strictly prohibited.' } };
    expect(kitFor(kit as never, ['a']).a.aiBanQuote).toBe('The use of AI is strictly prohibited.');
  });
  it('실제 data/kit.json은 형식이 맞고 인용마다 출처 주소가 있다', () => {
    const kit = JSON.parse(readFileSync('data/kit.json', 'utf8')) as Record<string, { source: string }>;
    const keys = Object.keys(kit);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(kit[k].source).toMatch(/^https?:\/\//);
    expect(Object.keys(kitFor(kit as never, keys)).length).toBeGreaterThan(0);
  });
});

describe('StartFrame 화면 소스 — 채점표 중심 순서', () => {
  const s = readFileSync('src/components/StartFrame.astro', 'utf8');
  const at = (id: string) => s.indexOf(`id="${id}"`);
  it('평가항목(인용+항목별 증거 카드) → 주최 목적 → 심사위원 → 점검표 하나 → 목차', () => {
    const order = ['h-quote', 'h-purpose', 'h-judges', 'h-check'].map(at);
    expect(order.every((n) => n > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('후기 틀 링크는 준비 틀에서 내 정보로 옮겼다(4회차 r1, 한 화면 한 과업)', () => {
    expect(s).not.toContain('수상했어요 — 후기 틀 만들기');
    expect(readFileSync('src/components/MeScreen.astro', 'utf8')).toContain('/start/review/');
  });
  it('복사 바 옆 한 줄은 core prep.copyNote(하단 고정 바)', () => {
    expect(s).toContain('{copyNote(DRAFT_ON)}');
  });
  it('인용 출처 링크는 새 창 + noopener', () => {
    expect(s).toMatch(/id="kit-src"[^>]*rel="noopener/);
  });
});

// 검수 1회차(r1·r2) 반영
import { isEnglishQuote, isCutQuote, ENGLISH_NOTE, CONTINUE_LABEL, dropRepeatedCheck } from '../src/application/frameBoard.ts';
describe('검수 r1·r2 — 영어 인용·잘린 인용·화면 조건', () => {
  it('영어 인용 알림 문구는 독립 앱과 같다', () => { expect(ENGLISH_NOTE).toBe('영어 원문이에요 · 번역 없이 그대로 보여 드려요'); expect(CONTINUE_LABEL).toBe('원문에서 이어 보기'); });
  it('한글이 없으면 영어 인용, 한글이 하나라도 있으면 아님', () => {
    expect(isEnglishQuote('Innovation & Originality (25 points)')).toBe(true);
    expect(isEnglishQuote('창의성 30점')).toBe(false);
    expect(isEnglishQuote('Criteria 창의성')).toBe(false);
  });
  it('말줄임으로 끝나면 잘린 인용', () => { expect(isCutQuote('abc…')).toBe(true); expect(isCutQuote('abc...')).toBe(true); expect(isCutQuote('abc.')).toBe(false); });
  it('제출 전 점검표에서 채점표와 겹치는 「증거 1개 이상」 줄을 뺀다', () => {
    expect(dropRepeatedCheck(['마감: x', '평가항목마다 증거가 1개 이상 들어갔는지', '제출물: y'])).toEqual(['마감: x', '제출물: y']);
  });
  it('원문 문장이 있으면(공식 배점이 아니어도) 항상 인용·배지·출처', () => {
    const f = buildPrepFrame(L({ kit: { ...KIT, criteriaQuote: 'Innovation & Originality Does the project introduce a novel idea?' } }), '2026-12-02');
    const c = frameBoard(f, null).criteria;
    expect(c.quote).toBeTruthy(); expect(c.badge).toBe('원문 인용'); expect(c.english).toBe(true);
  });
  const s = readFileSync('src/components/StartFrame.astro', 'utf8');
  it('화면은 인용을 official이 아니라 quote 유무로 그린다', () => {
    expect(s).not.toMatch(/c\.official && c\.quote/);
    expect(s).toContain('ENGLISH_NOTE');
    expect(s).toContain('CONTINUE_LABEL');
  });
  it('첫 화면 깜빡임 없음 — 본문은 판정 전까지 hidden, 배지 글자는 비어 있다', () => {
    expect(s).toMatch(/<article id="body" hidden>/);
    expect(s).toMatch(/id="src-badge"><\/span>/);
  });
  it('인용 블록 아래 안내 문장 위 간격', () => { expect(s).toMatch(/\.quote [+~] \.sub[^}]*margin-top: 12px|\.quote-gap/); });
  it('빠른 조건 행은 찾기에서 내렸다(U5: 한 화면 한 과업 — 추천 입구는 첫 화면 주 버튼 하나)', () => { expect(readFileSync('src/components/FindScreen.astro', 'utf8')).not.toContain('u1F393.png'); });
});

describe('검수 r2 — 「원문 없음」 같은 빈 표시는 인용이 아니다', () => {
  it('judging이 「원문 없음」이면 인용 블록·원문 인용 배지를 만들지 않는다', () => {
    const f = buildPrepFrame(L({ judging: '원문 없음' }), '2026-12-02');
    const c = frameBoard(f, null).criteria;
    expect(c.quote).toBeNull();
    expect(c.badge).toBe('보통 보는 기준 · 공식 아님');
    expect(c.sub).toContain('원문에 평가항목이 없어');
  });
});

describe('2회차 r1 — 틀 화면 한 줄로 정리', () => {
  const s = readFileSync('src/components/StartFrame.astro', 'utf8');
  it('하단 면책은 해요체 한 줄(대필 안 한다는 뜻은 그대로)', () => {
    expect(NO_GHOSTWRITING_BAR).toMatch(/대신 쓰지 않아요/);
    expect(NO_GHOSTWRITING_BAR.length).toBeLessThanOrEqual(24);   // 한 줄
    expect(NO_GHOSTWRITING_BAR).not.toMatch(/합니다|않습니다/);
    expect(NO_GHOSTWRITING_BAR).not.toContain('\n');
  });
  it('「원문에 없음」·「공개 안 됨」은 화면에서만 해요체로(core 상수는 그대로)', () => {
    expect(shownText(NOT_IN_SOURCE)).toBe('원문에 없어요');
    expect(shownText(JUDGES_NOT_PUBLIC)).toBe('공개하지 않았어요');
    expect(shownText('Some quote')).toBe('Some quote');
  });
  it('점검표 하나 — 채점표 항목 뒤에 제출 전 항목, 같은 글은 한 번만', () => {
    expect(mergedChecks(['A', 'B'], ['B', '평가항목마다 증거가 1개 이상 들어갔는지', 'C'])).toEqual(['A', 'B', 'C']);
  });
  it('화면에 점검표 목록은 1개(#checks), #score·#crit 섹션 따로 없음', () => {
    expect((s.match(/class="checks"/g) ?? []).length).toBe(1);
    expect(s).not.toContain('id="h-score"');
    expect(s).not.toContain('id="h-crit"');
    expect(s).toContain('id="crit"');
  });
  it('배지는 맨 위 하나(src-badge) — 인용 있으면 「원문 인용」, 없으면 「보통 보는 기준 · 공식 아님」', () => {
    expect(s).not.toContain('id="src-top"');
    expect(s).toMatch(/\$\('src-badge'\)/);
    expect(s).not.toContain('id="purpose-badge"');
    expect(s).not.toContain('id="judges-badge"');
    expect(s).not.toContain('id="purpose-en"');
  });
  it('「더 보기」는 펼치면 「접기」로 바뀐다(목차·점검표가 그 안)', () => {
    expect(s).toContain('? MORE_CLOSE_LABEL : MORE_OPEN_LABEL');   // 21회차 r1: 펼치면 접기 · 접으면 「목차와 점검표 보기」
    expect(s).toContain("'toggle'");
  });
});

describe('3회차 r1 — 배지·안내·복사 이름', () => {
  const s = readFileSync('src/components/StartFrame.astro', 'utf8');
  it('점검표 첫 행의 「보통 보는 기준」 안내는 체크 항목이 아니라 소제목 아래 한 줄', () => {
    const sc = ['아래 항목은 보통 보는 기준이에요(공식 아님) — 원문에 평가 기준이 있는지 먼저 확인', '창의성 — 들어갔나'];
    expect(scorecardNotice(sc)).toEqual({ notice: sc[0], items: [sc[1]] });
    expect(scorecardNotice(['창의성 — 들어갔나'])).toEqual({ notice: null, items: ['창의성 — 들어갔나'] });
    expect(s).toContain('id="check-notice"');
  });
  it('「원문 인용」 맨 위 배지는 평가 인용이 있을 때만(주최·심사위원 인용만 있으면 띄우지 않는다)', () => {
    expect(s).toMatch(/hasQ \? '원문 인용'/);
  });
  it('AI용 복사 이름·토스트·두 복사의 차이 한 줄', () => {
    expect(s).toContain('FRAME_COPY_LABEL.secondary');   // §55 2회차: 두 문 같은 글자(core)
    expect(s).not.toContain('내 AI로 가져가기');
    expect(s).toContain('frameCopyDone');   // 5회차: 복사 알림은 core 두 글자(copyDone·frameCopyDone)만 — 「만」·마침표 없는 같은 꼴
    expect(s).not.toContain('class="howto"');   // 제목 아래 설명 두 줄은 하단 한 줄로 합침
  });
  it('후기 틀 입구는 내 정보의 한 줄 행(chevron)', () => {
    expect(readFileSync('src/components/MeScreen.astro', 'utf8')).toMatch(/<a class="row" href="\/start\/review\/">[\s\S]*<Chevron \/>/);
  });
  it('인용은 길면 3줄로 접고 「더 보기」', () => { expect(s).toContain('id="quote-more"'); expect(s).toMatch(/\.quote\.clamp/); });
});

describe('4회차 r1 — 배점 안내·심사위원 사람별', () => {
  it('배점 합이 100 미만이면 평가항목 머리에 안내 한 줄(core weightCoverage)', () => {
    const f = buildPrepFrame(L({ kit: { ...KIT, criteriaQuote: 'Innovation (25 points) Technical (25 points)' } }), '2026-12-02');
    // 확신 관문(12/07): 배점 합이 100이 아니면 공식으로 내세우지 않는다 → 분류 기본(안내 한 줄은 합이 100인 공식에는 필요 없다)
    expect(f.source).toBe('분류 기본');
    const g = buildPrepFrame(L({ kit: KIT }), '2026-12-02');
    expect(frameBoard(g, null).criteria.weightNote).toBeNull();
    expect(readFileSync('src/components/StartFrame.astro', 'utf8')).toContain('id="crit-weight"');
  });
  it('심사위원은 나눌 수 있으면 사람마다 행(이름 제목·직함 보조), 못 나누면 「원문 그대로」', () => {
    const f = buildPrepFrame(L({ kit: { ...KIT, judgesQuote: '김민수 교수(한양대 관광학부), 이지은 대표(트립랩)' } }), '2026-12-02');
    expect(frameBoard(f, null).judges.people).toEqual([{ name: '김민수', detail: '교수 · 한양대 관광학부' }, { name: '이지은', detail: '대표 · 트립랩' }]);
    const g = buildPrepFrame(L({ kit: { ...KIT, judgesQuote: 'Anudeep Bonagiri Co-Founder & CEO, Cruze Sarvesh Gupta Consulting Member of Technical Staff, Oracle America' } }), '2026-12-02');
    expect(frameBoard(g, null).judges.people).toBeNull();
    const s = readFileSync('src/components/StartFrame.astro', 'utf8');
    expect(s).toContain('id="judges-list"');
    expect(s).toContain('원문 그대로');
  });
});

describe('5회차 — 틀 화면 순서·심사위원 원문', () => {
  const s = readFileSync('src/components/StartFrame.astro', 'utf8');
  it('목차는 「더 보기」 안(평가항목 뒤)', () => {
    const at = (t: string) => s.indexOf(t);
    expect(at('id="outline"')).toBeGreaterThan(at('id="more-d"'));
    expect(at('id="more-d"')).toBeGreaterThan(at('id="crit"'));
  });
  it('못 나눈 심사위원은 「원문 그대로」+원문 링크', () => { expect(s).toContain('원문에서 심사위원 보기'); });
});

describe('kitOfDetail — 그 공고 상세 JSON의 인용만', () => {
  const kit = { criteriaQuote: '창의성 50점', source: 'https://a.kr' };
  it('slug가 같고 인용이 있을 때만 붙일 꼴을 준다', () => {
    expect(kitOfDetail({ slug: 'a', raw: { kit } }, 'a')).toEqual({ a: kit });
    for (const bad of [null, {}, { slug: 'b', raw: { kit } }, { slug: 'a' }, { slug: 'a', raw: {} }]) expect(kitOfDetail(bad, 'a')).toEqual({});
  });
});
