// SPEC §98 — 주최 쪽 하나를 읽는다(수집 도구). 못 읽으면 null, 던지지 않는다: 한 곳이 던지면 그날 다시 보기가 통째로 멈춘다(12/27 21:04 회차).
import { request as plain } from 'node:http';
import { request as secure } from 'node:https';
import { decodePage } from './host-closed-lib.ts';

export interface Page { status: number; html: string; url: string }
const UA = { 'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/143.0 Safari/537.36', accept: 'text/html,application/xhtml+xml,*/*;q=0.8', 'accept-language': 'ko-KR,ko;q=0.9' };

// 주최 일곱 곳은 인증서 사슬이 빠졌거나 기한이 지났다(브라우저는 채워서 연다). 공개된 글을 읽기만 하고 보내는 것이 없어 그때만 인증서 확인 없이 읽는다.
// 주소가 http로 시작해 https로 넘어가는 곳이 있어 둘 다 받는다
export const loose = (url: string, hop = 0): Promise<Page | null> => new Promise<Page | null>((ok) => {
  const to = new URL(url);
  if (!/^https?:$/.test(to.protocol)) { ok(null); return; }
  const q = (to.protocol === 'http:' ? plain : secure)(url, { headers: UA, timeout: 20_000, ...(to.protocol === 'https:' && { rejectUnauthorized: false }) }, (r) => {
    if (r.headers.location && hop < 4) { r.resume(); ok(URL.canParse(r.headers.location, url) ? loose(new URL(r.headers.location, url).href, hop + 1) : null); return; }
    const parts: Buffer[] = [];
    r.on('data', (d: Buffer) => parts.push(d)).on('end', () => ok({ status: r.statusCode ?? 0, url, html: decodePage(new Uint8Array(Buffer.concat(parts))) })).on('error', () => ok(null));
  });
  q.on('timeout', () => q.destroy()).on('error', () => ok(null)).end();
}).catch(() => null);

export async function readPage(url: string): Promise<Page | null> {
  try {
    const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20_000) });
    return { status: r.status, url: r.url, html: decodePage(new Uint8Array(await r.arrayBuffer())) };
  } catch (e) {
    return /CERT|LEAF_SIGNATURE|SELF_SIGNED/.test((e as { cause?: { code?: string } }).cause?.code ?? '') ? await loose(url) : null;
  }
}
