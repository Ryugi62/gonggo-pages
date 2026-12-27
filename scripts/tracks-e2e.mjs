// SPEC §70 눌러 보기 — 부문별 마감 공고의 마감 줄·목록·일정 파일, 그리고 날이 지난 뒤 다음 부문으로 바뀌는지 본다.
// 사용: node scripts/tracks-e2e.mjs <주소> [사진 폴더]
import { chromium, webkit } from 'playwright-core';
import { readFileSync } from 'node:fs';

const base = (process.argv[2] ?? 'http://127.0.0.1:18091').replace(/\/$/, ''), shots = process.argv[3];
const L = new Map(JSON.parse(readFileSync('data/listings.json', 'utf8')).listings.map((l) => [l.url, l.slug]));
const rows = readFileSync('data/deadline-tracks.jsonl', 'utf8').trim().split('\n').map((s) => JSON.parse(s)).map((r) => ({ ...r, slug: L.get(r.url) }));
const kst = (d, hm) => new Date(`${d}T${hm}:00+09:00`), today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul' }).format(new Date());
const next = (d) => new Date(Date.parse(`${d}T00:00:00Z`) + 864e5).toISOString().slice(0, 10);
const dday = (d, t) => { const n = (Date.parse(d) - Date.parse(t)) / 864e5; return n ? `D-${n}` : 'D-day'; };
const ko = (d) => `${d.slice(0, 4) === today.slice(0, 4) ? '' : `${+d.slice(0, 4)}년 `}${+d.slice(5, 7)}월 ${+d.slice(8)}일`; // 올해는 연도를 안 적는다
let bad = 0, n = 0;
const ok = (name, v, got = '') => { n++; if (!v) { bad++; console.log(`안 됨 · ${name} · ${got}`); } };
await Promise.all([['폰', webkit, 390], ['PC', chromium, 1280]].map(async ([kind, engine, width]) => {
  const browser = await engine.launch(kind === 'PC' && process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  for (const scheme of ['light', 'dark']) {
    const ctx = await browser.newContext({ viewport: { width, height: 800 }, colorScheme: scheme, acceptDownloads: true, extraHTTPHeaders: { 'x-gk-test': '1' } });
    const page = await ctx.newPage(), errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const line = () => page.locator('[data-tracks]:not([data-row-deadline])').first().innerText().then((x) => x.replace(/\u2060/g, '').replace(/\u00a0/g, ' '));
    for (const r of rows) {
      const left = r.tracks.filter((t) => t.deadline >= today);
      // 지금, 그리고 앞 부문이 끝난 다음 날마다
      for (const [i, t] of left.entries()) {
        const day = i ? next(left[i - 1].deadline) : today;
        if (i) await page.clock.setFixedTime(kst(day, '09:00')); else await page.clock.setFixedTime(kst(today, '09:00'));
        await page.goto(`${base}/g/${r.slug}/`);
        const s = await line();
        ok(`${kind} ${scheme} ${r.slug} ${day}`, s.includes(`${t.label} ${ko(t.deadline)}`) && s.includes(dday(t.deadline, day)), s);
        ok(`${kind} ${scheme} ${r.slug} 옆으로 안 넘침`, await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (shots && i < 2) await page.screenshot({ path: `${shots}/${kind}-${scheme}-${r.slug}-${i}.png` });
      }
      await page.clock.setFixedTime(kst(today, '09:00'));
      await page.goto(`${base}/g/${r.slug}/`);
      const [file] = await Promise.all([page.waitForEvent('download', { timeout: 8000 }).catch(() => null), page.locator('#cal-add').click().then(() => page.locator('.cal-pick [data-cal=file]').click())]);
      const text = file ? readFileSync(await file.path(), 'utf8') : '';
      ok(`${kind} ${r.slug} 일정 파일`, left.every((t) => text.includes(`DATE:${t.deadline.replace(/-/g, '')}`)) && text.split('BEGIN:VEVENT').length - 1 === left.length, text.slice(0, 80));
    }
    // 목록: 행의 남은 날도 같은 날을 따르고, 지나면 다음 부문으로 바뀐다
    for (const r of rows) {
      const left = r.tracks.filter((t) => t.deadline >= today);
      for (const [day, t] of [[today, left[0]], [next(left[0].deadline), left[1]]]) {
        if (!t) continue; // 남은 부문이 하나면 다음 부문이 없다
        await page.clock.setFixedTime(kst(day, '09:00'));
        await page.goto(`${base}/c/contest/`);
        const row = page.locator(`a[href^="/g/${r.slug}/"]`).first();
        if (!(await row.count())) continue;
        const s = await row.evaluate((e) => (e.closest('[data-row-deadline]') ?? e).textContent.replace(/\u2060/g, '').replace(/\u00a0/g, ' '));
        ok(`${kind} 목록 ${r.slug} ${day}`, s.includes(dday(t.deadline, day)), s);
        if (shots && r === rows[0]) { await row.scrollIntoViewIfNeeded().catch(() => {}); await page.screenshot({ path: `${shots}/${kind}-${scheme}-목록-${day}.png` }); }
      }
    }
    ok(`${kind} ${scheme} 오류 없음`, !errors.length, errors.join(' | '));
    await ctx.close();
  }
  await browser.close();
}));
console.log(`확인 ${n} · 안 됨 ${bad}`);
process.exit(bad ? 1 : 0);
