// SPEC §98 — 열린 기업마당 상시 공고를 주최 쪽에서 다시 보고, 끝났으면 data/deadline-fix.jsonl에 적는다(수집 도구, 빌드·런타임 아님).
// 기업마당은 주최가 끝내도 예산 소진시까지로 열어 둔다. 주최 주소는 data/host-source.json에 모아 두고, 새로 들어온 것만 기업마당 상세를 연다(4초에 한 건).
// DRY=1 이면 적지 않고 말만 한다. ONLY=gbia.or.kr,… 이면 그 주최만 본다(깃허브에서 안 열려 맥에서 볼 때).
// SEEN=1 이면 읽은 글과 날짜를 data/host-seen.json에 남긴다(맥에서만 켠다). 회차는 못 연 글 가운데 닷새 안에 맥이 읽은 것을 따로 센다.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';
import { openBrowser, render } from './host-browser.ts';
import { hostClosed, hostTargets, hostUrl, LIST_ONLY, liveUrl, noticeId, rowShut, sameRow, saysWindow } from './host-closed-lib.ts';
import { readPage } from './host-page.ts';
import { macRead } from './host-seen.ts';
import { siteGap } from './site-gap.ts';

const FIX = 'data/deadline-fix.jsonl', SRC = 'data/host-source.json', SEEN = 'data/host-seen.json', today = process.env.TODAY ?? todayKst();
const budget = Number(process.env.BUDGET_S ?? '400') * 1000, until = Date.now() + budget;
const srcUntil = Date.now() + budget / 3; // 새 주소 모으기가 시간을 다 쓰면 주최 쪽을 하나도 못 읽는다
const rest = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
async function page(url: string) {
  const p = await readPage(url);
  await rest(siteGap(url));
  return p;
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
  if (process.env.ONLY && !process.env.ONLY.split(',').includes(h)) continue;
  byHost.set(h, [...(byHost.get(h) ?? []), l]);
}
const read: string[] = [];
let seen = 0, closed = 0;
type Look = { l: (typeof targets)[number]; u: string };
const down: string[] = [], queue = [...byHost], again: Look[][] = [];
const lost: Look[][] = [], why = new Map<string, string>(); // 못 연 글과 까닭(0은 연결이 안 됨). 쿠키를 받아야 열리는 곳이 있어 브라우저로 한 번 더 연다
const close = ({ l, u }: Look, quote: string) => {
  closed++;
  console.log(`주최 쪽은 끝남 · ${l.name} · 「${quote}」 · ${u} · ${l.url}`);
  if (!process.env.DRY) appendFileSync(FIX, `${JSON.stringify({ url: l.url, reported: null, deadline: null, quote: `주최 쪽 · ${quote} (${u})`, checkedAt: today, closed: true })}\n`);
};
await Promise.all(Array.from({ length: 16 }, async () => {
  for (let job = queue.shift(); job; job = queue.shift()) {
    let bad = 0;
    const look: Look[] = [], miss: Look[] = [];
    for (const l of job[1]) {
      const u = liveUrl(src[noticeId(l.url)!]!);
      if (Date.now() > until || bad >= 2) { miss.push({ l, u }); why.set(l.url, '0'); continue; }
      const p = await page(u);
      if (p?.status !== 200) { // 지운 글과 막힌 것을 못 가르니 닫지 않는다
        miss.push({ l, u }); why.set(l.url, `${p?.status ?? 0}`);
        if (!p && ++bad === 2) down.push(job[0]);
        continue;
      }
      seen++; read.push(noticeId(l.url)!);
      // 짧은 주소(a.to)는 옮겨 간 끝 주소로 본다
      const quote = hostClosed(p.url, l.name, p.html, today);
      if (quote) close({ l, u }, quote);
      else if (LIST_ONLY.test(new URL(p.url).host) || !saysWindow(p.html)) look.push({ l, u });
    }
    if (look.length) again.push(look);
    if (miss.length) lost.push(miss);
  }
}));
// 두 번째: 그냥 받은 글에 기간이 없거나 끝남 표시를 목록에만 다는 곳은 브라우저로 연다. 목록에만 다는 곳부터
const more = Date.now() + Number(process.env.BROWSER_S ?? '300') * 1000, all = again.flat().length, b = all || lost.length ? await openBrowser() : null;
const listOnly = (u: string) => LIST_ONLY.test(new URL(u).host);
let opened = 0, found = 0;
if (b) {
  again.sort((x, y) => Number(listOnly(y[0]!.u)) - Number(listOnly(x[0]!.u)) || y.length - x.length);
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let job = again.shift(); job; job = again.shift()) for (const one of job) {
      if (Date.now() > more) continue;
      const p = await render(b, one.u, listOnly(one.u) ? (row) => sameRow(row, one.l.name) : null);
      if (p?.status !== 200) continue;
      opened++;
      const quote = hostClosed(p.url, one.l.name, p.html, today) ?? rowShut(p.rows, one.l.name);
      if (quote) close(one, quote);
    }
  }));
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let job = lost.shift(); job; job = lost.shift()) for (let i = 0, bad = 0; i < job.length && bad < 2 && Date.now() < more; i++) {
      const one = job[i]!, p = await render(b, one.u, null);
      if (p?.status !== 200) { if (!p?.status) bad++; continue; }
      found++; seen++; read.push(noticeId(one.l.url)!); why.delete(one.l.url);
      const quote = hostClosed(p.url, one.l.name, p.html, today);
      if (quote) close(one, quote);
    }
  }));
  await b.close();
}
console.log(b || !all ? `브라우저로 다시 봄 ${opened}/${all}` : `브라우저로 다시 볼 것 ${all} · 크롬이 없어 못 봄`);
if (down.length) console.log(`못 연 주최: ${down.join(', ')}`);
// 해외와 서울 서버를 모두 막는 곳은 맥이 수, 토에 읽는다. 못 연 글 가운데 맥이 닷새 안에 읽은 것은 못 읽음이 아니다
const log: Record<string, string> = existsSync(SEEN) ? JSON.parse(readFileSync(SEEN, 'utf8')) : {};
const mac = [...why.keys()].filter((u) => macRead(log[noticeId(u)!], today));
if (process.env.SEEN && !process.env.DRY) {
  for (const id of read) log[id] = today;
  const live = new Set(targets.map((l) => noticeId(l.url)!));
  writeFileSync(SEEN, `${JSON.stringify(Object.fromEntries(Object.entries(log).filter(([id]) => live.has(id)).sort()), null, 0).replace(/,"/g, ',\n"')}\n`);
}
const count = new Map<string, number>();
for (const [u, c] of why) if (!mac.includes(u)) { const k = `${new URL(liveUrl(src[noticeId(u)!]!)).host} ${c}`; count.set(k, (count.get(k) ?? 0) + 1); }
if (count.size) console.log(`못 읽은 까닭: ${[...count].sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k}×${n}`).join(', ')}`);
if (b) console.log(`못 연 글을 브라우저로 읽음 ${found}`);
console.log(`기업마당 상시 공고 ${targets.length} · 새 주최 주소 ${added} · 주최 쪽 읽음 ${seen} · 맥에서 닷새 안에 읽음 ${mac.length} · 못 읽음 ${why.size - mac.length} · 주소 없음 ${targets.filter((l) => !src[noticeId(l.url)!]).length} · 끝나서 닫음 ${closed}`);
