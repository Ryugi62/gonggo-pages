import { describe, it, expect } from 'vitest';
import { readBodies } from '../src/adapters/bodyStore.ts';
// SPEC §115 AC-115-8 — 다른 사이트 글로 채운 공고도 내는 돈은 빠뜨리지 않는다. 공고가 끝나 글이 지워지면 건너뛴다
const FEES: [string, string[]][] = [
  ['https://www.allforyoung.com/posts/91783', ['80만 원', '익월부터 10만 원', '별도의 기준', '3월 15일 ~ 11월 12일']],
  ['https://allforyoung.com/posts/91099', ['자가부담금 (1회 납부) 500,000원']],
  ['https://allforyoung.com/posts/91138', ['36만원', '5만원 예상']],
  ['https://linkareer.com/activity/370294', ['참가비 입금 안내']],
];
describe('내는 돈', () => {
  const bodies = readBodies();
  it.each(FEES)('%s', (url, words) => { const b = bodies.get(url); if (b) for (const w of words) expect(b.lines.join('\n')).toContain(w); });
});
