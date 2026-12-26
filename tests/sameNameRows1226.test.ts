import { describe, expect, it } from 'vitest';
import { decodePool, encodePool } from '@gonggokok/core';
import { whoOfRow, postedTags } from '../src/application/listWho.ts';
import { readWho } from '../src/adapters/whoStore.ts';
import { buildPool } from '../src/application/startFlow.ts';
import { listings, whoRows, today } from '../src/adapters/site/data.ts';

// SPEC §89 — 12/26 청년일자리도약장려금 참여기업 모집 공고 4줄이 목록에서 똑같이 보였다(기업마당 글은 주최가 비어 있다)
const biz = (id: string) => `https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=${id}`;
const L = (slug: string, name: string, url: string, organizer: string | null = null, region: string | null = null) =>
  ({ slug, name, url, organizer, constraints: { region } }) as never;

describe('§89 누가 줄', () => {
  const rows = [
    L('a', '[서울] 2026년 청년일자리도약장려금 참여기업 모집 공고', biz('PBLN_1')),
    L('b', '[종로여성인력개발센터] 2026년 청년일자리도약장려금 참여기업 모집 공고', 'https://k', '종로여성인력개발센터'),
    L('c', '2026년 청년일자리 도약장려금 참여기업 모집 공고', biz('PBLN_2')),
    L('d', '2026년 청년일자리도약장려금 참여기업 모집 공고', biz('PBLN_3')),
  ];
  const raw = { PBLN_1: { agency: '주식회사 아이피시', posted: '2026-11-03' }, PBLN_2: { agency: '스탭스', posted: '2026-03-02' }, PBLN_3: { agency: '주식회사국제커리어', posted: '2026-03-05' } };
  it('기업마당 수행기관 칸으로 네 줄이 모두 달라진다(AC-89-1)', () => {
    const w = readWho(rows, raw);
    const lines = rows.map((l: { slug: string }) => whoOfRow(l as never, w.get(l.slug)?.agency));
    expect(lines).toEqual(['서울 · 아이피시', '종로여성인력개발센터', '스탭스', '국제커리어']);
  });
  it('주최가 있는 글에는 수행기관을 싣지 않는다, 직접수행은 기관이 아니다', () => {
    const w = readWho([L('x', '가', biz('PBLN_9'), '주최'), L('y', '[경남] 나', biz('PBLN_8'))], { PBLN_9: { agency: '다른곳', posted: null }, PBLN_8: { agency: '직접수행', posted: '2026-12-03' } });
    expect(w.get('x')).toBeUndefined();
    expect(w.get('y')).toEqual({ posted: '2026-12-03' });
  });
  it('같은 이름에 둘째 줄까지 같으면 등록일을 붙인다(AC-89-2)', () => {
    const items = [L('p', '[충북] 같은 공고', biz('1')), L('q', '[충북] 같은 공고', biz('2')), L('r', '[충북] 같은공고', biz('3')), L('s', '[충북] 다른 공고', biz('4'))];
    const posted: Record<string, string> = { p: '2026-12-01', q: '2026-12-03', r: '2026-12-04', s: '2026-12-05' };
    const tags = postedTags(items, (l: never) => `${whoOfRow(l)} · 상시 모집`, (s) => posted[s]);
    expect([...tags]).toEqual([['p', '12월 1일 올림'], ['q', '12월 3일 올림'], ['r', '12월 4일 올림']]);
  });
  it('추천 자료 19칸에 수행기관이 실리고 앱 디코더가 같은 누가를 낸다(AC-89-3)', () => {
    const l = { ...listings.find((x) => x.slug === '2026-f2f7ac3d')! };
    const pool = decodePool(JSON.parse(JSON.stringify(encodePool(buildPool([l], {}, today, new Set(), new Map([[l.slug, '스탭스']]))))));
    expect(pool[0]?.agency).toBe('스탭스');
    expect(whoOfRow(pool[0]!)).toBe('스탭스');
  });
  it('실제 자료: 청년일자리도약장려금 참여기업 모집 공고 네 줄의 누가가 서로 다르다', () => {
    const slugs = ['2026-a0382a23', '2026-90c43c22', '2026-f2f7ac3d', '2026-972772cd'];
    const got = slugs.map((s) => { const l = listings.find((x) => x.slug === s); return l ? whoOfRow(l, whoRows.get(s)?.agency) : `없음 ${s}`; });
    expect(new Set(got).size).toBe(4);
    expect(got.every((g) => g && !g.startsWith('없음'))).toBe(true);
  });
});

// 정한 글 7번(12/26 23시 검수 막힘): 좁은 폭에서 누가를 폭에 맞춰 또 줄이지 않고, 조각 사이에서만 줄을 바꾸며 줄 첫머리 점은 가린다
import { readFileSync } from 'node:fs';
describe('§89 좁은 폭 둘째 줄', () => {
  const rows = readFileSync(new URL('../src/components/RelatedRows.astro', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/components/ListingList.astro', import.meta.url), 'utf8');
  it('조각(누가, 마감, 올림)을 따로 감싸고 조각 안에서는 Keep으로 쪼개지 않는다', () => {
    expect(rows).toMatch(/<span class="ln"><span class="lnI"><span class="who">\{lead\(l\)\}<\/span><span>\{due\(l\)\}<\/span>/);
    expect(rows).not.toMatch(/class="rest"/);
  });
  it('줄 첫머리 점은 왼쪽 밖으로, 누가는 칸보다 넓을 때만 말줄임', () => {
    expect(css).toMatch(/\.lnI \{ display: flex; flex-wrap: wrap; margin: 0 0 0 -\.85em; \}/);
    expect(css).toMatch(/\.lnI > span::before \{ content: '·'; display: inline-block; width: \.85em;/);
    expect(css).toMatch(/max-width: calc\(100% - \.85em\)/);
    expect(css).not.toMatch(/flex: 0 1 auto/);
  });
});
