import { siteData } from './_data.ts';
import { describe, it, expect } from 'vitest';
import { onScreen } from './_screen.ts';
import { dedupeSameTitle } from '../../src/domain/topic.ts';
import { listRows } from '@gonggokok/core';
import { withoutAnyoneForYouth } from '../../src/application/listClean.ts';
import { withFreshmanTag } from '../../src/domain/eligibility.ts';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen as isOpenAt } from '../../src/domain/freshness.ts';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { findForbidden } from '../../src/domain/privacy.ts';
import { buildCalendarFeeds } from '../../src/application/calendarFeeds.ts';
import { tracksLeft } from '../../src/domain/tracks.ts';
import { SITE_URL } from '../../src/infrastructure/config.ts';
const feedOpts = { site: SITE_URL.replace(/\/$/, '') };

// SPEC §11 마감 캘린더 루프 — 빌드 산출물 검사(AC-22·23, C1~C4·C6)
const data = siteData();
const listings = onScreen(data.listings).map((l) => withFreshmanTag(l)); // 사이트 적재와 같은 변환(신입생 입구, data.ts)
const dated = listings.filter((l) => l.deadline && isOpenAt(l as any, buildDay(), buildTime())); // 마감된 상세는 캘린더 숨김(SPEC §31)
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const icsFiles = walk('dist/cal').filter((f) => f.endsWith('.ics'));
const unfold = (s: string) => s.replace(/\r\n /g, '');
const bytes = (s: string) => Buffer.byteLength(s, 'utf8');

describe('C1 상세 페이지 캘린더 추가', () => {
  it('마감일 있는 공고 100%에 구글 템플릿 링크·.ics 파일', () => {
    let ok = 0;
    // SPEC §32: 캘린더 링크는 읽는 법 화면 맨 아래 묶음 — 읽는 법 화면이 없는 공고(장학·오디션)는 .ics 파일만 있다
    for (const l of dated) {
      const rp = `dist/g/${l.slug}/read/index.html`;
      if (!existsSync(rp)) { if (existsSync(`dist/cal/g/${l.slug}.ics`)) ok++; continue; }
      const page = readFileSync(rp, 'utf8');
      const d = l.deadline.replace(/-/g, '');
      if (page.includes('calendar.google.com/calendar/render?action=TEMPLATE') && page.includes(`dates=${d}%2F`) && page.includes(`/cal/g/${l.slug}.ics`) && existsSync(`dist/cal/g/${l.slug}.ics`)) ok++;
    }
    expect(ok).toBe(dated.length);
  });
  it('상시 공고 페이지엔 없다', () => {
    for (const l of listings.filter((x) => !x.deadline)) {
      expect(readFileSync(`dist/g/${l.slug}/index.html`, 'utf8')).not.toContain('캘린더에');
    }
  });
});

describe('C2 구독 피드', () => {
  const feeds = buildCalendarFeeds(listRows(dedupeSameTitle(listings.map(withoutAnyoneForYouth).filter((l) => isOpenAt(l as any, buildDay(), buildTime()))) as any, buildDay()) as any, buildDay(), feedOpts);   // 12/07 재검수: 공개 목록은 시험·퀴즈 제외 + 같은 대회 하나(data.ts와 같은 식) // §37: 공개 목록은 중복 한 줄
  it('피드마다 VEVENT 수 = 목록 공고의 남은 부문 수, ≤1MB', () => {
    expect(feeds.length).toBeGreaterThan(0);
    for (const f of feeds) {
      const s = readFileSync(`dist/cal/${f.slug}.ics`, 'utf8');
      expect((s.match(/BEGIN:VEVENT/g) ?? []).length, f.slug).toBe(f.items.reduce((n: number, l: any) => n + (l.tracks ? tracksLeft(l.tracks, buildDay()).length : 1), 0)); // §70 부문마다 하나
      expect(bytes(s), f.slug).toBeLessThanOrEqual(1024 * 1024);
    }
  });
  it('홈·분류·태그·이번 주에 구독 상자', () => {
    expect(readFileSync('dist/week/index.html', 'utf8')).toContain('/intent/cal/sub/all'); // §37 AC-161: 전체 구독은 홈이 아니라 /week/ 접힘
    for (const f of feeds.filter((x) => x.slug !== 'all')) {
      const p = f.slug === 'founder-week' ? 'dist/week/index.html' : existsSync(`dist/c/${f.slug}/cal/index.html`) ? `dist/c/${f.slug}/cal/index.html` : existsSync(`dist/t/${f.slug}/cal/index.html`) ? `dist/t/${f.slug}/cal/index.html` : // §44 AC-195 분류 구독은 /c/<분류>/cal/ · 대상 구독은 /t/<대상>/cal/(12/15 6차 검수)
        existsSync(`dist/c/${f.slug}/index.html`) ? `dist/c/${f.slug}/index.html` : `dist/t/${f.slug}/index.html`;
      const page = readFileSync(p, 'utf8');
      expect(page, p).toContain(`/intent/cal/sub/${f.slug}`);
      expect(page, p).toContain('calendar.google.com/calendar/r?cid=webcal');
    }
  });
});

describe('C3·C4·C6 모든 .ics', () => {
  it('CRLF·≤75옥텟·UID 고유·상세 링크 ?from=cal·금지 토큰 0', () => {
    expect(icsFiles.filter((f) => !/\.\d{8}\.ics$|cal\/(contest|support)-/.test(f)).length /* 며칠 뒤에 쓸 파일(§72)과 분야 묶음은 따로 센다 */).toBe(listings.filter((l) => l.deadline).length /* 마감 뒤에도 옛 .ics 주소 유지 */ + buildCalendarFeeds(listings.filter((l) => isOpenAt(l as any, buildDay(), buildTime())), buildDay(), feedOpts).length);
    for (const f of icsFiles) {
      const s = readFileSync(f, 'utf8');
      expect(s.replace(/\r\n/g, ''), f).not.toMatch(/[\r\n]/);
      for (const line of s.split('\r\n')) expect(bytes(line), f).toBeLessThanOrEqual(75);
      const u = unfold(s);
      const uids = u.match(/^UID:.*$/gm) ?? [];
      expect(new Set(uids).size, f).toBe(uids.length);
      const ev = (u.match(/BEGIN:VEVENT/g) ?? []).length;
      expect((u.match(/^URL:https:\/\/[^\r]+\/g\/[a-z0-9-]+\/\?from=cal\r?$/gm) ?? []).length, f).toBe(ev);
      expect(findForbidden(u), f).toEqual([]);
    }
  }, 60_000); // .ics 1,600여 개 전수 — 다른 산출물 테스트와 병렬이면 5초를 넘는다(2026-10-06 6.2s 관측)
  it('sitemap엔 .ics 없음', () => {
    expect(readFileSync('dist/sitemap.xml', 'utf8')).not.toContain('.ics');
  });
});
