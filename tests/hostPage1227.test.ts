// SPEC §98 — 주최 쪽 읽기는 http 주소와 이상한 넘김에도 던지지 않는다(12/27 21:04 회차에서 한 곳이 단계를 통째로 멈췄다)
import { expect, test } from 'vitest';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { loose } from '../scripts/host-page.ts';

test('http 주소, 넘김, 못 여는 넘김', async () => {
  const s = createServer((q, r) => {
    if (q.url === '/go') { r.writeHead(302, { location: '/end' }); r.end(); return; }
    if (q.url === '/bad') { r.writeHead(302, { location: 'ftp://x.invalid/a' }); r.end(); return; }
    if (q.url === '/broken') { r.writeHead(302, { location: 'http://' }); r.end(); return; }
    r.end('접수마감');
  });
  await new Promise<void>((ok) => s.listen(0, '127.0.0.1', ok));
  const at = `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
  try {
    expect((await loose(`${at}/a`))?.html).toBe('접수마감');
    expect((await loose(`${at}/go`))?.url).toBe(`${at}/end`);
    expect(await loose(`${at}/bad`)).toBe(null);
    expect(await loose(`${at}/broken`)).toBe(null);
    expect(await loose('이상한 주소')).toBe(null);
  } finally { s.close(); }
});
