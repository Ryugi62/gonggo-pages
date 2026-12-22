// §66 — 팀 모집·AI 초안이 쓰는 공고 목록. 매일 회차가 사이트 폴더(app-data)에 올린 파일을 먼저 쓰고, 없으면 이미지에 든 것을 쓴다.
// 객체는 그대로 두고 내용만 바꾼다 — 요청 수 제한·생성 중인 초안 같은 서버 상태를 재시작 없이 지킨다.
import { existsSync, readFileSync, statSync } from 'node:fs';

const stamp = (f) => { try { const s = statSync(f); return `${s.mtimeMs}:${s.size}`; } catch { return ''; } };

/** 두 파일이 같은 공고를 담고 있을 때만 받는다 — 올리는 도중의 반쪽 자료·빈 자료로 바꾸지 않게 */
function read({ inputs, catalog }) {
  if (!existsSync(inputs) || !existsSync(catalog)) return null;
  try {
    const i = JSON.parse(readFileSync(inputs, 'utf8')), rows = JSON.parse(readFileSync(catalog, 'utf8'));
    if (!Array.isArray(rows) || !rows.length || Object.keys(i).length !== rows.length || rows.some((r) => !i[r.slug])) return null;
    return { i, rows };
  } catch { return null; }
}

export function liveData({ live, baked }) {
  const inputs = {}, catalog = new Map();
  let seen = '';
  const put = ({ i, rows }) => {
    for (const k of Object.keys(inputs)) if (!i[k]) delete inputs[k];
    Object.assign(inputs, i);
    catalog.clear();
    for (const r of rows) catalog.set(r.slug, r);
  };
  function refresh() {
    const now = `${stamp(live.inputs)}|${stamp(live.catalog)}`;
    if (now === seen) return false;
    seen = now;
    const got = read(live);
    if (got) put(got);
    return Boolean(got);
  }
  if (!refresh()) { const got = read(baked); if (got) put(got); }
  return { inputs, catalog, refresh };
}
