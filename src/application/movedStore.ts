// SPEC §69 AC-69-5 — 이 기기에 저장한 공고·연 기록·상태·체크·초안의 옛 주소를 남은 쪽으로 옮긴다. 기기 밖으로 보내지 않는다.
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

/** 옮긴 새 주소들을 돌려준다. /door.js가 이 함수를 글자로 싣기 때문에 바깥 값을 쓰지 않는다 */
export function moveStored(store: Store, to: Record<string, string>): string[] {
  const hit = new Set<string>();
  const own = (s: unknown): s is string => typeof s === 'string' && Object.prototype.hasOwnProperty.call(to, s);
  const swap = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map((s) => { if (!own(s)) return s; hit.add(to[s]!); return to[s]!; }))] : v);
  const has = (v: unknown) => Array.isArray(v) && v.some(own);
  const read = (key: string) => { try { return JSON.parse(store.getItem(key) ?? 'null'); } catch { return null; } };
  const saved = read('gk_saved');
  if (has(saved)) store.setItem('gk_saved', JSON.stringify(swap(saved)));
  const used = read('gk_usage');
  if (used && (has(used.framesOpened) || has(used.paidMonthFrames))) store.setItem('gk_usage', JSON.stringify({ ...used, framesOpened: swap(used.framesOpened), paidMonthFrames: swap(used.paidMonthFrames) }));
  const team = store.getItem('gk_team_g');
  if (own(team)) { store.setItem('gk_team_g', to[team]!); hit.add(to[team]!); }
  const keys = Array.from({ length: store.length }, (_, i) => store.key(i) ?? '');
  for (const pre of ['gonggo-progress-v1:', 'gk_check_', 'gk_review:', 'gk_draft:']) {
    for (const k of keys) {
      const s = k.slice(pre.length);
      if (!k.startsWith(pre) || !own(s) || store.getItem(pre + to[s]) !== null) continue; // 새 쪽에 이미 있으면 둘 다 남긴다
      let v = store.getItem(k) ?? '';
      if (pre === 'gk_draft:') { const d = read(k); if (!d) continue; v = JSON.stringify({ ...d, slug: to[s] }); }
      store.setItem(pre + to[s], v);
      store.removeItem(k);
      hit.add(to[s]!);
    }
  }
  return [...hit];
}
