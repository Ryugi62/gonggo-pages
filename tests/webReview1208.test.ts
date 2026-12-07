// 12/07 웹 재검수(r1 72·r2 71) 감점 반영 — 말 통일·잠긴 이유·구독 고리·찾기 상태·목록 정리·추천 카드·상세 과업.
// 순수 판정은 시험이, 화면 배선은 소스 검사가 잡는다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildScreenCopy, SCREEN_COPY } from '@gonggokok/core';
import { draftView, subscribeTitle, DRAFT_LOCK_LINE, type DraftResult } from '../src/application/draftFlow.ts';
import { isNoiseListing, cleanForList } from '../src/application/listClean.ts';
import { findQueryToSearch, findQueryFromSearch, chipOfListing } from '../src/application/findFlow.ts';
import { cardMeta, conditionLine } from '../src/application/picksNav.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const TODAY = '2026-12-07';
const ok: DraftResult = { kind: 'ok', preview: { heading: '문제 정의', text: '본문', truncated: true }, headings: ['문제 정의', '해결 방식', '기대 효과'] };

describe('1 말 통일 — 초안 켜짐이면 「초안」 하나', () => {
  const copy = buildScreenCopy(true);
  it('맛보기 주 버튼은 구독 화면 주 버튼(webCta)과 다른 글자 — 같은 글자 버튼을 두 번 누르지 않는다', () => {
    const v = draftView({ ready: true, name: 'X', allowed: true, free: false, result: ok })!;
    expect(v.cta.kind).toBe('subscribe');
    expect(v.cta.label).toBe(copy.prep.cta);
    expect(v.cta.label).not.toBe(copy.prep.webCta);
    expect(src('src/components/StartSubscribeDecision.astro')).toContain('SCREEN_COPY.prep.webCta');
  });
  it('구독 제목: 초안이 켜지면 「모든 준비 틀」 대신 「나머지 초안 항목」, 꺼짐이면 core 그대로', () => {
    expect(subscribeTitle(true)).toContain('나머지 초안 항목');
    expect(subscribeTitle(true)).not.toContain('준비 틀');
    expect(subscribeTitle(false)).toBe(SCREEN_COPY.subscribe.title);
  });
  it('첫 화면·추천·상세 주 버튼은 초안 켜짐 값을 core 함수에 넘긴다', () => {
    expect(src('src/pages/index.astro')).toContain('homeTitle(DRAFT_ON)');
    expect(src('src/components/StartPicks.astro')).toContain('picksCta(DRAFT_ON)');
    expect(src('src/pages/g/[slug].astro')).toContain('picksCta(DRAFT_ON)');
  });
  it('구독 화면은 켜짐이면 subscribeTitle을 쓴다', () => {
    expect(src('src/components/StartSubscribeDecision.astro')).toContain('subscribeTitle(DRAFT_ON)');
  });
  it('내 정보 하단 고지는 해요체(NO_GHOSTWRITING 합니다체 0)', () => {
    const me = src('src/components/MeScreen.astro');
    expect(me).toContain('NO_GHOSTWRITING_BAR');
    expect(me).not.toContain('{NO_GHOSTWRITING}');
    expect(me).not.toMatch(/ERROR_LINE, NO_GHOSTWRITING /);
  });
});

describe('2 잠긴 초안 이유 한 줄', () => {
  it('무료 1개를 쓴 맛보기(A)에는 잠긴 이유 줄이 있다', () => {
    const v = draftView({ ready: true, name: 'X', allowed: true, free: false, result: ok })!;
    expect(v.lockLine).toBe(DRAFT_LOCK_LINE);
    expect(DRAFT_LOCK_LINE).toBe('무료 초안은 1개예요 · 나머지 항목은 구독하면 열려요');
  });
  it('잠긴 항목이 없거나 열린 A·B에는 줄이 없다', () => {
    const open = draftView({ ready: true, name: 'X', allowed: true, free: true, result: { ...ok, sections: [{ heading: 'a', body: 'b' }] } })!;
    expect(open.lockLine).toBeNull();
    const b = draftView({ ready: true, name: 'X', allowed: false, free: false, result: null })!;
    expect(b.lockLine).toBeNull();
  });
  it('화면이 잠긴 목록 위에 줄을 그린다', () => {
    const f = src('src/components/StartFrame.astro');
    expect(f).toContain('id="draft-lockline"');
    expect(f).toContain('v.lockLine');
  });
});

describe('4 구독 흐름 고리 제거', () => {
  it('구독 화면 뒤로는 이전 주소로 replace(기록을 쌓지 않는다)', () => {
    const s = src('src/components/StartSubscribeDecision.astro');
    expect(s).toContain('location.replace(');
  });
  it('화면 안 뒤로 글자는 「이전으로」 한 가지', () => {
    const frame = src('src/components/StartFrame.astro');
    expect(frame).toContain('{SCREEN_COPY.subscribe.back}</a>');
    expect(frame).not.toContain('>추천으로</a>');
    const cond = src('src/components/StartConditions.astro');
    expect(cond).not.toContain('이전 질문');
    expect(cond).toContain('SCREEN_COPY.subscribe.back');
  });
});

describe('3 찾기 — 상태 유지·목록 정리', () => {
  const L = (o: object) => ({ slug: 's', name: '이름', category: '공모전', deadline: '2026-12-30', organizer: '주최', clauses: [], ...o }) as never;
  it('공모전 칩에서 해커톤을 뺀다(분류 그대로 — 전체에는 있다)', () => {
    expect(chipOfListing({ category: '해커톤' })).toBe('all');
    expect(chipOfListing({ category: '공모전' })).toBe('contest');
    expect(chipOfListing({ category: '지원사업' })).toBe('support');
  });
  it('주소 쿼리 왕복: 칩·순서·검색어', () => {
    const s = findQueryToSearch({ chip: 'support', sort: 'late', text: '창업 공모' });
    expect(findQueryFromSearch(s)).toEqual({ chip: 'support', sort: 'late', text: '창업 공모' });
    expect(findQueryToSearch({ chip: 'all', sort: 'soon', text: '' })).toBe('');
    expect(findQueryFromSearch('?c=zzz&s=zzz')).toEqual({});
  });
  it('시험 데이터·퀴즈·D-300 넘는 영문 글을 뺀다', () => {
    expect(isNoiseListing({ name: 'hacks test', deadline: '2027-12-10', url: 'https://x.devpost.com/' }, TODAY)).toBe(true);
    expect(isNoiseListing({ name: 'Custom Paper Bags: How Small Brands Can Get Better Packaging (Unstop)', deadline: '2028-08-17', url: 'https://unstop.com/competitions/x' }, TODAY)).toBe(true);
    expect(isNoiseListing({ name: 'Mind The Product 2026: Test 3 (Unstop)', deadline: '2026-11-30', url: 'https://unstop.com/quiz/x' }, TODAY)).toBe(true);
    expect(isNoiseListing({ name: '2026 영상공모전 ‘PLAY 동두천!’', deadline: '2027-10-30', url: 'https://x.kr' }, TODAY)).toBe(false);
    expect(isNoiseListing({ name: '제7회 한국섬유·패션디자인 콘테스트', deadline: '2026-12-30', url: 'https://x.kr' }, TODAY)).toBe(false);
  });
  it('같은 대회(core contestKey)는 마감이 늦은 쪽, 같으면 원문(조항) 많은 쪽 하나만', () => {
    const a = L({ slug: 'a', name: '제2회 CBS 숏폼 공모전', organizer: 'CBS', deadline: '2026-12-20', clauses: [] });
    const b = L({ slug: 'b', name: '[제2회 CBS 숏폼 공모전]', organizer: 'CBS', deadline: '2026-12-25', clauses: [] });
    const c = L({ slug: 'c', name: '제2회 CBS 숏폼 공모전 ', organizer: 'CBS', deadline: '2026-12-25', clauses: [{ kind: 'TEAM', quote: 'q' }] });
    const other = L({ slug: 'o', name: '전혀 다른 공모전입니다', organizer: '다른곳' });
    const out = cleanForList([a, b, c, other], TODAY).map((l: { slug: string }) => l.slug);
    expect(out).toEqual(['c', 'o']);
  });
  it('주최가 없는 영문·국문 같은 이름은 마감+숫자 뼈대(2027·602)로 한 줄', () => {
    const k = L({ slug: 'k', name: '2027 아트602 전시 지원 공모', organizer: '아트602', deadline: '2027-06-30' });
    const e = L({ slug: 'e', name: '2027 ART602 전시 지원 공모', organizer: null, deadline: '2027-06-30' });
    expect(cleanForList([k, e], TODAY)).toHaveLength(1);
  });
  it('공개 목록·추천 재료가 정리 함수를 거친다', () => {
    expect(src('src/adapters/site/data.ts')).toContain('cleanForList(');
    expect(src('src/adapters/site/startPool.ts')).toContain('cleanForList(');
  });
  it('찾기 화면은 주소 쿼리를 읽고(딥링크) 칩·순서·검색어를 sessionStorage에 둔다 — 칩마다 주소를 바꾸지 않는다', () => {
    const f = src('src/components/FindScreen.astro');
    expect(f).toContain('findQueryFromSearch(');
    expect(f).toContain("sessionStorage.setItem(KEY");
    expect(f).toContain("'pageshow'");
    expect(f).not.toContain('history.replaceState');
  });
});

describe('5 추천 카드 — 빈 칸 0·묻지 않은 조건 0', () => {
  it('조건 줄은 질문 3개로 고른 것(상황·분야·목표)만 — 시간·방식 0', () => {
    const c = { status: '대학생', field: '인문·사회', goals: ['상금', '경력'], hoursPerWeek: 8, mode: '대면 가능', region: null } as never;
    const line = conditionLine(c);
    expect(line).toBe('대학생 · 인문·사회 · 상금·경력');
    expect(line).not.toMatch(/시간|대면/);
  });
  it('카드 메타는 마감일 + 주최 한 줄, 이유가 없으면 줄을 만들지 않는다', () => {
    expect(cardMeta({ deadline: '2026-12-25', organizer: '한국콘텐츠진흥원' })).toBe('12월 25일(금) 마감 · 한국콘텐츠진흥원');
    expect(cardMeta({ deadline: null, organizer: null })).toBe('상시 모집');
  });
  it('카드 고정 min-height와 인용 줄을 걷는다', () => {
    const p = src('src/components/StartPicks.astro');
    expect(p).not.toContain('min-height: 320px');
    expect(p).not.toContain('hoursLabel');
    expect(p).toContain('conditionLine(');
  });
});

describe('6 상세 — 주 버튼 1 + 보조(저장·원문)', () => {
  const d = src('src/pages/g/[slug].astro');
  it('앱 문·심사 4가지 진입 행은 접힌 「더 보기」 안(링크는 DOM에 남는다 — 두 문 정책)', () => {
    expect(d).toMatch(/<details class="more-door">[\s\S]*<TossMiniappLink slug=\{l\.slug\} \/>[\s\S]*<\/details>/);
  });
  it('자격 인용은 한 번만(아래 인용이 있으면 위 판정 줄에는 싣지 않는다) · 이모지는 걷는다', () => {
    expect(d).toContain('const fitQuote = !elig &&');
    expect(d).toContain('plainQuote(');
  });
});
