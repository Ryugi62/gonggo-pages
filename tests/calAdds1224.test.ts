import { describe, it, expect } from 'vitest';
import { countCalAdds } from '../src/application/visitCount.ts';

// SPEC §72 AC-72-6 — 캘린더에 담기를 누른 수
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';
const line = (ip: string, slug: string, o: { ref?: string; ua?: string; t?: string } = {}) => `${o.t ?? '2026-12-24T05:25:48+00:00'} ${ip} "GET /intent/cal/add/${slug} HTTP/1.1" 204 "https://gonggo.oaksoo.com/g/${slug}/${o.ref ?? ''}" "${o.ua ?? UA}"`;
const opt = { since: '2026-12-24', selfIps: ['9.9.9.9'], host: 'gonggo.oaksoo.com', origin: 'https://gonggo.oaksoo.com' } as any;

describe('캘린더 누른 수', () => {
  it('사람과 공고를 따로 세고, 같은 공고를 같은 날 두 번 누른 것은 1', () => {
    expect(countCalAdds([line('1.1.1.1', 'a-1'), line('1.1.1.1', 'a-1'), line('1.1.1.1', 'b-2'), line('2.2.2.2', 'a-1')].join('\n'), opt)).toEqual({ people: 2, adds: 3 });
  });
  it('우리 주소, 시험 표식, 로봇, 기준일 앞은 뺀다', () => {
    expect(countCalAdds([line('9.9.9.9', 'a-1'), line('3.3.3.3', 'a-1', { ref: '?from=share&gk_test=1' }), line('3.3.3.3', 'b-2'), line('4.4.4.4', 'a-1', { ua: 'Googlebot/2.1' }), line('5.5.5.5', 'a-1', { t: '2026-12-23T05:00:00+00:00' })].join('\n'), opt)).toEqual({ people: 0, adds: 0 });
  });
});
