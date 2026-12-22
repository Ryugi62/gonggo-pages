import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, renameSync } from 'node:fs';
import { T3nClient, TenantClient, getNodeUrl, setEnvironment, loadWasmComponent, createEthAuthInput, eth_get_address, metamask_sign, fetchTrustedManifest } from '@terminal3/t3n-sdk';
import { scanNew, allow, renderDashboard, noCredit, shouldTry } from './meter.mjs';

const ENV = process.env.T3_ENV ?? 'sandbox';
const KEY = process.env.T3N_DEMO_KEY;
const WATCH = process.env.WATCH_DIR ?? '/data/draft-cache';
const STATE = process.env.STATE_FILE ?? '/state/t3.json';
const DAILY_CAP = Number(process.env.DAILY_CAP ?? 200);
const POLL_MS = Number(process.env.POLL_MS ?? 60_000);
const MAP = 'gonggokok';
if (!KEY) { console.error('T3N_DEMO_KEY 없음'); process.exit(1); }

const load = () => { try { return JSON.parse(readFileSync(STATE, 'utf8')); } catch { return null; } };
const state = load() ?? { since: Date.now(), written: 0, failed: 0, day: '', today: 0, mapMade: false, lastWriteAt: null, lastError: null };
let queue = state.queue ?? []; // 대기 초안도 저장 — 다시 켜도 잃지 않는다
const save = () => { state.queue = queue; writeFileSync(STATE + '.tmp', JSON.stringify(state)); renameSync(STATE + '.tmp', STATE); };
save();

setEnvironment(ENV);
let session = null;
async function open() {
  const addr = eth_get_address(KEY);
  const c = new T3nClient({ trustAnchor: await fetchTrustedManifest(ENV), wasmComponent: await loadWasmComponent(), handlers: { EthSign: metamask_sign(addr, undefined, KEY) } });
  await c.handshake();
  const did = String((await c.authenticate(createEthAuthInput(addr))).value);
  const t = new TenantClient({ environment: ENV, t3n: c, baseUrl: getNodeUrl(), tenantDid: did.replace('did:t3n:', '') });
  return { c, t, did };
}
async function write(ev) {
  if (!session) session = await open();
  try {
    if (!state.mapMade) { try { await session.t.maps.create({ tail: MAP, visibility: 'private', writers: 'all', readers: 'all' }); } catch (e) { if (!/exist/i.test(String(e.message))) throw e; } state.mapMade = true; }
    await session.t.maps.entrySet(MAP, ev.key, JSON.stringify({ at: ev.at }));
  } catch (e) { session = null; throw e; }
}

let busy = false;
const balance = async () => { try { if (!session) session = await open(); return (await session.c.getBalance()).available; } catch { session = null; return null; } };
async function drain() {
  if (busy) return; busy = true;
  try {
    if (queue.length && noCredit(state.lastError) && !shouldTry(state, await balance())) return;
    while (queue.length) {
      const ev = queue[0];
      if (!allow(state, Date.now(), DAILY_CAP)) { queue = []; state.lastError = 'daily_cap'; break; }
      try { await write(ev); state.written += 1; state.lastWriteAt = new Date().toISOString(); state.lastError = null; queue.shift(); }
      catch (e) { state.failed += 1; state.today -= 1; state.lastError = String(e.message).slice(0, 160); console.error('t3 write', state.lastError); break; }
      save(); await new Promise((r) => setTimeout(r, 2000));
    }
  } finally { save(); busy = false; }
}
function poll() {
  const { events, since } = scanNew(WATCH, state.since);
  if (events.length) { queue.push(...events.slice(0, 500)); state.since = since; save(); }
  void drain();
}
setInterval(poll, POLL_MS); setTimeout(poll, 3000);
// 이전 실패분 재시도
setInterval(() => { if (queue.length) void drain(); }, 5 * 60_000);

const server = createServer(async (req, res) => {
  if (req.url?.startsWith('/health') || req.url?.startsWith('/dashboard')) {
    const bal = await balance();
    if (typeof bal === 'number' && state.startBalance == null) { state.startBalance = Number(process.env.START_BALANCE) || bal; save(); }
    const h = { ok: true, env: ENV, did: session?.did ?? null, written: state.written, failed: state.failed, today: state.today, queued: queue.length, lastWriteAt: state.lastWriteAt, lastError: state.lastError, balance: bal, startBalance: state.startBalance ?? null };
    if (req.url.startsWith('/dashboard')) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); return res.end(renderDashboard(h, { env: ENV })); }
    res.writeHead(200, { 'content-type': 'application/json' }); return res.end(JSON.stringify(h));
  }
  res.writeHead(404); res.end();
});
server.listen(Number(process.env.PORT ?? 8091), process.env.HOST ?? '127.0.0.1', () => console.log('t3 meter on', ENV));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => server.close(() => process.exit(0)));
