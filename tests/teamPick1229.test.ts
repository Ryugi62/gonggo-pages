import { describe, expect, it } from 'vitest';
import { daysTo, isTeamPick, leadPicks, pickOrder, type TeamEvent } from '../src/domain/teamPick.ts';

const ev = (slug: string, topic: number, deadline: string | null, name = '공모전 ' + slug): TeamEvent => ({ slug, name, org: '주최', deadline, time: null, topic, prize: null, pick: true });
describe('§125 고를 대회', () => {
  it('색 칸 넷은 주제가 서로 다르고, 주제가 모자라면 같은 주제로 채운다', () => {
    const rows = [ev('a', 1, '2027-01-10'), ev('b', 1, '2027-01-11'), ev('c', 2, '2027-01-12'), ev('d', 3, '2027-01-13'), ev('e', 4, '2027-01-14')];
    expect(leadPicks(rows, 4).map((e) => e.topic)).toEqual([1, 2, 3, 4]);
    expect(leadPicks(rows.slice(0, 2), 4)).toHaveLength(2);
  });
  it('차례: 이레 넘게 남은 것부터 마감 가까운 순', () => {
    expect(pickOrder([ev('soon', 1, '2026-12-31'), ev('far', 1, '2027-03-01'), ev('mid', 1, '2027-01-10')], '2026-12-29').map((e) => e.slug)[0]).toBe('mid');
    expect(daysTo('2027-01-01', '2026-12-29')).toBe(3);
  });
  it('인턴과 서포터즈는 팀으로 나가는 대회가 아니다', () => {
    const l = (name: string) => ({ name, category: '공모전' }) as never;
    expect(isTeamPick(l('2027 AI 해커톤'), '팀으로 참가할 수 있어요. 팀당 3명')).toBe(true);
    for (const n of ['마케팅 인턴 모집', '대학생 서포터즈 5기']) expect(isTeamPick(l(n), '팀으로 참가할 수 있어요. 팀당 3명')).toBe(false);
  });
});
