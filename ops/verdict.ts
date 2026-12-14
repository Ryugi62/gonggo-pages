// SPEC §62 실행기 — 주간 행 JSON(stdin 또는 파일 인자) → 판정 표(markdown) 출력. 사용: node ops/verdict.ts week.json
import { readFileSync } from 'node:fs';
import { judgeWeek, type WeeklyMetrics } from './growthVerdict.ts';
const src = process.argv[2] ? readFileSync(process.argv[2], 'utf8') : readFileSync(0, 'utf8');
const m = JSON.parse(src) as WeeklyMetrics;
console.log(`| 지표 | 기준 | 실측 | 판정 | 다음 조치 |\n|---|---|---|---|---|`);
for (const r of judgeWeek(m)) console.log(`| ${r.metric} | ${r.rule} | ${r.value ?? 'null'} | ${r.pass === null ? '잴 수 없음/보류' : r.pass ? '통과' : '미달'} | ${r.action ?? '-'} ${r.text} |`);
