// 로컬 실측 — 임의 포트(루프백)로 API를 띄우고 smoke.sh를 한 번 돌린 뒤 서버를 스스로 닫는다. 사용: node smoke-local.mjs
import { createServer } from 'node:http';
import { execFile } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from './src/app.mjs';
import { createStore } from './src/store.mjs';

const srv = createServer(createApp({ store: createStore(join(mkdtempSync(join(tmpdir(), 'team-smoke-')), 'team.json')) }));
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${srv.address().port}`;
console.log('API', base);
const child = execFile('bash', [new URL('./smoke.sh', import.meta.url).pathname, base]);
child.stdout.pipe(process.stdout); child.stderr.pipe(process.stderr);
child.on('exit', (code) => { srv.close(); process.exitCode = code ?? 1; });
