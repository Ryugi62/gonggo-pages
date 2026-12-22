// SPEC §65 — 마감이 먼 열린 공고의 원문을 받아 연도 오기를 찾고, 위비티(목록에 D-n만 있음)는 상세 접수기간과 맞춘다(수집 도구, 빌드·런타임 아님). 찾은 값은 data/deadline-fix.jsonl, 본 날은 data/deadline-check.json.
// 사이트끼리는 동시에, 한 사이트 안에서는 1초 1건. FAR_DAYS=0이면 열린 공고 전부, BUDGET_S로 시간 제한.
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { exportPublicListings } from '../src/application/exportPublicListings.ts';
import { deadlineTargets } from '../src/application/deadlineFix.ts';
import { readSourceRows } from '../src/adapters/jsonlSourceReader.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { fillFetchUrl, textOf } from '../src/domain/fillExtract.ts';
import { postedDate, unstopRegnEnd, wevityTerm, yearSlip } from '../src/domain/deadlineYear.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';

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
const targets = deadlineTargets(fresh, published, today, farDays, new Set(Object.keys(seen)));

const bySite = new Map<string, typeof targets>();
for (const t of targets) { const h = new URL(t.url).host; bySite.set(h, [...(bySite.get(h) ?? []), t]); }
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
    if (html === null && process.env.CACHE_ONLY === '1') continue; // 받아 둔 원문만 다시 대조
    if (html === null) {
      const at = Date.now();
      try {
        const unstop = host === 'unstop.com';
        const res = await fetch((unstop && fillFetchUrl('unstop', l.url)) || l.url, { headers: { 'user-agent': UA, 'accept-language': 'ko,en;q=0.8', ...(unstop ? { accept: 'application/json' } : {}) }, signal: AbortSignal.timeout(20000) });
        if (res.ok) { html = await res.text(); writeFileSync(file, html); }
      } catch { /* 못 받은 곳은 다음 회차에 다시 */ }
      await new Promise((r) => setTimeout(r, Math.max(0, 1100 - (Date.now() - at))));
    }
    if (html === null) { s.fail++; streak++; continue; }
    streak = 0; s.read++; seen[l.url] = today;
    const text = plain(html);
    const hit = yearSlip(l.deadline!, text, { today, posted: postedDate(l.url, html) }) ?? wevityTerm(l.url, l.deadline!, text) ?? unstopRegnEnd(l.url, l.deadline!, html);
    if (!hit) continue;
    s.slip++;
    console.log(`마감 바로잡음 ${l.deadline} → ${hit.deadline} · ${l.name} · 「${hit.quote}」 · ${l.url}`);
    if (known.get(l.url)?.reported !== l.deadline) appendFileSync(FIX, `${JSON.stringify({ url: l.url, reported: l.deadline, deadline: hit.deadline, quote: hit.quote, checkedAt: today })}\n`);
  }
}));
writeFileSync(SEEN, `${JSON.stringify(seen)}\n`);
const sum = (k: 'target' | 'read' | 'slip' | 'fail') => Object.values(stat).reduce((a, x) => a + x[k], 0);
console.log('사이트별', stat);
console.log(`합계 대상 ${sum('target')} · 원문 읽음 ${sum('read')} · 바로잡음 ${sum('slip')} · 못 받음 ${sum('fail')}`);
