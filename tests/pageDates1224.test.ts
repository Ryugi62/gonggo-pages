import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { changedPaths, detailContent, listContent, setDateModified, setLastmod, stampPages } from '../src/application/pageDates.ts';
import type { PublicListing } from '../src/domain/listing.ts';

const L = { slug: 'a-1', name: '가 공모전', category: '공모전', kind: '기타', deadline: '2027-01-07', deadlineTime: '18:00', rolling: false, url: 'https://x.test/1', organizer: '주최', prize: null, eligibilityQuote: null, tags: ['대학생'], constraints: {}, clauses: [], aiUse: 'UNSTATED' } as unknown as PublicListing;
const D1 = '2026-12-24T19:00:00+09:00', D2 = '2026-12-25T09:30:00+09:00';

describe('§76 쪽마다 정말 바뀐 날', () => {
  it('AC-76-1 자료가 그대로면 날이 지나도 날짜가 그대로다', () => {
    const c = { '/g/a-1/': detailContent(L, { lines: ['개요'] }, '2026-12-24', '19:00') };
    const day1 = stampPages(c, {}, D1);
    expect(stampPages({ '/g/a-1/': detailContent(L, { lines: ['개요'] }, '2026-12-25', '09:30') }, day1, D2)).toEqual(day1);
    expect(day1['/g/a-1/'][1]).toBe(D1);
  });
  it('AC-76-1 마감, 상금, 공고 내용이 바뀌거나 마감이 지나면 그때로 바뀐다', () => {
    const base = detailContent(L, { lines: ['개요'] }, '2026-12-24', '19:00');
    for (const c of [
      detailContent({ ...L, deadline: '2027-01-08' }, { lines: ['개요'] }, '2026-12-24', '19:00'),
      detailContent({ ...L, prize: '100만원' }, { lines: ['개요'] }, '2026-12-24', '19:00'),
      detailContent(L, { lines: ['개요', '더함'] }, '2026-12-24', '19:00'),
      detailContent(L, { lines: ['개요'], kit: { criteriaQuote: '창의성 50' } }, '2026-12-24', '19:00'),
      detailContent(L, { lines: ['개요'] }, '2027-01-07', '18:01'),
    ]) {
      const p = stampPages({ x: base }, {}, D1);
      expect(stampPages({ x: c }, p, D2).x[1]).toBe(D2);
    }
  });
  it('AC-76-2 목록 쪽은 실린 공고가 들고 날 때만 바뀐다(남은 날, 차례, 정리 기준일은 아님)', () => {
    const page = (rows: string[], dn: string, day: string) => `<header><a href="/g/none/">x</a></header><main><h1>공모전</h1>${rows.map((s) => `<a class="row" href="/g/${s}/"><span>D-${dn}</span></a>`).join('')}</main><footer>정리 기준일 ${day}</footer>`;
    const of = (s: string) => `내용 ${s}`;
    const a = listContent(page(['a', 'b'], '5', '2026-12-24'), of);
    expect(listContent(page(['b', 'a'], '4', '2026-12-25'), of)).toBe(a);
    expect(listContent(page(['a'], '5', '2026-12-24'), of)).not.toBe(a);
    expect(listContent(page(['a', 'b'], '5', '2026-12-24'), (s) => `${of(s)}!`)).not.toBe(a);
  });
  it('AC-76-2 공고가 없는 쪽은 본문 글로 본다(꾸밈과 스크립트는 아님)', () => {
    const a = listContent('<main><style>a{}</style><p class="x">정리 기준</p><script>1</script></main>', () => '');
    expect(listContent('<main><p class="y">정리  기준</p><script>2</script></main>', () => '')).toBe(a);
    expect(listContent('<main><p>정리 기준 2</p></main>', () => '')).not.toBe(a);
  });
  it('AC-76-2 안내 글 속의 건수와 기준 날짜만 달라진 것은 바뀐 것이 아니다', () => {
    const p = (n: string, d: string, k: string) => listContent(`<main><b>${n}건</b><p>${d} 기준 접수 중인 공고</p><p>${k} 기준, 정리해요</p></main>`, () => '');
    expect(p('2,185', '2026-12-24', '12월 24일(목)')).toBe(p('990', '2026-12-25', '12월 25일(금)'));
  });
  it('AC-76-1 부문 하나가 끝나 다음 부문 마감으로 넘어가면 바뀐 것이다', () => {
    const tracks = [{ label: '신청', deadline: '2026-12-24', time: null }, { label: '제출', deadline: '2027-01-24', time: null }];
    const at = (d: string) => detailContent(L, { lines: [], tracks }, d, '09:00');
    expect(at('2026-12-25')).not.toBe(at('2026-12-24'));
    expect(at('2026-12-26')).toBe(at('2026-12-25'));
  });
  it('AC-76-3 사이트맵에는 쪽마다 제 날짜, 모르는 쪽은 날짜를 안 적는다', () => {
    const xml = '<url><loc>https://a.test/g/a/</loc><lastmod>2026-12-24</lastmod></url>\n<url><loc>https://a.test/new/</loc><lastmod>2026-12-24</lastmod></url>';
    expect(setLastmod(xml, { '/g/a/': ['h', '2026-12-02T10:00:00+09:00'] })).toBe('<url><loc>https://a.test/g/a/</loc><lastmod>2026-12-02T10:00:00+09:00</lastmod></url>\n<url><loc>https://a.test/new/</loc></url>');
  });
  it('AC-76-3 쪽 안의 고친 날(dateModified)도 같은 날', () => {
    expect(setDateModified('{"dateModified":"2026-12-24","x":1}', '2026-12-02T10:00:00+09:00')).toBe('{"dateModified":"2026-12-02","x":1}');
  });
  it('AC-76-4 알릴 것은 새로 생기거나 날짜가 바뀐 주소만', () => {
    expect(changedPaths({ a: ['1', D1], b: ['2', D1], gone: ['3', D1] }, { a: ['1', D1], b: ['9', D2], c: ['4', D2] })).toEqual(['b', 'c']);
  });
  it('AC-76-4 만들 때마다 날짜를 적고, 맥에서 올려도 알린다', () => {
    const pkg = JSON.parse(readFileSync('package.json', 'utf8')).scripts;
    expect(pkg.build).toMatch(/astro build.*scripts\/page-dates\.ts.*scripts\/postbuild\.ts/);
    expect(pkg['release:aws']).not.toContain('indexnow');
    const sh = readFileSync('deploy/aws/deploy.sh', 'utf8');
    expect(sh.indexOf('node scripts/indexnow.ts')).toBeGreaterThan(sh.indexOf('배포 완료'));
    expect(readFileSync('scripts/indexnow.ts', 'utf8')).toContain('changedPaths');
  });
});
