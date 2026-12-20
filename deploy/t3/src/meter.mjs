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
