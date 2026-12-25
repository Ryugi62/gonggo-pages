// SPEC §82 — 기업마당이 일찍 닫은 공고를 찾아 data/deadline-fix.jsonl에 적는다(수집 도구, 빌드·런타임 아님).
// 열린 공고 목록을 끝까지 읽어(한 쪽 15건, 4초에 한 건) 거기 없는 우리 열린 공고만 상세를 열고, 「조기마감 사유」 칸이 있을 때만 닫는다. 목록에 없다는 것만으로는 닫지 않는다.
// 수집기가 오늘 끝까지 읽어 둔 목록(.cache/bizinfo-open.json)이 있으면 그것을 쓰고 목록은 다시 묻지 않는다.
// SAVED=폴더 면 받아 둔 상세(<slug>.html)를 모두 읽는다(사이트에 묻지 않음).
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { notInList } from '../src/application/deadlineFix.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { closedEarly, noticeIds } from '../src/domain/closedEarly.ts';
import { savedOpenIds } from './open-list.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';
import { siteGap } from './site-gap.ts';

const FIX = 'data/deadline-fix.jsonl', LIST = 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200View.do?rows=15&schEndAt=N&cpage=';
const today = process.env.TODAY ?? todayKst(), saved = process.env.SAVED;
const until = Date.now() + Number(process.env.BUDGET_S ?? '900') * 1000;
const rest = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function read(url: string): Promise<string | null> {
  for (const wait of [10_000, 30_000, 0]) {
    try {
      const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(25_000) });
      const t = r.ok ? await r.text() : null;
      await rest(siteGap(url));
      if (t !== null) return t;
    } catch { /* 쉬었다 다시 */ }
    if (wait) await rest(wait);
  }
  return null;
}

const { listings } = readListings(LISTINGS_PATH);
const OPEN = '.cache/bizinfo-open.json', had = existsSync(OPEN) ? savedOpenIds(readFileSync(OPEN, 'utf8'), today) : null;
const listed = had ?? new Set<string>();
let whole = !!saved || !!had;
for (let pg = 1; !saved && !had && pg <= 150 && Date.now() < until; pg++) {
  const html = await read(LIST + pg);
  if (html === null) break;
  const ids = noticeIds(html);
  if (!ids.length) { whole = pg > 1; break; }
  for (const id of ids) listed.add(id);
}
if (!whole) console.log(`::warning::기업마당 열린 목록을 끝까지 못 읽음(${listed.size}건) — 일찍 닫힌 공고는 다음 회차에 봐요`);
else {
  const known = readDeadlineFixes(FIX), targets = notInList(listings, listed, today);
  let seen = 0, closed = 0;
  for (const l of targets) {
    if (Date.now() > until) break;
    const file = saved && join(saved, `${l.slug}.html`);
    const html = file ? (existsSync(file) ? readFileSync(file, 'utf8') : null) : await read(l.url);
    if (html === null) continue;
    seen++;
    const quote = closedEarly(l.url, html);
    if (!quote || (known.get(l.url)?.closed && known.get(l.url)!.reported === l.deadline)) continue;
    closed++;
    console.log(`일찍 닫힘 · ${l.name} · 「${quote}」 · ${l.url}`);
    appendFileSync(FIX, `${JSON.stringify({ url: l.url, reported: l.deadline, deadline: null, quote, checkedAt: today, closed: true })}\n`);
  }
  console.log(`기업마당 열린 목록 ${listed.size} · 목록에 없는 우리 열린 공고 ${targets.length} · 원문 읽음 ${seen} · 일찍 닫힘 ${closed}`);
}
