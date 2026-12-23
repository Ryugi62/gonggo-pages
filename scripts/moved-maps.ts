// SPEC §69 — 옛 주소 표를 nginx가 읽는 파일 세 개로 쓴다. 사용: node scripts/moved-maps.ts <폴더>
import { mkdirSync, writeFileSync } from 'node:fs';
import { readMoved } from '../src/adapters/movedFile.ts';
import { movedMaps } from '../src/application/movedMaps.ts';

const dir = process.argv[2];
if (!dir) throw Error('쓸 폴더를 적어 주세요');
mkdirSync(dir, { recursive: true });
for (const [name, text] of Object.entries(movedMaps(readMoved()))) writeFileSync(`${dir}/${name}.map`, text);
