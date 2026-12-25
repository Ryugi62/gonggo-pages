// SPEC §73 공유 그림 검수 r1 남은 넷(12/25) — 첫 마감, 고른 줄, 한자·가나 이름, 주최 괄호 속 일본어
import { describe, it, expect } from 'vitest';
import { ogCardOf, ogImagePath, hostForOg } from '../src/domain/ogCard.ts';
import { withTrack } from '../src/domain/tracks.ts';
import { balanceWords, layoutOg, wrapWords } from '../src/application/ogLayout.ts';

const l = (o = {}) => ({ slug: '1-9d9ea7f9', name: '모찌가드 챌린지', category: '공모전', organizer: '모찌', deadline: null, deadlineTime: null, rolling: false, ...o }) as any;
const two = [
  { label: '부문 2 댓글 이벤트', deadline: '2027-01-03', time: '23:59' },
  { label: '부문 1 영상 공모', deadline: '2027-01-10', time: '23:59' },
];
const card = (tracks: any[], today = '2026-12-25', hm = '09:00') => ogCardOf(withTrack(l(), tracks, today, hm), today, hm)!;
const width = (t: string, size: number) => [...t].reduce((n, c) => n + (c === ' ' ? 0.25 : 0.9) * size, 0);

describe('마감이 둘 이상 남은 공고는 첫 마감으로(4-1 1)', () => {
  it('남은 부문이 둘 이상이면 첫 마감 날짜와 시각, 부문 이름은 안 붙인다', () => {
    expect(card(two)).toMatchObject({ due: '첫 마감 1월 3일(일) 23:59', track: null });
  });
  it('앞 부문이 지나 하나 남으면 지금처럼 부문 이름 + 날짜 + 마감', () => {
    expect(card(two, '2027-01-05')).toMatchObject({ due: '1월 10일(일) 23:59 마감', track: '부문 1 영상 공모' });
  });
  it('앞 부문이 지나면 그림 파일 이름이 바뀐다', () => {
    expect(ogImagePath(card(two))).not.toBe(ogImagePath(card(two, '2027-01-05')));
  });
  it('부문 이름이 통째로 안 들어가면 …로 자르지 않고 날짜만', () => {
    const c = { slug: 'x', label: '공모전', name: '짧은 이름', host: null, due: '1월 10일(일) 23:59 마감', track: '아주아주 긴 부문 이름이 들어가는 영상 공모 부문' };
    const due = layoutOg(c, width).find((t) => t.role === 'due')!;
    expect(due.text).toBe('1월 10일(일) 23:59 마감');
    expect(due.text).not.toContain('…');
  });
  it('부문 이름이 들어가면 그대로', () => {
    const c = { slug: 'x', label: '공모전', name: '짧은 이름', host: null, due: '1월 10일(일) 마감', track: '고등부' };
    expect(layoutOg(c, width).find((t) => t.role === 'due')!.text).toBe('고등부 1월 10일(일) 마감');
  });
});

describe('이름은 줄 수를 그대로 두고 고르게 나눈다(4-1 2)', () => {
  const w = (t: string) => width(t, 10);
  it('끝줄에 모집만 남던 이름이 고르게', () => {
    const text = '가나다라 마바사아 자차카타 모집';
    const greedy = wrapWords(text, w, 115);
    expect(greedy.at(-1)).toBe('모집');
    const even = balanceWords(text, w, 115);
    expect(even).toHaveLength(greedy.length);
    expect([...even.at(-1)!].length).toBeGreaterThan(2);
  });
  it('앞줄을 채우느라 끝줄에 낱말 하나만 남지 않는다(한국방송통신전파진흥원 모집 공고)', () => {
    const text = '가나 가나다라마바사아자차카타파 가나다라마바사아자차카타파 모집 공고';
    const even = balanceWords(text, w, 150);
    expect(even).toHaveLength(wrapWords(text, w, 150).length);
    expect(even.at(-1)).not.toBe('공고');
    expect(even.join(' ')).toBe(text);
  });
  it('한 줄 이름, 낱말 하나가 한 줄보다 긴 이름은 그대로', () => {
    expect(balanceWords('짧은 이름', w, 160)).toEqual(['짧은 이름']);
    const long = '가나다라마바사아자차카타파하가나다라 모집';
    expect(balanceWords(long, w, 160)).toEqual(wrapWords(long, w, 160));
  });
  it('그림에서도 끝줄이 두 글자 이하로 남지 않고 글씨 크기는 같다', () => {
    const c = { slug: 'x', label: '공모', name: '제13회 주거복지활동 우수사례 발굴 확산 공모', host: null, due: '', track: null };
    const greedy = wrapWords(c.name, (t) => width(t, 88), 1056);
    const names = layoutOg(c, width).filter((t) => t.role === 'name');
    expect(names).toHaveLength(greedy.length);
    expect(names.every((t) => t.size === (greedy.length > 2 ? 66 : 88))).toBe(true);
    if (greedy.length > 1) expect([...names.at(-1)!.text].length).toBeGreaterThan(2);
  });
});

describe('주최 괄호 속 일본어는 괄호만 뺀다(r1 4)', () => {
  it('Ise-Shima Art Company', () => {
    expect(hostForOg('Ise-Shima Art Company (株式会社伊勢志摩アート・カンパニー), 일본')).toBe('Ise-Shima Art Company, 일본');
  });
  it('한자 없는 괄호는 그대로', () => {
    expect(hostForOg('한국연구재단(NRF)')).toBe('한국연구재단(NRF)');
    expect(hostForOg(null)).toBeNull();
  });
});
