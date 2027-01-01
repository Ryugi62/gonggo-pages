// SPEC §82 — 기업마당이 일찍 닫은 공고를 찾아 data/deadline-fix.jsonl에 적는다(수집 도구, 빌드·런타임 아님).
// 열린 공고 목록을 끝까지 읽어(한 쪽 15건, 4초에 한 건) 거기 없는 우리 열린 공고만 상세를 열고, 「조기마감 사유」 칸이 있을 때만 닫는다. 목록에 없다는 것만으로는 닫지 않는다.
// 수집기가 오늘 끝까지 읽어 둔 목록(.cache/bizinfo-open.json)이 있으면 그것을 쓰고 목록은 다시 묻지 않는다.
// SAVED=폴더 면 받아 둔 상세(<slug>.html)를 모두 읽는다(사이트에 묻지 않음).
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { notInList } from '../src/application/deadlineFix.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { readListings, writeListings } from '../src/adapters/listingWriter.ts';
import { readBodies, writeBodies } from '../src/adapters/bodyStore.ts';
import { closedEarly, noticeIds } from '../src/domain/closedEarly.ts';
import { savedOpenIds } from './open-list.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';
import { siteGap } from './site-gap.ts';
import { PAUSED_QUOTE, REOPEN_QUOTE, allforyoungGone, chungbukPast, eventPast, formLinks, formOpen, isBoard, pageText, reopenTargets, windowPast, youthPages, youthRows, rollingTargets, superteamPaused, superteamSlug, youthClosedQuote, youthId, youthStates, youthTermPast } from './rolling-closed-lib.ts';

import { already, placed, sameYouth } from './youth-fields.ts';
import type { YouthPolicy } from './youth-apply-lib.ts';
import { sameAsFixed, youthAgain, youthOpenFix, youthPastTargets, youthRenewed, youthReopenTargets, youthText } from './youth-reopen-lib.ts';
import { isOpen } from '../src/domain/freshness.ts';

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

const { listings, generatedAt } = readListings(LISTINGS_PATH);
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

// SPEC §85 — 기업마당 밖 상시 공고: 온통청년(찾기 목록 한 번, 글 속 행사 날, 주관 기관 쪽의 신청 기간), 슈퍼팀(지원 멈춤), 모음 사이트(지운 글, 지난 접수 칸)를 원문으로 다시 본다. 기업마당과 시간을 따로 쓴다.
{
  const until2 = Date.now() + Number(process.env.BUDGET2_S ?? '300') * 1000, known = readDeadlineFixes(FIX);
  const line = (url: string, quote: string, closed: boolean, text?: string) => appendFileSync(FIX, `${JSON.stringify({ url, reported: null, deadline: null, quote, checkedAt: today, ...(closed ? { closed: true } : {}), ...(text ? { text } : {}) })}\n`);
  const targets = rollingTargets(listings, today), shutYouth = [...youthReopenTargets(listings, known), ...youthPastTargets(listings, today)];
  let policies = new Map<string, YouthPolicy>();
  let youth: Map<string, string> | null = null, rows: ReturnType<typeof youthRows> = new Map();
  if (shutYouth.length || targets.some((l) => youthId(l.url))) {
    try {
      const r = await fetch('https://www.youthcenter.go.kr/pubot/search/portalPolicySearch', { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'Mozilla/5.0' }, body: JSON.stringify({ query: '', pageNum: 1, listCount: 10000, searchFields: 'all', sortFields: '' }), signal: AbortSignal.timeout(60_000) });
      const body = r.ok ? await r.text() : '';
      youth = youthStates(body); rows = youthRows(body);
      policies = new Map(placed([...rows.values()] as YouthPolicy[]).map((p) => [p.DOCID!, p]));
    } catch { youth = null; }
    if (!youth) console.log('::warning::온통청년 정책 목록을 못 읽음 — 온통청년 상시 공고는 다음 회차에 봐요');
  }
  let seen = 0, closed = 0, reopened = 0, unread = 0;
  const down = new Map<string, number>(); // 두 번 못 연 사이트는 이번 회차에 더 묻지 않는다
  const UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0 Safari/537.36' };
  const turn = new Map<string, Promise<unknown>>(); // 같은 사이트는 한 줄로 서서 묻는다
  const open = (url: string): Promise<{ status: number; html: string; url: string } | null> => {
    const host = new URL(url).host, job = (turn.get(host) ?? Promise.resolve()).then(async () => {
      if (Date.now() > until2 || (down.get(host) ?? 0) >= 2) return null;
      try {
        const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20_000) }), got = { status: r.status, html: await r.text(), url: r.url };
        await rest(siteGap(url));
        return got;
      } catch { down.set(host, (down.get(host) ?? 0) + 1); return null; }
    });
    turn.set(host, job);
    return job;
  };
  /** 끝났으면 근거 문장, 아니면 null, 못 읽었으면 undefined */
  const look = async (l: (typeof targets)[number]): Promise<string | null | undefined> => {
    const yid = youthId(l.url), slug = superteamSlug(l.url);
    if (yid) {
      if (!youth) return undefined;
      const row = rows.get(yid), own = youthClosedQuote(youth.get(yid)) ?? youthTermPast(row, today) ?? eventPast(row?.PLCY_EXPLN_CN ?? '', today);
      if (own || !row) return own;
      let miss = false;
      for (const u of youthPages(row)) {
        const p = await open(u);
        if (!p || p.status !== 200) { miss = true; continue; }
        const text = pageText(p.html), q = windowPast(text, today) ?? (/chungbuk\.go\.kr\/young\//.test(u) ? chungbukPast(text, today) : null);
        if (q) return `주관 기관 쪽: ${q}`;
      }
      return miss ? undefined : null;
    }
    const p = await open(l.url);
    if (!p) return undefined;
    if (slug) return p.status === 200 && superteamPaused(p.html, slug) === true ? PAUSED_QUOTE : null;
    const gone = allforyoungGone(p.status, p.html);
    if (gone || p.status !== 200) return gone;
    const f = known.get(l.url);
    if (f && !f.closed && f.deadline === null && /주최|폼/.test(f.quote)) return null; // 사람이 주최 쪽이나 신청 폼을 보고 상시로 둔 것. 모음 사이트 글의 상시모집만 본 것은 접수 칸이 지나면 다시 본다
    const q = windowPast(pageText(p.html), today);
    if (!q) return null;
    for (const u of formLinks(p.html)) { const g = await open(u); if (g?.status === 200 && formOpen(g.url, g.html)) { console.log(`접수 칸은 지났지만 신청 폼이 열려 있음 · ${l.name} · 「${q}」 · ${u}`); return null; } }
    return `모음 사이트 접수 칸: ${q}`;
  };
  await Promise.all(targets.filter((l) => isBoard(l.url) || youthId(l.url) || superteamSlug(l.url)).map(async (l) => {
    const quote = await look(l);
    if (quote === undefined) { unread++; return; }
    seen++;
    if (!quote || known.get(l.url)?.closed) return;
    closed++;
    console.log(`상시였는데 끝남 · ${l.name} · 「${quote}」 · ${l.url}`);
    const p = policies.get(youthId(l.url) ?? '');
    line(l.url, quote, true, p && youthText(p));
  }));
  // SPEC §129 — 온통청년의 마감 표시로 닫은 것 가운데 다시 받는 것만 연다. 글 속 날짜나 주관 기관 쪽이 지났거나, 같은 정책이 이미 열려 있으면 그대로 둔다
  const again = shutYouth.flatMap((l) => { const p = policies.get(youthId(l.url)!), how = youthAgain(p, today); return p && how && !sameAsFixed(p, known.get(l.url)) ? [{ l, p, how }] : []; });
  const shown = listings.filter((l) => isOpen(l, today)), shownYouth = shown.flatMap((l) => policies.get(youthId(l.url) ?? '') ?? []), renewed = new Map<string, NonNullable<ReturnType<typeof youthRenewed>>>();
  let kept = 0;
  await Promise.all(again.map(async ({ l, p, how }) => {
    const twin = shownYouth.some((o) => sameYouth([o, p]).size) || shown.some((o) => !youthId(o.url) && already(p, o)), why = twin ? '같은 정책이 이미 열려 있음' : how === 'always' ? await look(l) : null;
    if (why) { kept++; console.log(`온통청년은 다시 받지만 그대로 둠 · ${l.name} · 「${why}」 · ${l.url}`); return; }
    const neu = youthRenewed(l, p, known.get(l.url));
    if (neu) renewed.set(l.url, neu);
    reopened++;
    appendFileSync(FIX, `${JSON.stringify(youthOpenFix(l, p, how, today))}\n`);
    console.log(`온통청년 다시 받음(${how === 'always' ? '상시' : '날짜 붙음'}${neu ? ', 글도 바뀜' : ''}${why === undefined ? ', 주관 기관 쪽은 못 읽음' : ''}) · ${l.name} · ${l.url}`);
  }));
  if (renewed.size) {
    writeListings(LISTINGS_PATH, generatedAt, listings.map((l) => renewed.get(l.url)?.listing ?? l));
    const bodies = readBodies();
    for (const [url, { lines }] of renewed) if (lines.length) bodies.set(url, { url, lines, at: today });
    writeBodies(bodies.values());
  }
  console.log(`온통청년에서 닫힌 공고 ${shutYouth.length} · 온통청년이 다시 받음 ${again.length} · 그대로 둠 ${kept}`);
  if (down.size) console.log(`못 연 사이트: ${[...down].map(([h, n]) => `${h}(${n})`).join(', ')}`);
  for (const l of reopenTargets(listings, known)) {
    if (Date.now() > until2) break;
    try {
      const r = await fetch(l.url, { headers: { 'user-agent': 'Mozilla/5.0' }, signal: AbortSignal.timeout(25_000) });
      if (r.ok && superteamPaused(await r.text(), superteamSlug(l.url)!) === false) { reopened++; console.log(`지원 다시 받음 · ${l.name} · ${l.url}`); line(l.url, REOPEN_QUOTE, false); }
    } catch { /* 다음 회차 */ }
    await rest(siteGap(l.url));
  }
  console.log(`기업마당 밖 상시 공고 ${targets.length} · 원문 읽음 ${seen} · 못 읽음 ${unread} · 끝나서 닫음 ${closed} · 다시 엶 ${reopened}`);
}
