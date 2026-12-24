import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { looseName, mergeSame } from '../src/application/mergeSame.ts';

// SPEC §69 추가(12/24) — 모음 사이트마다 이름이나 주최를 조금 달리 적은 같은 공고도 한 쪽
const mk = (slug: string, extra: Record<string, unknown> = {}) => ({
  slug, name: '제1회 바다 사진전', category: '공모전', kind: '대회', deadline: '2027-01-20', deadlineTime: null, rolling: false,
  url: `https://x.test/${slug}`, organizer: '바다재단', prize: null, eligibilityQuote: null, tags: [],
  constraints: { minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true }, clauses: [], aiUse: 'UNSTATED', ...extra,
}) as any;
const run = (l: any[], o: any = {}) => mergeSame(l, { moved: {}, weight: () => 0, ...o });
const slugs = (l: any[], o: any = {}) => run(l, o).listings.map((x) => x.slug).sort();

describe('느슨한 이름 — 머리표, 꼬리 글, 모집·공고 꼬리만 다른 같은 이름', () => {
  it('머리표와 사이트가 붙인 꼬리를 뗀다', () => {
    const base = looseName('짧게 찍고 길게 남기자! YCU 숏폼 공모전');
    expect(looseName('[영진] 짧게 찍고 길게 남기자! YCU 숏폼 공모전 (~12/25)')).toBe(base);
    expect(looseName('짧게 찍고 길게 남기자! YCU 숏폼 공모전 분야 : 영상/UCC/사진')).toBe(base);
    expect(looseName('짧게 찍고 길게 남기자! YCU 숏폼 공모전 (내용수정)')).toBe(base);
    expect(looseName('📊 짧게 찍고 길게 남기자! YCU 숏폼 공모전 모집')).toBe(base);
  });
  it('지역 머리표는 남긴다 — 지역만 다른 마을기업 공고는 다르다', () => {
    expect(looseName('[서울] 2027년 마을기업 모집 공고')).not.toBe(looseName('[인천] 2027년 마을기업 모집 공고'));
  });
});

describe('저절로 합치기', () => {
  it('이름이 느슨하게 같고 마감이 같고 주최가 맞으면(한쪽이 비거나 한쪽에 들어 있으면) 합친다', () => {
    expect(slugs([mk('a', { name: '[또봉이통닭] AI 굿즈 인스타그램 공모전' }), mk('b', { name: 'AI 굿즈 인스타그램 공모전 (~12/27)', organizer: null })])).toHaveLength(1);
    expect(slugs([mk('a', { name: '렉-크리에이터 10기 모집', organizer: '(주)렉터스' }), mk('b', { name: '렉-크리에이터 10기', organizer: '렉터스' })])).toHaveLength(1);
  });
  it('주최가 서로 다른 말이면 이름이 같아도 저절로는 안 합친다(사람이 정한다)', () => {
    expect(slugs([mk('a', { name: 'My 2027: Make It Happen Night', organizer: 'IIM Raipur' }), mk('b', { name: 'MY 2027: MAKE IT HAPPEN NIGHT', organizer: 'Lady Shri Ram College' })])).toEqual(['a', 'b']);
  });
  it('짧은 이름(8자 미만)이나 마감이 다르면 안 합친다', () => {
    expect(slugs([mk('a', { name: '서포터즈 모집', organizer: null }), mk('b', { name: '서포터즈' })])).toEqual(['a', 'b']);
    expect(slugs([mk('a', { name: '렉-크리에이터 10기 모집' }), mk('b', { name: '렉-크리에이터 10기', deadline: '2027-01-21' })])).toEqual(['a', 'b']);
  });
  it('위비티는 같은 글 번호(ix)면 주소 꼴이 달라도 같은 공고', () => {
    expect(slugs([
      mk('a', { name: '대만의 동쪽 영상 공모전', organizer: null, url: 'https://www.wevity.com/?c=find&s=1&gub=1&gbn=view&ix=112330' }),
      mk('b', { name: '대만의 동쪽 23.5°N 영상 공모전', organizer: '대만 관광서', url: 'https://www.wevity.com/?c=find&gub=1&gbn=view&ix=112330' }),
    ])).toHaveLength(1);
  });
});

describe('자격 칸 채우기', () => {
  it('남는 쪽이 못 읽은 나이·지역 조건은 사라지는 쪽에서 채우고, 남는 쪽 값은 지키다', () => {
    const c = (x: object) => ({ minAge: null, maxAge: null, studentOnly: false, region: null, business: null, open: true, ...x });
    const r = run([mk('a', { eligibilityQuote: '만 18세 이상 지원 가능', constraints: c({ maxAge: 39 }) }), mk('b', { eligibilityQuote: '(만 18세 이상 지원 가능)', constraints: c({ minAge: 18, maxAge: 30, region: '제주' }) })], { keep: ['a'] });
    expect(r.listings[0]!.constraints).toMatchObject({ minAge: 18, maxAge: 39, region: '제주' });
  });
});

describe('사람이 정한 짝(data/same-notice.json)', () => {
  it('같다고 정한 묶음은 이름·주최가 달라도 합치고, keep이 있으면 그쪽이 남는다', () => {
    const r = run([mk('a', { name: '도시 대전환, 신도시 혁신 아이디어 공모전', organizer: 'LH' }), mk('b', { name: '한국토지주택공사(LH) 신도시 혁신 아이디어 공모전', organizer: '한국토지주택공사' })],
      { decided: { same: [{ slugs: ['a', 'b'], keep: 'b' }], apart: [] } });
    expect(r.listings.map((x) => x.slug)).toEqual(['b']);
    expect(r.moved).toEqual({ a: { to: 'b', url: 'https://x.test/a' } });
  });
  it('다르다고 정한 짝은 느슨한 이름이 같아도 따로 둔다', () => {
    const l = [mk('a', { name: '렉-크리에이터 10기 모집' }), mk('b', { name: '렉-크리에이터 10기' })];
    expect(slugs(l, { decided: { same: [], apart: [{ slugs: ['a', 'b'] }] } })).toEqual(['a', 'b']);
  });
  it('매일 회차(retire=false)는 이미 나간 두 쪽을 합치지 않고, 새 사본만 버린다', () => {
    const l = [mk('a', { name: '렉-크리에이터 10기 모집' }), mk('b', { name: '렉-크리에이터 10기' }), mk('c', { name: '렉-크리에이터 10기 (~1/20)', organizer: null })];
    expect(slugs(l, { retire: false, published: new Set(['a', 'b']) })).toEqual(['a', 'b']);
  });
  it('자료 파일의 묶음은 모두 두 쪽 이상이고, 한 쪽이 두 묶음에 들지 않으며, 같은 짝이 같음과 다름에 함께 있지 않다', () => {
    const d = JSON.parse(readFileSync('data/same-notice.json', 'utf8')) as { same: { slugs: string[]; keep?: string }[]; apart: { slugs: string[] }[] };
    const seen = new Set<string>();
    for (const g of d.same) {
      expect(g.slugs.length).toBeGreaterThanOrEqual(2);
      if (g.keep) expect(g.slugs).toContain(g.keep);
      for (const s of g.slugs) { expect(seen.has(s)).toBe(false); seen.add(s); }
    }
    const group = new Map(d.same.flatMap((g, i) => g.slugs.map((s) => [s, i] as const)));
    for (const p of d.apart) expect(group.get(p.slugs[0]!) !== undefined && group.get(p.slugs[0]!) === group.get(p.slugs[1]!)).toBe(false);
  });
});
