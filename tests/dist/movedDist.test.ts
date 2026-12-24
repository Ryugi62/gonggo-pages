import { siteData } from './_data.ts';
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { alarmDays, calendarChoice } from '../../src/domain/ics.ts';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen } from '../../src/domain/freshness.ts';
import { tracksLeft, type DeadlineTrack } from '../../src/domain/tracks.ts';

// SPEC §69 — 완성본에서 본다
const moved = JSON.parse(readFileSync('data/moved.json', 'utf8')) as Record<string, { to: string }>;
const L = siteData().listings as { slug: string; deadline: string | null; tracks?: DeadlineTrack[] }[];
describe('§69 완성본', () => {
  it('옛 쪽은 없고 남은 쪽은 있다', () => {
    for (const [a, m] of Object.entries(moved)) { expect(existsSync(`dist/g/${a}`), a).toBe(false); expect(existsSync(`dist/g/${m.to}/index.html`), a).toBe(true); }
    expect(Object.keys(JSON.parse(readFileSync('dist/app-data/moved.json', 'utf8')))).toHaveLength(Object.keys(moved).length);
  });
  it('파일의 알림 = 화면의 알림 글(창을 여는 날마다 받는 파일이 다르다, §72)', () => {
    const T = buildDay(); // §70 부문별 마감이면 남은 부문마다 알림이 있고, 화면 글은 지금 부문의 것이다
    let seen = 0;
    for (const l of L) if (l.deadline) {
      const ts = l.tracks, days = alarmDays(l.deadline, T);
      const all = ts ? tracksLeft(ts, T).flatMap((t) => alarmDays(t.deadline, T)) : days, ics = readFileSync(`dist/cal/g/${l.slug}.ics`, 'utf8');
      expect([...ics.matchAll(/TRIGGER:(\S+)/g)].map((m) => m[1]), l.slug).toEqual(all.map((n) => (n === 7 ? '-P6DT15H' : '-PT15H')));
      const cal = readFileSync(`dist/g/${l.slug}/index.html`, 'utf8').match(/id="cal-add" data-cal="([^"]*)"/)?.[1];
      if (cal) { seen++; const { days: from } = JSON.parse(cal.replace(/&quot;/g, '"').replace(/&#34;/g, '"')) as { days: string[] };
        for (const d of from) {
          const c = calendarChoice({ ...l, name: 'x', url: 'https://x' } as never, from, d)!;
          const own = [...readFileSync(`dist${c.file}`, 'utf8').matchAll(/TRIGGER:(\S+)/g)].length;
          if (!ts) expect(c.fileNote.includes('7일 전과') ? 2 : c.fileNote.includes('하루 전') ? 1 : 0, `${l.slug} ${d}`).toBe(own); else expect(own > 0, l.slug).toBe(c.fileNote.includes('알려'));
        } }
    }
    expect(seen).toBe(L.filter((l) => l.deadline && isOpen(l as never, T, buildTime())).length); // 마감일이 있는 열린 공고 전부에 단추가 있다
  }, 60_000);
});
