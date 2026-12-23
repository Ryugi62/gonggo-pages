// SPEC §69 AC-69-4 — data/moved.json → nginx map 줄(deploy.sh가 서버 설정 폴더에 올린다). 순수.
import type { Moved } from './mergeSame.ts';

export function movedMaps(moved: Moved): { pages: string; app: string; slugs: string } {
  const lines = (f: (a: string, b: string) => string[]) => Object.entries(moved).flatMap(([a, m]) => f(a, m.to)).join('\n') + '\n';
  return {
    pages: lines((a, b) => [`/g/${a} /g/${b}/;`, `/g/${a}/ /g/${b}/;`, `/g/${a}/read /g/${b}/;`, `/g/${a}/read/ /g/${b}/;`, `/cal/g/${a}.ics /cal/g/${b}.ics;`]),
    app: lines((a, b) => [`/app-data/g/${a}.json /app-data/g/${b}.json;`]),
    slugs: lines((a, b) => [`${a} ${b};`]),
  };
}
