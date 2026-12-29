import { readFileSync, writeFileSync } from 'node:fs';
import { compressPool } from './pool-gzip.mjs';
const file = 'dist/start/pool.json';
const gz = await compressPool(readFileSync(file));
writeFileSync(file + '.gz', gz);
console.log('추천 자료 전송', gz.length);
