import { it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

// SPEC §101 — 지은 판의 상세, 읽는 법, 일정 파일 전체. 자료 칸("deadlineTime":"00:00")은 두고 글만 본다. 공고 원문의 접수 시작 00:00은 주최가 쓴 글이라 둔다
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : /\.(html|ics)$/.test(e.name) ? [`${d}/${e.name}`] : []));
it('마감 글 뒤에 00:00이 없다', () => {
  const files = [...walk('dist/g'), ...walk('dist/cal')];
  expect(files.length).toBeGreaterThan(6000);
  const LATE = /마감(?:은|하는)? [^·"~∼\n]{0,40}(?<![T"\d:])00:00(?!:)|SUMMARY:\[마감\][^\r\n]* 00:00|00%3A00/;
  const bad = files.filter((f) => LATE.test(readFileSync(f, 'utf8').replace(/\r\n /g, '').replace(/<\/?(?:nobr|span)[^>]*>/g, '')));
  expect(bad.slice(0, 10)).toEqual([]);
});
