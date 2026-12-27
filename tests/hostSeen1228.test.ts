// SPEC §98 AC-98-14 — 회차가 못 연 글 가운데 맥이 닷새 안에 읽은 것만 읽은 것으로 센다
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { macRead } from '../scripts/host-seen.ts';

test('닷새까지만, 기록이 없거나 앞날이면 아님', () => {
  expect(macRead('2026-12-28', '2026-12-28')).toBe(true);
  expect(macRead('2026-12-28', '2027-01-02')).toBe(true);
  expect(macRead('2026-12-28', '2027-01-03')).toBe(false);
  expect(macRead(undefined, '2026-12-28')).toBe(false);
  expect(macRead('엉뚱', '2026-12-28')).toBe(false);
  expect(macRead('2026-12-29', '2026-12-28')).toBe(false);
});
test('회차는 맥 기록을 읽기만 한다', () => {
  expect(readFileSync('.github/workflows/daily.yml', 'utf8')).not.toMatch(/SEEN=1|host-seen/);
});
