// SPEC §73 공고별 공유 그림 — 글자와 자리(그리기 전의 셈)
import { describe, it, expect } from 'vitest';
import { ogCardOf, ogBundleCard, ogImagePath, OG_COMMON } from '../src/domain/ogCard.ts';
import { drawable, layoutOg, wrapWords } from '../src/application/ogLayout.ts';

const l = (o = {}) => ({ slug: '9-abc', name: '제14회 한옥디자인 국제 공모전', category: '공모전', organizer: '사단법인 한옥건축학회', deadline: '2026-12-28', deadlineTime: '18:00', rolling: false, ...o }) as any;
const at = (o = {}, today = '2026-12-24', hm = '10:00') => ogCardOf(l(o), today, hm);
// 글자마다 크기의 0.9배 폭(빈칸 0.25)인 가짜 글꼴
const width = (t: string, size: number) => [...t].reduce((n, c) => n + (c === ' ' ? 0.25 : 0.9) * size, 0);

describe('공유 그림에 적는 글(§73)', () => {
  it('분류, 이름, 주최, 마감 날짜와 시각', () => {
    expect(at()).toEqual({ slug: '9-abc', label: '공모전', name: '제14회 한옥디자인 국제 공모전', host: '사단법인 한옥건축학회', due: '12월 28일(월) 18:00 마감', track: null });
  });
  it('남은 날은 적지 않고, 날이 바뀌어도 같은 그림이다', () => {
    expect(JSON.stringify(at())).not.toMatch(/D-|오늘|내일/);
    expect(ogImagePath(at({}, '2026-12-27')!)).toBe(ogImagePath(at()!));
  });
  it('상시, 주최 모름, 이름에 든 주최', () => {
    expect(at({ deadline: null, deadlineTime: null, rolling: true, organizer: null })).toMatchObject({ due: '상시 모집', host: null });
    expect(at({ organizer: '한옥디자인' })!.host).toBeNull();
  });
  it('부문마다 마감이 다르면 부문 이름을 따로 둔다', () => {
    expect(at({ track: '고등부', deadline: '2027-01-08', deadlineTime: null })).toMatchObject({ track: '고등부', due: '1월 8일(금) 마감' });
  });
  it('반년 넘게 남은 마감은 지난 날로 읽히지 않게 해를 적는다', () => {
    expect(at({ deadline: '2027-11-30', deadlineTime: null })!.due).toBe('2027년 11월 30일(화) 마감');
  });
  it('마감된 공고는 그림이 없다(공통 그림)', () => {
    expect(at({ deadline: '2026-12-23' })).toBeNull();
    expect(at({ deadline: '2026-12-24', deadlineTime: '09:00' })).toBeNull();
    expect(OG_COMMON).toBe('/og.png');
  });
  it('마감이나 이름이 바뀌면 파일 이름도 바뀐다', () => {
    const p = ogImagePath(at()!);
    expect(p).toMatch(/^\/og\/9-abc-[0-9a-z]+\.png$/);
    expect(ogImagePath(at({ deadline: '2026-12-29' })!)).not.toBe(p);
    expect(ogImagePath(at({ name: '다른 공모전' })!)).not.toBe(p);
  });
  it('묶음 쪽은 공고 모음, 건수 없음', () => {
    expect(ogBundleCard({ cat: 'contest', slug: 'video', name: '영상' })).toEqual({ slug: 'contest-video', label: '공고 모음', name: '영상 공모전', host: '지금 접수 중인 공고를 마감 가까운 순으로', due: '', track: null });
  });
});

describe('공유 그림의 자리(§73)', () => {
  const has = (c: string) => /[가-힣\x20-\x7e·…]/.test(c);
  it('글꼴에 없는 그림 글자는 빼고, 없는 한자나 가나가 있으면 그리지 않는다', () => {
    expect(drawable('✨ 𝐈𝐃𝐄𝐀 공모전 🎓', has)).toBe('IDEA 공모전');
    expect(drawable('大阪 공모전', has)).toBeNull();
  });
  it('낱말 가운데서 줄을 바꾸지 않고, 한 줄보다 긴 낱말만 자른다', () => {
    expect(wrapWords('가나 다라 마바', (t) => t.length, 5)).toEqual(['가나 다라', '마바']);
    expect(wrapWords('가나다라마바사', (t) => t.length, 5)).toEqual(['가나다라마', '바사']);
  });
  it('두 줄까지 88, 넘으면 66, 그래도 세 줄을 넘으면 …', () => {
    const size = (name: string) => layoutOg(at({ name })!, width).filter((t) => t.role === 'name');
    expect(size('짧은 이름').map((t) => t.size)).toEqual([88]);
    expect(size('두 줄을 넘길 만큼 이름이 길게 이어지는 국제 디자인 공모전')[0]!.size).toBe(66);
    const long = size('아주 긴 이름 '.repeat(20));
    expect(long).toHaveLength(3);
    expect(long[2]!.text).toMatch(/…$/);
  });
  it('모든 글이 여백 안에 있고, 통째로 안 들어가는 부문 이름은 빼고 날짜는 다 보인다(12/25 정한 모양 4-1)', () => {
    const items = layoutOg(at({ name: '아주 긴 이름 '.repeat(20), organizer: '긴 주최 '.repeat(30), track: '부문 2 댓글 이벤트와 아주 긴 부문 이름', deadline: '2027-01-03', deadlineTime: '23:59' })!, (t, s) => width(t, s) * 0.8);
    const due = items.find((t) => t.role === 'due')!;
    expect(due.text).toBe('1월 3일(일) 23:59 마감');
    for (const t of items) expect(t.x + width(t.text, t.size) * 0.8, t.role).toBeLessThanOrEqual(1128.5);
    const brand = items.find((t) => t.role === 'brand')!;
    expect(due.x + width(due.text, due.size) * 0.8).toBeLessThan(brand.x - 42);
  });
});
