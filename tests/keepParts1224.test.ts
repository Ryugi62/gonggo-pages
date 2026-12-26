// SPEC §79 AC-79-3·4 — 사파리 26.4는 한글 줄에서 붙임 글자를 무시하고 「18:」「22일(」 뒤에서 줄을 바꾼다. 줄바꿈 금지로 묶을 덩어리를 가른다.
import { describe, it, expect } from 'vitest';
import { keepDate, keepParts, whenParts } from '../src/domain/format.ts';
import { DAY_SCRIPT } from '../src/infrastructure/dayScript.ts';
import { trackRest } from '../src/domain/tracks.ts';

const kept = (s: string) => keepParts(s).filter((p) => p.keep && !p.inline).map((p) => p.text.replace(/\u2060/g, '').replace(/\u00a0/g, ' '));
describe('한 줄에 두는 덩어리', () => {
  it('다음 부문 줄은 날짜와 시각을 한 덩어리로', () => {
    const l = { deadline: '2027-02-22', tracks: [{ label: '1단계 신청', deadline: '2027-02-22', time: '18:00' }, { label: '2단계 학교', deadline: '2027-02-24', time: '18:00' }] };
    expect(kept(keepDate(trackRest(l as never, '2026-12-24')[0]!.text))).toEqual(['2월 24일(수) 18:00까지']);
  });
  it('첫 줄 날짜, 본문 시각, 비율, 큰 수', () => {
    expect(kept(keepDate('1단계 신청 2027년 2월 22일(월)'))).toEqual(['2월 22일(월)']);
    expect(kept('접수는 1월 3일(일) 17:00까지, 배분은 70:30')).toEqual(['1월 3일(일)', '17:00까지', '70:30']);
    expect(kept('총 5,000달러와 1,500,000원')).toEqual(['5,000달러와', '1,500,000원']);
    expect(kept('Prize Pool: ₹1,50,000 in cash')).toEqual(['₹1,50,000']);
  });
  it('본문 날짜 세 꼴(요일 없음, 점 찍은 날짜, 띄어 쓴 요일)도 묶는다', () => {
    expect(kept('접수는 1월 10일까지 받아요')).toEqual(['1월 10일까지']);
    expect(kept('마감 2027. 2. 28.(일) 18:00')).toEqual(['2027. 2. 28.(일)', '18:00']);
    expect(kept('발표 1월 30일 (토) 예정')).toEqual(['1월 30일 (토)']);
    expect(kept('3.5버전과 1. 2단계, 10.5%')).toEqual([]);
    expect(kept('(제출마감 23:59:59)')).toEqual(['23:59:59)']);   // 12/26 붙은 닫는 괄호는 덩어리에
    expect(kept('이미지 1:1·4:5 / 영상 16:9·9:16 권장')).toEqual(['1:1', '4:5', '16:9', '9:16']);
  });
  it('뒤에 긴 말이 붙어도 묶는다', () => { expect(kept('18:00까지입니다만')).toEqual(['18:00까지입니']); });
  it('글자는 하나도 안 바뀌고, 주소와 긴 숫자는 건드리지 않는다', () => {
    for (const s of ['', '덩어리 없음', '18:00', '(10:00~18:00) 5,000달러, 끝', 'https://a.kr:8080/x 2026:123']) expect(keepParts(s).map((p) => p.text).join('')).toBe(s);
    expect(kept('https://a.kr:8080/x 2026:123')).toEqual([]);
  });
});
describe('날이 지나 다음 부문으로 바뀌어도 날짜 덩어리는 남는다', () => {
  it('이름과 날짜를 따로 바꾼다', () => {
    const el = (a: Record<string, string>, kids: Record<string, unknown> = {}) => ({ a, textContent: '', getAttribute: (k: string) => a[k] ?? null, setAttribute(k: string, v: string) { a[k] = v; }, removeAttribute(k: string) { delete a[k]; }, hasAttribute: (k: string) => k in a, querySelector: (q: string) => kids[q] ?? null, querySelectorAll: () => [] });
    const n = el({}), d = el({}), w = el({});
    const row = el({ 'data-tracks': JSON.stringify([['2020-01-03', '', 'x'], ['2999-02-24', '18:00', keepDate('2단계 학교 2999년 2월 24일(수)')]]) }, { '[data-when]': w, '[data-when-date]': d, '[data-when-name]': n });
    new Function('document', DAY_SCRIPT)({ querySelectorAll: (q: string) => (q === '[data-tracks]' ? [row] : []) });
    expect(n.textContent).toBe('2단계 학교 2999년 ');
    expect(d.textContent).toBe('2월\u00a024일\u2060(수)');
  });
});
describe('목록 줄 부문 마감은 이름과 날짜로 갈라 둔다(12/24 r1 작은 것 1)', () => {
  it('날짜 칸이 날이 지나 바뀌어도 그 칸째 남는다', () => {
    expect(whenParts(keepDate('제출 2026년 12월 31일(목)') + '\u00a002:00')).toEqual(['제출 2026년 ', keepDate('12월 31일(목)') + '\u00a002:00']);
    expect(whenParts('상시')).toBeNull();
  });
  it('dayScript가 쓰는 자리와 같은 곳에서 가른다', () => {
    const t = keepDate('2단계 학교 2999년 2월 24일(수)');
    const i = t.search(/\d+월[ \u00a0]\d+일/);
    expect(whenParts(t)).toEqual([t.slice(0, i), t.slice(i)]);
  });
});
describe('날이 지나 목록 줄 날짜 칸을 바꿀 때 쉼표마다 다시 묶는다', () => {
  it('nb 묶음이 있던 날짜 칸은 nb로 다시 채운다', () => {
    const made: { className: string; textContent: string }[] = [], kids: unknown[] = [];
    const d = { textContent: 'x', firstElementChild: {}, append: (...k: unknown[]) => kids.push(...k) };
    const n = { textContent: '' }, w = { textContent: 'x' };
    const a: Record<string, string> = { 'data-tracks': JSON.stringify([['2020-01-03', '', 'x'], ['2999-02-28', '15:30', keepDate('채팅방 참여 2999년 2월 28일(일)') + '\u00a015:30, 신청 ' + keepDate('11월 30일(화)')]]) };
    const row = { getAttribute: (k: string) => a[k] ?? null, setAttribute(k: string, v: string) { a[k] = v; }, removeAttribute(k: string) { delete a[k]; }, hasAttribute: (k: string) => k in a, querySelector: (q: string) => ({ '[data-when]': w, '[data-when-date]': d, '[data-when-name]': n } as Record<string, unknown>)[q] ?? null, querySelectorAll: () => [] };
    new Function('document', DAY_SCRIPT)({ querySelectorAll: (q: string) => (q === '[data-tracks]' ? [row] : []), createElement: () => { const e = { className: '', textContent: '' }; made.push(e); return e; } });
    expect(n.textContent).toBe('채팅방 참여 2999년 ');
    expect(made.map((e) => e.textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' '))).toEqual(['2월 28일(일) 15:30,', '신청 11월 30일(화)']);
    expect(kids.filter((k) => k === ' ')).toHaveLength(1);
    expect(kids.filter((k) => k === '')).toHaveLength(1);
  });
});
