// 12/07 웹 재검수(r1 72·r2 71) 감점 반영 — 말 통일·잠긴 이유·구독 고리·찾기 상태·목록 정리·추천 카드·상세 과업.
// 순수 판정은 시험이, 화면 배선은 소스 검사가 잡는다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildScreenCopy } from '@gonggokok/core';
import { type DraftResult } from '../src/application/draftFlow.ts';
import { listRows } from '@gonggokok/core';
import { findQueryToSearch, findQueryFromSearch, chipOfListing } from '../src/application/findFlow.ts';
import { cardMeta, conditionLine } from '../src/application/picksNav.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const TODAY = '2026-12-07';
const ok: DraftResult = { kind: 'ok', preview: { heading: '문제 정의', text: '본문', truncated: true }, headings: ['문제 정의', '해결 방식', '기대 효과'] };

describe('1 말 통일 — 초안 켜짐이면 「초안」 하나', () => {
  const copy = buildScreenCopy(true);
  it('홈은 탐색부터 열고 추천·상세 주 버튼은 초안 켜짐 값을 core 함수에 넘긴다', () => {
    expect(src('src/pages/index.astro')).toContain('<FindScreen home />');
    expect(src('src/pages/index.astro')).not.toMatch(/homeTitle|DRAFT_ON/);
    expect(src('src/components/StartPicks.astro')).toContain('ctaLabelFor(aiUse');
    expect(src('src/pages/g/[slug].astro')).toContain("ctaFor(canMake ? l.aiUse : 'FORBIDDEN', DRAFT_ON)");
  });
  it('내 정보 하단 고지는 core NO_GHOSTWRITING 바이트 그대로(세 문 같은 글자, 웹 검수3 r1)', () => {
    const me = src('src/components/MeScreen.astro');
    expect(me).toContain('{NO_GHOSTWRITING}');
    expect(me).not.toContain('NO_GHOSTWRITING_BAR');
  });
});


describe('4 구독 흐름 고리 제거', () => {
  it('화면 안 뒤로 글자는 「이전으로」 한 가지', () => {
    const frame = src('src/components/StartFrame.astro');
    expect(frame).toContain('<BackLine fallback="/start/picks/" id="back" manual />');   // 10회차: 글자는 BackLine(BACK_LABEL) 한 곳
    expect(frame).not.toContain('>추천으로</a>');
    const cond = src('src/components/StartConditions.astro');
    expect(cond).not.toContain('이전 질문');
    expect(cond).toContain('<BackLine');
  });
});

describe('3 찾기 — 상태 유지·목록 정리', () => {
  const L = (o: object) => ({ slug: 's', name: '이름', category: '공모전', deadline: '2026-12-30', organizer: '주최', clauses: [], ...o }) as never;
  it('공모전 칩에서 해커톤을 뺀다(분류 그대로 — 전체에는 있다)', () => {
    expect(chipOfListing({ category: '해커톤' })).toBe('hackathon');   // core 37a32c6: 해커톤은 자기 분류 칩(공모전 칩에는 여전히 없다)
    expect(chipOfListing({ category: '공모전' })).toBe('contest');
    expect(chipOfListing({ category: '지원사업' })).toBe('support');
  });
  it('주소 쿼리 왕복: 칩·순서·검색어', () => {
    const s = findQueryToSearch({ chip: 'support', sort: 'late', text: '창업 공모' });
    expect(findQueryFromSearch(s)).toEqual({ chip: 'support', sort: 'late', text: '창업 공모' });
    expect(findQueryToSearch({ chip: 'all', sort: 'soon', text: '' })).toBe('');
    expect(findQueryFromSearch('?c=zzz&s=zzz')).toEqual({});
  });
  it('목록 정리는 core listRows 한 곳 — 시험 글·먼 영문 글을 빼고 같은 대회는 마감이 늦은 쪽 하나(웹 검수3 r1: 문 쪽 사본 삭제)', () => {
    const t = L({ slug: 't', name: 'hacks test', organizer: null, deadline: '2027-12-10' });
    const far = L({ slug: 'f', name: 'Custom Paper Bags: How Small Brands Can Get Better Packaging', organizer: null, deadline: '2028-08-17' });
    const a = L({ slug: 'a', name: '제2회 CBS 숏폼 공모전', organizer: 'CBS', deadline: '2026-12-20', clauses: [] });
    const b = L({ slug: 'b', name: '[제2회 CBS 숏폼 공모전]', organizer: 'CBS', deadline: '2026-12-25', clauses: [] });
    const other = L({ slug: 'o', name: '전혀 다른 공모전입니다', organizer: '다른곳' });
    const out = listRows([t, far, a, b, other], TODAY).map((l: { slug: string }) => l.slug);
    expect(out).toEqual(['b', 'o']);
  });
  it('공개 목록·추천 재료가 core listRows를 거친다', () => {
    expect(src('src/adapters/site/data.ts')).toContain('listRows(');
    expect(src('src/adapters/site/startPool.ts')).toContain('buildPool(listings,');   // data.ts의 listRows 결과를 그대로(공고 수²라 한 번만)
  });
  it('찾기 화면은 주소 쿼리를 읽고(딥링크) 칩·순서·검색어를 sessionStorage에 둔다 — 조건을 주소에 쓰지 않고, 바꾼 뒤 남은 옛 조건만 뺀다(§93)', () => {
    const f = src('src/components/FindScreen.astro');
    expect(f).toContain('findQueryFromSearch(');
    expect(f).toContain("sessionStorage.setItem(KEY");
    expect(f).toContain("'pageshow'");
    expect(f).not.toContain('history.pushState');
    expect(f).not.toContain('findQueryToSearch(');
    expect(f.match(/history\.replaceState/g)).toHaveLength(1);   // dropOldQuery 한 곳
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
    expect(cardMeta({ deadline: null, organizer: null })).toBe('');   // 20회차 r1: 상시는 배지·이유가 말한다 — 주최만
    expect(cardMeta({ deadline: null, organizer: '주최' })).toBe('주최');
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
  it('심사 4가지는 할 일 묶음의 마지막 줄', () => {
    expect(d).toContain('readHref={readCard && teamless !== \'paper\' ?');
    expect(d).not.toMatch(/toss-door|TossMiniappLink/);
  });
  it('자격 인용은 한 번만(아래 인용이 있으면 위 판정 줄에는 싣지 않는다) · 이모지는 걷는다', () => {
    expect(d).not.toContain('fitQuote');   // 5회차: 판정 아래 인용 대신 정보 행(자격은 분류·한국어 한 줄)
    expect(d).toContain('dropShownLine(');   // 12/25 자격 줄: 위에 원문 줄을 보였으면 아래 같은 첫 줄을 뺀다
    expect(d).toContain('plainQuote(');
  });
});
