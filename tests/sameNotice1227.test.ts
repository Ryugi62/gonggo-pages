import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

// SPEC §69 12/27 — 케이스타트업 수정공고와 기업마당 옛 공고, 새로 겹친 모음 사이트 글
type Row = { slug: string; url: string; deadline: string | null; deadlineTime: string | null };
const rows = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as Row[];
const by = new Map(rows.map((l) => [l.slug, l]));
const moved = JSON.parse(readFileSync('data/moved.json', 'utf8')) as Record<string, { to: string }>;
const fixes = readFileSync('data/deadline-fix.jsonl', 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as { url: string; deadline: string | null; time?: string });

describe('12/27 같은 공고', () => {
  const pairs: [string, string][] = [
    ['2027-f6cfc8f7', '2027-46b06768'], ['2027-43ef1d80', '2027-46b06768'], ['2026-iot-100194ea', 'kea-2026-iot-91a27f81'], ['g-ac37806f', 'g-76ea09fd'],
    ['g-2e17b099', 'announcement-on-the-call-for-applications-for-re-3f53036b'], ['2026-0fba96a7', '2026-e3fca0a7'],
    ['2026-8e7743a0', 'g-space-tips-2026-g-demoday-g-mentoring-day-8bb6d968'], ['2026-9977584e', '2026-d396e9c4'], ['2026-97737b41', '2026-1f3fcd97'],
    ['2027-11-aco-458d537b', '2027-11-aco-7679bfb1'], ['2027-06c22fef', '2027-5beb1beb'], ['4-4e360698', '4-79e4aad7'],
    ['1-x-ace-etf-02a1b3ef', '1-x-ace-etf-ace-ace-etf-bfbfa7f6'], ['ai-1-200-69a1f5d8', 'ai-f15b454a'], ['1-gsc-1f2d0003', '1-gsc-c694c0ed'], ['g-7cdff129', '2026-0dd4ef5c'],
    ['sampatti-2027-825e1c1a', 'sampatti-2027-4687be9a'], ['2027-7c7c98d4', '2027-dd7df6f5'], ['2026-ai-dde05815', 'ai-2026-ec4c33b8'],
  ];
  it.each(pairs)('%s의 옛 주소는 %s로 간다', (gone, keep) => {
    expect(by.has(gone)).toBe(false);
    expect(moved[gone]?.to).toBe(keep);
  });
  it('모두의 창업 멘토기관은 수정공고의 마감 1월 14일 16:00이다', () => {
    const l = by.get('2027-46b06768');
    if (l) expect([l.deadline, l.deadlineTime]).toEqual(['2027-01-14', '16:00']);
  });
  it('건설업과 모기업 안전보건 공고, 경남 정책자금 두 공고는 합치지 않는다', () => {
    for (const s of ['2027-cf55caba', '2027-a04f11b6', '2026-b763a77f', '2026-852cb494']) expect(moved[s]).toBeUndefined();
  });
  it('원문에서 일찍 끝난 케이스타트업 공고 넷은 원문의 끝난 날을 쓴다', () => {
    const want: Record<string, string> = { 179018: '2026-11-16 13:35', 178835: '2026-12-01 17:00', 178289: '2026-12-17 11:00', 179577: '2026-10-30 16:00' };
    for (const [n, t] of Object.entries(want)) {
      const f = fixes.find((x) => x.url.endsWith(`pbancSn=${n}`));
      expect(`${f?.deadline} ${f?.time}`).toBe(t);
    }
  });
});
