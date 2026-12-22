// 저장소 — JSON 파일 1개(원자적 교체). 경로가 없으면 메모리만(시험). 토큰은 해시만 저장한다.
import { readFileSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const empty = () => ({ profiles: {}, posts: {}, recruits: {}, requests: {}, blocks: [], reports: [], daily: {} });

export function createStore(path) {
  let db = empty();
  if (path && existsSync(path)) db = { ...empty(), ...JSON.parse(readFileSync(path, 'utf8')) };
  if (path) mkdirSync(dirname(path), { recursive: true });
  return {
    db,
    save() {
      if (!path) return;
      const tmp = `${path}.tmp`;
      writeFileSync(tmp, JSON.stringify(db), { mode: 0o600 });
      renameSync(tmp, path);
    },
  };
}
