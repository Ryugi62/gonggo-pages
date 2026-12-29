// 팀원 찾기 시험 서버(SPEC §125) — 이 컴퓨터 안에서만 돈다. 진짜 API 코드와 dist를 묶고 자료는 임시 폴더에만 쓴다.
// node scripts/team-hub-serve.mjs [포트] → 0개 = 포트, 몇 개(4팀) = 포트+1, 많음(30팀) = 포트+2
import { createServer, request } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from '../deploy/api/src/app.mjs';
import { createStore } from '../deploy/api/src/store.mjs';

const root = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const listen = (s, port) => new Promise((r) => s.listen(port, '127.0.0.1', () => r(s.address().port)));
export const tokenOf = (n) => n.toString(16).padStart(32, 'a');
export async function call(base, n, method, path, body) {
  const r = await fetch(`${base}/api/team${path}`, { method, headers: { 'content-type': 'application/json', 'x-team-token': tokenOf(n) }, body: body && JSON.stringify(body) });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw Error(`${method} ${path} ${r.status} ${JSON.stringify(j)}`);
  return j;
}
export const profile = (nickname, field) => ({ nickname, fields: [field], bio: '', awards: [], chatUrl: `https://open.kakao.com/o/t${Buffer.from(nickname).toString('hex').slice(0, 10)}`, consent: true });
/** 모집 글 n개를 진짜 API로 올린다. 이름은 시험용이라고 적는다 */
export async function seed(base, n) {
  if (!n) return [];
  const pool = JSON.parse(readFileSync(join(root, 'team/pool.json'), 'utf8')).filter((e) => e.pick && e.deadline && e.deadline > '2027-01-08').sort((a, b) => a.deadline.localeCompare(b.deadline));
  const meta = await call(base, 1, 'GET', '/board'), ids = [];
  for (let i = 0; i < n; i++) {
    const e = pool[i % 7 === 6 ? i - 1 : i], role = meta.roles[(i * 3 + 1) % meta.roles.length];
    await call(base, i + 1, 'POST', '/profile', profile(`시험${i + 1}번`, role));
    const until = i === 0 ? new Date(Date.now() + 9 * 3600e3 + 2 * 864e5).toISOString().slice(0, 10) : e.deadline;
    ids.push((await call(base, i + 1, 'POST', '/board', { slug: e.slug, role, region: meta.regions[i % 5], slots: 1 + (i % 3), until, publish: true, ...(i % 2 ? { meeting: meta.meetings[i % meta.meetings.length] } : { experience: meta.experiences[i % meta.experiences.length] }) })).id);
  }
  return ids;
}
export async function serve(n = 0, port = 0) {
  const catalog = JSON.parse(readFileSync(join(root, 'app-data/team-catalog.json'), 'utf8'));
  const api = createServer(createApp({ store: createStore(join(mkdtempSync(join(tmpdir(), 'team-hub-')), 'team.json')), listings: catalog }));
  const apiPort = await listen(api, 0);
  const web = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.startsWith('/api/team')) { req.pipe(request({ host: '127.0.0.1', port: apiPort, path: req.url, method: req.method, headers: req.headers }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); })); return; }
    let f = join(root, path);
    if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html');
    if (!f.startsWith(root) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': types[extname(f)] ?? 'application/octet-stream' }); res.end(readFileSync(f));
  });
  const base = `http://127.0.0.1:${await listen(web, port)}`;
  return { base, ids: await seed(base, n), close: () => { api.closeAllConnections(); web.closeAllConnections(); api.close(); web.close(); } };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] ?? 4870);
  for (const [i, n] of [0, 4, 30].entries()) console.log(n, (await serve(n, port + i)).base);
}
