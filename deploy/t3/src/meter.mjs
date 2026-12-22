// 새 AI 초안 파일 감시 → 이벤트 목록. 순수 함수만(시험 가능). 파일 이름 = 공고 slug + 해시(개인정보 없음).
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export function scanNew(dir, sinceMs, readdir = readdirSync, stat = statSync) {
  let names = [];
  try { names = readdir(dir); } catch { return { events: [], since: sinceMs }; }
  const events = [];
  let since = sinceMs;
  for (const n of names) {
    if (!n.endsWith('.json')) continue;
    let m; try { m = stat(join(dir, n)).mtimeMs; } catch { continue; }
    if (m > sinceMs) { events.push({ key: 'draft:' + n.slice(0, -5), at: Math.round(m) }); if (m > since) since = m; }
  }
  events.sort((a, b) => a.at - b.at);
  return { events, since };
}

// 하루 상한(크레딧 보호) — KST 날짜별로 센다.
export const kstDay = (ms) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);
export function allow(state, nowMs, cap) {
  const d = kstDay(nowMs);
  if (state.day !== d) { state.day = d; state.today = 0; }
  if (state.today >= cap) return false;
  state.today += 1; return true;
}

// 크레딧이 바닥난 뒤에는 잔액이 다시 생길 때까지 쓰기를 부르지 않는다(같은 초안을 매분 다시 시도해 실패 수만 늘던 것, 12/22).
export const noCredit = (msg) => /InsufficientCredit/i.test(String(msg ?? ''));
export const shouldTry = (state, balance) => !noCredit(state.lastError) || (typeof balance === 'number' && balance > 0);

// 트랙션 대시보드(HTML 한 장). 키·비밀은 받지 않는다 — health 숫자와 DID만.
const esc = (s) => String(s ?? '—').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('en-US') : '—');
export function renderDashboard(h, { env = 'sandbox' } = {}) {
  const used = typeof h.startBalance === 'number' && typeof h.balance === 'number' ? fmt(h.startBalance - h.balance) : '측정 전';
  const row = (k, v) => `<tr><th>${k}</th><td>${esc(v)}</td></tr>`;
  const stopped = noCredit(h.lastError) ? '<p><strong>Our sandbox credit is used up.</strong> New drafts are not being written to T3n, so the write count will not go up until the credit is topped up.</p>\n' : '';
  return `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Gonggokok × T3n usage</title><style>table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;padding:8px 0;border-bottom:1px solid #ddd}th{width:50%;padding-right:16px;font-weight:500}td{overflow-wrap:anywhere}</style>
<body style="font:16px system-ui;max-width:640px;margin:32px auto;padding:0 16px"><h1>Gonggokok × T3n — usage meter</h1>
<table>${row('Environment', env)}${row('Tenant DID (unique: 1)', h.did)}${row('T3n map writes (each one consumes credits)', fmt(h.written))}${row('Failed write attempts (include retries of the same draft)', fmt(h.failed))}${row('Drafts waiting to be written', fmt(h.queued))}${row('Writes today (KST, cap 200)', fmt(h.today))}${row('Credits consumed since baseline', used)}${row('Balance now', fmt(h.balance))}${row('Last write (UTC)', h.lastWriteAt)}</table>
${stopped}<p><strong>This is not a user count.</strong> Opening a listing is enough to create a draft, so the writes include our own tests and automated visits. Most draft requests in the night of 21–22 Dec 2026 (KST) came from crawlers. Since 22 Dec 2026, requests from crawlers that identify themselves no longer create new drafts.</p>
<p style="color:#555">Each write = one new AI application draft saved on the live Gonggokok server. No personal data is sent.</p></body>`;
}
