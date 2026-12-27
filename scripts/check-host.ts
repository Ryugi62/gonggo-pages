// SPEC §98 — 열린 기업마당 상시 공고를 주최 쪽에서 다시 보고, 끝났으면 data/deadline-fix.jsonl에 적는다(수집 도구, 빌드·런타임 아님).
// 기업마당은 주최가 끝내도 예산 소진시까지로 열어 둔다. 주최 주소는 data/host-source.json에 모아 두고, 새로 들어온 것만 기업마당 상세를 연다(4초에 한 건).
// DRY=1 이면 적지 않고 말만 한다.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { request } from 'node:https';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';
import { decodePage, hostClosed, hostTargets, hostUrl, liveUrl, noticeId } from './host-closed-lib.ts';
import { siteGap } from './site-gap.ts';

const FIX = 'data/deadline-fix.jsonl', SRC = 'data/host-source.json', today = process.env.TODAY ?? todayKst();
const budget = Number(process.env.BUDGET_S ?? '400') * 1000, until = Date.now() + budget;
const srcUntil = Date.now() + budget / 3; // 새 주소 모으기가 시간을 다 쓰면 주최 쪽을 하나도 못 읽는다
const rest = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0 Safari/537.36', accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-language': 'ko-KR,ko;q=0.9' };
// 주최 일곱 곳은 인증서 사슬이 빠졌거나 기한이 지났다(브라우저는 채워서 연다). 공개된 글을 읽기만 하고 보내는 것이 없어 그때만 인증서 확인 없이 읽는다
const loose = (url: string, hop = 0): Promise<{ status: number; html: string; url: string } | null> => new Promise((ok) => {
  const q = request(url, { headers: UA, rejectUnauthorized: false, timeout: 20_000 }, (r) => {
    if (r.headers.location && hop < 4) { r.resume(); const to = new URL(r.headers.location, url).href; ok(to.startsWith('https:') ? loose(to, hop + 1) : null); return; }
    const parts: Buffer[] = [];
    r.on('data', (d: Buffer) => parts.push(d)).on('end', () => ok({ status: r.statusCode ?? 0, url, html: decodePage(new Uint8Array(Buffer.concat(parts))) })).on('error', () => ok(null));
  });
  q.on('timeout', () => q.destroy()).on('error', () => ok(null)).end();
});
async function page(url: string): Promise<{ status: number; html: string; url: string } | null> {
  try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20_000) });
    return { status: r.status, url: r.url, html: decodePage(new Uint8Array(await r.arrayBuffer())) };
  } catch (e) {
    return /CERT|LEAF_SIGNATURE|SELF_SIGNED/.test((e as { cause?: { code?: string } }).cause?.code ?? '') ? await loose(url) : null;
  } finally { await rest(siteGap(url)); }
}

const { listings } = readListings(LISTINGS_PATH), known = readDeadlineFixes(FIX);
const targets = hostTargets(listings, today).filter((l) => !known.get(l.url)?.closed);
const src: Record<string, string> = existsSync(SRC) ? JSON.parse(readFileSync(SRC, 'utf8')) : {};
let added = 0, badInRow = 0;
for (const l of targets) {
  const id = noticeId(l.url)!;
  if (src[id] !== undefined || Date.now() > srcUntil || badInRow >= 3) continue;
  const saved = `.cache/fill/${createHash('sha1').update(l.url).digest('hex')}.html`;
  const html = existsSync(saved) ? readFileSync(saved, 'utf8') : (await page(l.url))?.html;
  if (!html?.includes('s_title')) { badInRow++; continue; }
  badInRow = 0; added++;
  src[id] = hostUrl(html) ?? '';
}
if (added) writeFileSync(SRC, `${JSON.stringify(Object.fromEntries(Object.entries(src).sort()), null, 0).replace(/,"/g, ',\n"')}\n`);

const byHost = new Map<string, typeof targets>();
for (const l of targets) {
  const u = src[noticeId(l.url)!];
  if (!u) continue;
  const h = new URL(liveUrl(u)).host;
  byHost.set(h, [...(byHost.get(h) ?? []), l]);
}
let seen = 0, closed = 0, unread = 0;
const down: string[] = [], queue = [...byHost];
await Promise.all(Array.from({ length: 16 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    let bad = 0;
    for (const l of job[1]) {
      if (Date.now() > until || bad >= 2) { unread++; continue; }
      const u = liveUrl(src[noticeId(l.url)!]!), p = await page(u);
      if (!p) { bad++; unread++; if (bad === 2) down.push(job[0]); continue; }
      if (p.status !== 200) { unread++; continue; } // 지운 글과 막힌 것을 못 가르니 닫지 않는다
      seen++;
      // 짧은 주소(a.to)는 옮겨 간 끝 주소로 본다
      const quote = hostClosed(p.url, l.name, p.html, today);
      if (!quote) continue;
      closed++;
      console.log(`주최 쪽은 끝남 · ${l.name} · 「${quote}」 · ${u} · ${l.url}`);
      if (!process.env.DRY) appendFileSync(FIX, `${JSON.stringify({ url: l.url, reported: null, deadline: null, quote: `주최 쪽 · ${quote} (${u})`, checkedAt: today, closed: true })}\n`);
    }
  }
}));
if (down.length) console.log(`못 연 주최: ${down.join(', ')}`);
console.log(`기업마당 상시 공고 ${targets.length} · 새 주최 주소 ${added} · 주최 쪽 읽음 ${seen} · 못 읽음 ${unread} · 주소 없음 ${targets.filter((l) => !src[noticeId(l.url)!]).length} · 끝나서 닫음 ${closed}`);
