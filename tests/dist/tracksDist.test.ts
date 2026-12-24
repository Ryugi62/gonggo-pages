// SPEC §70 — 부문마다 마감이 다른 공고의 완성본: 상세 마감 줄, 일정 파일, 추천 재료가 같은 마감을 말한다.
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { readDeadlineTracks } from '../../src/adapters/deadlineFixStore.ts';
import { readListings } from '../../src/adapters/listingWriter.ts';
import { currentTrack, tracksLeft } from '../../src/domain/tracks.ts';
import { isOpen } from '../../src/domain/freshness.ts';
import { formatDate } from '../../src/domain/format.ts';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';

const T = buildDay(), HM = buildTime();
const tracks = readDeadlineTracks();
const rows = readListings('data/listings.json').listings.filter((l) => tracks.has(l.url));

describe('부문별 마감 완성본', () => {
  it('상세·일정 파일·추천 재료가 지금 부문의 마감을 쓴다', () => {
    expect(rows.length).toBeGreaterThan(0);
    const pool = JSON.parse(readFileSync('dist/start/pool.json', 'utf8')) as unknown[][];
    for (const l of rows) {
      const ts = tracks.get(l.url)!, now = currentTrack(ts, T, HM);
      const html = readFileSync(`dist/g/${l.slug}/index.html`, 'utf8').replace(/\u2060/g, '').replace(/\u00a0/g, ' ');   // 날짜 묶는 글자(AC-71-7)는 빼고 견준다
      expect(html, l.slug).toContain(`${now.label} ${formatDate(now.deadline, T)}`);
      const ics = readFileSync(`dist/cal/g/${l.slug}.ics`, 'utf8');
      expect(ics.match(/DTSTART;VALUE=DATE:(\d+)/g), l.slug).toEqual(tracksLeft(ts, T).map((t) => `DTSTART;VALUE=DATE:${t.deadline.replace(/-/g, '')}`));
      const row = pool.find((r) => r[0] === l.slug);
      if (row) expect(row[3], l.slug).toBe(now.deadline);
      const app = `dist/app-data/g/${l.slug}.json`;
      if (isOpen({ deadline: now.deadline, deadlineTime: now.time, rolling: false }, T, HM) && existsSync(app)) expect(JSON.parse(readFileSync(app, 'utf8')).deadline, l.slug).toBe(now.deadline);
    }
  });
});
