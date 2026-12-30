import { confirmedTerm, conflicts } from './deadline-conflict.ts';
// SPEC §65 — 마감이 먼 열린 공고의 원문을 받아 연도 오기를 찾고, 위비티(목록에 D-n만 있음)는 상세 접수기간과 맞춘다(수집 도구, 빌드·런타임 아님). 찾은 값은 data/deadline-fix.jsonl, 본 날은 data/deadline-check.json.
// 사이트끼리는 동시에, 한 사이트 안에서는 1초 1건. FAR_DAYS=0이면 열린 공고 전부, BUDGET_S로 시간 제한.
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { exportPublicListings } from '../src/application/exportPublicListings.ts';
import { deadlineTargets, saysMidnight } from '../src/application/deadlineFix.ts';
import { readSourceRows } from '../src/adapters/jsonlSourceReader.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { fillFetchUrl, textOf } from '../src/domain/fillExtract.ts';
import { devpostEnd, postedDate, termTime, unstopRegnEnd, wevityTerm, yearSlip } from '../src/domain/deadlineYear.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';
import { siteGap } from './site-gap.ts';
import { untimedKstartup } from './kstartup-time.ts';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const FIX = 'data/deadline-fix.jsonl', SEEN = 'data/deadline-check.json', CACHE = '.cache/deadline';
const source = process.env.OPPS_PATH ?? join(homedir(), 'jarvis/_system/data/opportunities.jsonl');
const today = process.env.TODAY ?? todayKst();
const farDays = Number(process.env.FAR_DAYS ?? '150');
const budgetMs = Number(process.env.BUDGET_S ?? '0') * 1000;
const started = Date.now();

mkdirSync(CACHE, { recursive: true });
const recent = new Date(Date.parse(`${today}T00:00:00Z`) - 14 * 86_400_000).toISOString().slice(0, 10);
const seen: Record<string, string> = Object.fromEntries(Object.entries<string>(existsSync(SEEN) ? JSON.parse(readFileSync(SEEN, 'utf8')) : {}).filter(([, d]) => d > recent));
const known = readDeadlineFixes(FIX);
const fresh = existsSync(source) ? exportPublicListings(readSourceRows(source), today).listings : [];
const published = existsSync(LISTINGS_PATH) ? readListings(LISTINGS_PATH).listings : [];
const far = deadlineTargets(fresh, published, today, farDays, new Set(Object.keys(seen)));
const different = conflicts([...fresh, ...published].filter(l => l.deadline && l.deadline >= today));
const extra = [...new Map([...published, ...fresh].filter(l => different.has(l.url) && l.deadline && l.deadline >= today && !known.has(l.url)).map(l => [l.url, l] as const)).values()];
const targets = [...extra, ...far.filter(l => !extra.some(x => x.url === l.url)), ...untimedKstartup(fresh, published, today, new Set([...extra, ...far].map((l) => l.url)))]; // SPEC §97

const save = (l: (typeof targets)[number], hit: { deadline: string; quote: string; time?: string }) => {
  console.log(`마감 바로잡음 ${l.deadline} → ${hit.deadline} · ${l.name} · 「${hit.quote}」 · ${l.url}`);
  const old = known.get(l.url), auto = (q?: string) => !!q?.startsWith('registration ends');
  const moved = auto(old?.quote) && auto(hit.quote) && old!.deadline !== hit.deadline; // 주최가 신청 칸을 옮긴 것. 글을 읽고 정한 고침은 그대로 둔다
  if (old?.reported !== l.deadline || moved) appendFileSync(FIX, `${JSON.stringify({ url: l.url, reported: l.deadline, deadline: hit.deadline, quote: hit.quote, checkedAt: today, ...(hit.time ? { time: hit.time } : {}) })}\n`);
};
// devpost는 상세가 자동 접속을 막아(403) 공개 목록 API의 제출 기간으로 맞춘다. 목록에 없는 대회는 지워졌거나 주소가 바뀐 것 — 이름만 알린다
const isDevpost = (u: string) => /^https?:\/\/[^/]+\.devpost\.com\//.test(u), slim = (u: string) => u.replace(/[/?#]*$/, '').toLowerCase();
const devpost = targets.filter((t) => isDevpost(t.url));
if (devpost.length) {
  const period = new Map<string, string>();
  let whole = true;
  for (const state of ['open', 'upcoming']) for (let pg = 1; pg <= 30; pg++) {
    const r = await fetch(`https://devpost.com/api/hackathons?status[]=${state}&page=${pg}`, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(20000) }).then((x) => (x.ok ? x.json() : null)).catch(() => null) as { hackathons?: { url: string; submission_period_dates: string }[] } | null;
    if (!r?.hackathons) { whole = false; break; }
    if (!r.hackathons.length) break;
    for (const h of r.hackathons) period.set(slim(h.url), h.submission_period_dates);
    await new Promise((ok) => setTimeout(ok, 500));
  }
  let slip = 0; const missing: string[] = [];
  for (const l of devpost) {
    const p = period.get(slim(l.url));
    if (!p) { missing.push(l.url); continue; }
    seen[l.url] = today;
    const hit = devpostEnd(l.url, l.deadline!, p);
    if (hit) { slip++; save(l, hit); }
  }
  console.log(`devpost 대상 ${devpost.length} · 바로잡음 ${slip} · 목록에 없음 ${missing.length}${whole ? '' : ' (목록을 다 못 받음)'}`, missing);
}
const gone: string[] = [];
const bySite = new Map<string, typeof targets>();
for (const t of targets) { if (isDevpost(t.url)) continue; const h = new URL(t.url).host; bySite.set(h, [...(bySite.get(h) ?? []), t]); }
/** 상세가 JSON 안에 든 마크업까지 한 줄 글자로 */
const plain = (raw: string) => textOf(raw.replace(/\\u003c/gi, '<').replace(/\\u003e/gi, '>').replace(/\\"/g, '"').replace(/\\[nrt]/g, ' ').replace(/&amp;/g, '&'));
const stat: Record<string, { target: number; read: number; slip: number; fail: number }> = {};
await Promise.all([...bySite].map(async ([host, list]) => {
  const s = (stat[host] = { target: list.length, read: 0, slip: 0, fail: 0 });
  let streak = 0;
  for (const l of list) {
    if ((budgetMs && Date.now() - started > budgetMs) || streak >= 10) break;
    const file = join(CACHE, `${createHash('sha1').update(l.url).digest('hex')}.html`);
    let html = existsSync(file) && Date.now() - statSync(file).mtimeMs < 86_400_000 ? readFileSync(file, 'utf8') : null; // 하루 지난 사본은 다시 받는다
    if (html === null && process.env.CACHE_ONLY === '1') { // 받아 둔 원문만 다시 대조(읽는 규칙이 바뀌었을 때)
      const old = ['deadline', 'fill', 'orig'].map((d) => file.replace(CACHE, join('.cache', d))).find(existsSync);
      if (!old) continue;
      html = readFileSync(old, 'utf8');
    }
    if (html === null) {
      const at = Date.now();
      try {
        const unstop = host === 'unstop.com';
        const res = await fetch((unstop && fillFetchUrl('unstop', l.url)) || l.url, { headers: { 'user-agent': UA, 'accept-language': 'ko,en;q=0.8', ...(unstop ? { accept: 'application/json' } : {}) }, signal: AbortSignal.timeout(20000) });
        if (res.ok) { html = await res.text(); writeFileSync(file, html); }
        else if (res.status === 404 || res.status === 410) { gone.push(l.url); s.fail++; await new Promise((r) => setTimeout(r, 1100)); continue; } // 원문이 지워진 공고 — 사이트가 막힌 것이 아니다
      } catch { /* 못 받은 곳은 다음 회차에 다시 */ }
      await new Promise((r) => setTimeout(r, Math.max(0, siteGap(l.url) - (Date.now() - at))));
    }
    if (html === null) { s.fail++; streak++; continue; }
    streak = 0; s.read++; seen[l.url] = today;
    const text = plain(html);
    const hit = (!known.has(l.url) ? confirmedTerm(different.get(l.url), text) : null) ?? yearSlip(l.deadline!, text, { today, posted: postedDate(l.url, html) }) ?? wevityTerm(l.url, l.deadline!, text) ?? unstopRegnEnd(l.url, l.deadline!, html);
    if (!hit) {
      const read = host === 'unstop.com' ? null : termTime(l.deadline!, text); // 접수 기간 줄의 시각
      const t = read && (read.time === '23:59' ? saysMidnight(read.quote) : read.time !== l.deadlineTime) && (!l.deadlineTime || ['00:00', '23:59'].includes(l.deadlineTime)) ? read : null; // 모음 사이트는 시각을 모르면 23:59로 적는다
      if (t && (known.get(l.url)?.time !== t.time || (t.time === '23:59' && !saysMidnight(known.get(l.url)!.quote)))) { console.log(`마감 시각 ${l.deadline} ${t.time} · ${l.name} · 「${t.quote}」`); appendFileSync(FIX, `${JSON.stringify({ url: l.url, reported: l.deadline, deadline: l.deadline, quote: t.quote, checkedAt: today, time: t.time })}\n`); }
      continue;
    }
    s.slip++;
    save(l, hit);
  }
}));
writeFileSync(SEEN, `${JSON.stringify(seen)}\n`);
const sum = (k: 'target' | 'read' | 'slip' | 'fail') => Object.values(stat).reduce((a, x) => a + x[k], 0);
console.log('사이트별', stat);
console.log(`합계 대상 ${sum('target')} · 원문 읽음 ${sum('read')} · 바로잡음 ${sum('slip')} · 못 받음 ${sum('fail')}`);
if (gone.length) console.log(`원문이 지워짐 ${gone.length} — 확인하고 data/takedown.json에`, gone);
