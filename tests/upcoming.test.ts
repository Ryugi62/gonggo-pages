import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { nameKey, matchOpen, placesOf, upcomingByMonth, type Upcoming } from '../src/application/upcoming.ts';

const U = (o: Partial<Upcoming>): Upcoming => ({ id: 's27-x', month: '2027-01', when: '’27.1월', reg: '전국', type: '사업화', title: '', biz: '', summary: '', support: [], target: '', budget: '', gov: '', org: '', note: '', section: '', scope: '중앙', ...o });

describe('곧 열릴 공고 — 2027 창업지원사업 통합공고 예고', () => {
  it('이름 열쇠는 연도와 기호를 뗀다', () => {
    expect(nameKey('2027년도 제조창업활성화 지원사업 주관기관 모집 공고')).toBe(nameKey('제조창업활성화 지원사업 주관기관 모집공고'));
  });
  it('실제 공고가 뜨면 그 공고 주소로 잇는다(이름이나 사업명 어느 쪽이든)', () => {
    const open = [{ slug: '2026-aaaa', name: '[서초] 2027년 사회적경제 문화예술 청년 창업지원 프로젝트 참여자 모집' }];
    expect(matchOpen(U({ title: '사회적경제 문화예술 청년 창업지원 프로젝트', biz: '' }), open)).toBe('2026-aaaa');
    expect(matchOpen(U({ title: '모두의 창업프로젝트 모집공고', biz: '모두의 창업프로젝트' }), open)).toBeNull();
  });
  it('지난해 판, 차수 공고, 마감 지난 공고, 모집 대상이 다른 공고와는 잇지 않는다', () => {
    const u = U({ title: '창업도시 조성 프로젝트 창업기업 모집공고' });
    expect(matchOpen(u, [{ slug: 'a', name: '[대구] 2026년 창업도시 조성 프로젝트 창업기업 모집공고' }])).toBeNull();
    expect(matchOpen(u, [{ slug: 'b', name: '창업도시 조성 프로젝트 창업기업 모집공고', deadline: '2026-12-01' }], '2026-12-27')).toBeNull();
    expect(matchOpen(U({ title: '초격차 스타트업 프로젝트 창업기업 모집공고' }), [{ slug: 'c', name: '2027년도 초격차 스타트업 프로젝트 주관기관 모집 공고' }])).toBeNull();
    expect(matchOpen(u, [{ slug: 'd', name: '2027년 창업도시 조성 프로젝트 창업기업 모집공고', deadline: '2027-01-20' }], '2026-12-27')).toBe('d');
  });
  it('지방 사업은 지역이 같은 공고와만 잇는다', () => {
    const u = U({ scope: '지방', reg: '강원', gov: '강원특별자치도원주시(기업지원과)', title: '창업보육센터 신규 입주기업 모집' });
    expect(placesOf(u)).toEqual(expect.arrayContaining(['강원', '원주']));
    expect(matchOpen(u, [{ slug: 'a', name: '동국대학교 창업보육센터(서울) 신규 입주기업 모집 공고' }])).toBeNull();
    expect(matchOpen(u, [{ slug: 'b', name: '[강원] 원주 창업보육센터 신규 입주기업 모집 공고' }])).toBe('b');
  });
  it('짧은 이름(8자 미만)은 엉뚱하게 잇지 않는다', () => {
    expect(matchOpen(U({ title: '창업캠프', biz: '' }), [{ slug: 's', name: '대학생 창업캠프 참가자 모집' }])).toBeNull();
  });
  it('이번 달부터만, 달별로 묶고, 실제 공고가 뜬 것은 뺀다', () => {
    const rows = [U({ id: 'a', month: '2026-12', title: '지난달 사업 공고 모집' }), U({ id: 'b', month: '2027-02', title: '이월 사업 공고 모집' }), U({ id: 'c', month: '2027-01', title: '일월 사업 공고 모집' }), U({ id: 'd', month: '2027-01', title: '이미 뜬 사업 공고 모집' })];
    const g = upcomingByMonth(rows, [{ slug: 'z', name: '이미 뜬 사업 공고 모집' }], '2027-01-03');
    expect(g.map((x) => x.month)).toEqual(['2027-01', '2027-02']);
    expect(g[0].items.map((x) => x.id)).toEqual(['c']);
    expect(g[0].opened.map((x) => [x.item.id, x.slug])).toEqual([['d', 'z']]);
  });
  it('실제 자료: 389줄, id 겹침 0, 모두 달과 이름이 있다', () => {
    const d = JSON.parse(readFileSync(new URL('../data/upcoming.json', import.meta.url), 'utf8'));
    expect(d.items.length).toBe(389);
    expect(new Set(d.items.map((x: Upcoming) => x.id)).size).toBe(389);
    for (const x of d.items) { expect(x.month).toMatch(/^2027-\d\d$/); expect(x.title.length).toBeGreaterThan(2); }
    expect(d.source.url).toContain('pbancSn=180009');
  });
});

describe('곧 열릴 공고 자료 — 원문 표의 빈 칸 표시(12/27)', () => {
  // 통합공고 표는 따로 맡은 기관이 없는 칸에 줄표(-)나 보이지 않는 글자(U+00AD)만 적었다. 자료에서는 빈 칸이다
  const items = (JSON.parse(readFileSync(new URL('../data/upcoming.json', import.meta.url), 'utf8')) as { items: Upcoming[] }).items;
  const blankish = (s: string) => s !== '' && /^[\s\u00ad\u200b\-–—]*$/.test(s);
  it('글 칸에 줄표나 빈 글자만 든 칸이 없다', () => {
    const bad = items.flatMap((u) => (['org', 'gov', 'budget', 'target', 'summary', 'biz', 'title', 'note'] as const).filter((k) => blankish(u[k])).map((k) => `${u.id}.${k}`));
    expect(bad).toEqual([]);
  });
  it('지원 내용 목록에 줄표만 든 줄이 없다', () => {
    expect(items.filter((u) => u.support.some((s) => blankish(s) || s === '')).map((u) => u.id)).toEqual([]);
  });
});
