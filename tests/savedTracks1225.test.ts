// #1186 — 추천 자료(pool.json)에 없는 부문 공고를 저장하면 저장 목록도 상세와 같은 부문을 보인다. 첫 부문이 지나도 사라지지 않는다.
import { describe, it, expect } from 'vitest';
import { trackedRecover } from '../src/application/savedFlow.ts';

const yg = { slug: 'yg', name: '2027 YG AUDITION TOUR', category: '공모전', deadline: '2027-01-04', deadlineTime: '12:00', rolling: false, aiUse: 'UNSTATED', organizer: 'YG' };
const tracks = { yg: [['2027-01-04', '12:00', '대구·부산'], ['2027-01-11', '12:00', '대전·광주'], ['2027-01-18', '12:00', '서울']] };
const at = (kst: string) => new Date(new Date(`${kst}:00+09:00`).getTime());

describe('저장 목록의 부문 공고(추천 자료 밖)', () => {
  it('첫 부문 시각이 지나면 다음 부문으로 나온다', async () => {
    const recover = trackedRecover(async () => [yg], async () => tracks);
    const [r] = await recover(['yg'], [], at('2027-01-04T13:00'));
    expect(r).toMatchObject({ slug: 'yg', deadline: '2027-01-11', deadlineTime: '12:00', track: '대전·광주' });
    expect(r!.tracks).toHaveLength(3);
  });
  it('첫 부문 전에도 부문 이름을 안다', async () => {
    const recover = trackedRecover(async () => [yg], async () => tracks);
    const [r] = await recover(['yg'], [], at('2027-01-03T10:00'));
    expect(r).toMatchObject({ deadline: '2027-01-04', track: '대구·부산' });
  });
  it('부문 자료를 못 읽어도 목록은 그대로 나온다', async () => {
    const recover = trackedRecover(async () => [yg], async () => { throw Error('x'); });
    const [r] = await recover(['yg'], [], at('2027-01-03T10:00'));
    expect(r).toMatchObject({ deadline: '2027-01-04' });
    expect(r!.track).toBeUndefined();
  });
  it('모든 부문이 지나면 빠진다', async () => {
    const recover = trackedRecover(async () => [yg], async () => tracks);
    expect(await recover(['yg'], [], at('2027-01-18T12:01'))).toEqual([]);
  });
});
