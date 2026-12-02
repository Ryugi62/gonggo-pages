// 빈칸 1(12/02 오민성 01:51) 채점표 재료 — 열린 공고 원문을 .cache/orig/(gitignore)에만 받는다. 일회성 수집 도구(빌드·런타임 아님).
// 사이트당 1.1초 1건, 사이트끼리는 동시. robots가 AI·수집을 거부한 allforyoung은 받지 않는다(운영루프-상세7 11/27).
import { existsSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fillFetchUrl, fillSiteOf } from '../src/domain/fillExtract.ts';

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const SKIP = /allforyoung\.com/;
const today = process.env.TODAY ?? new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const all = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as { slug: string; url: string; rolling: boolean; deadline: string | null }[];
const open = all.filter((l) => l.rolling || (l.deadline && l.deadline >= today));
const sha = (u: string) => createHash('sha1').update(u).digest('hex');
const byHost = new Map<string, typeof open>();
for (const l of open) {
  const h = (l.url.match(/^https?:\/\/([^/?#]+)/)?.[1] ?? '').toLowerCase();
  if (!h || SKIP.test(h)) continue;
  byHost.set(h, [...(byHost.get(h) ?? []), l]);
}
const stat = { ok: 0, cached: 0, fail: 0, skipped: open.length - [...byHost.values()].flat().length };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
await Promise.all([...byHost.entries()].map(async ([, ls]) => {
  for (const l of ls) {
    const out = join('.cache/orig', `${sha(l.url)}.html`);
    if (existsSync(out)) { stat.cached++; continue; }
    const fill = join('.cache/fill', `${sha(l.url)}.html`);
    if (existsSync(fill)) { copyFileSync(fill, out); stat.cached++; continue; }
    const site = fillSiteOf(l.url);
    const url = site ? fillFetchUrl(site, l.url) : l.url;
    if (!url) { stat.fail++; continue; }
    try {
      const res = await fetch(url, { headers: { 'user-agent': UA, 'accept-language': 'ko,en;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
      if (res.ok) { writeFileSync(out, await res.text()); stat.ok++; } else stat.fail++;
    } catch { stat.fail++; }
    await sleep(Number(process.env.GAP_MS ?? 1100));
  }
}));
console.log(JSON.stringify({ open: open.length, ...stat }));
