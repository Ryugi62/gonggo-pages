import { siteData } from './_data.ts';
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { alarmDays, alarmNote } from '../../src/domain/ics.ts';
import { buildDay } from '../../src/infrastructure/config.ts';
import { tracksLeft, type DeadlineTrack } from '../../src/domain/tracks.ts';

// SPEC §69 — 완성본에서 본다
const moved = JSON.parse(readFileSync('data/moved.json', 'utf8')) as Record<string, { to: string }>;
const L = siteData().listings as { slug: string; deadline: string | null; tracks?: DeadlineTrack[] }[];
describe('§69 완성본', () => {
  it('옛 쪽은 없고 남은 쪽은 있다', () => {
    for (const [a, m] of Object.entries(moved)) { expect(existsSync(`dist/g/${a}`), a).toBe(false); expect(existsSync(`dist/g/${m.to}/index.html`), a).toBe(true); }
    expect(Object.keys(JSON.parse(readFileSync('dist/app-data/moved.json', 'utf8')))).toHaveLength(Object.keys(moved).length);
  });
  it('파일의 알림 = 화면의 알림 글, 상세의 캘린더 줄은 누른 것을 센다', () => {
    const T = buildDay(); // §70 부문별 마감이면 남은 부문마다 알림이 있고, 화면 글은 지금 부문의 것이다
    let seen = 0;
    for (const l of L) if (l.deadline) {
      const ts = l.tracks, days = alarmDays(l.deadline, T);
      const all = ts ? tracksLeft(ts, T).flatMap((t) => alarmDays(t.deadline, T)) : days, ics = readFileSync(`dist/cal/g/${l.slug}.ics`, 'utf8');
      expect([...ics.matchAll(/TRIGGER:(\S+)/g)].map((m) => m[1]), l.slug).toEqual(all.map((n) => (n === 7 ? '-P6DT15H' : '-PT15H')));
      const row = readFileSync(`dist/g/${l.slug}/index.html`, 'utf8').match(/<a [^>]*data-act="ics"[^>]*>.*?<\/a>/)?.[0];
      if (row) { seen++; expect(row, l.slug).toContain(alarmNote(days)); expect(row, l.slug).toContain(`data-intent="/intent/cal/add/${l.slug}"`); }
    }
    expect(seen).toBeGreaterThan(500);
  }, 60_000);
});
