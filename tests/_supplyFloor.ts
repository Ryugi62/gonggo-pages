import { appendFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { expect } from 'vitest';

/**
 * 자료의 「양」 기준 — 매일 모으고 마감되는 수에 따라 오르내린다. 기준 숫자는 어디서나 같다.
 * 평소(맥·배포 전 시험)에는 모자라면 실패, 매일 공급 회차(SUPPLY_ROUND=1)에는 경고로 적고 배포는 계속한다(SPEC §60 개정 12/22: 기준 하나가 7일 동안 새 공고를 막았다).
 * 틀린 표시·개인정보·URL 보존·자료 대량 유실은 여기 쓰지 않는다 — 그것들은 회차에서도 배포를 막는다.
 */
export function supplyFloor(name: string, value: number, min: number, o: Opts = {}): void {
  if (!isRound(o)) expect(value, name).toBeGreaterThanOrEqual(min);
  else if (value < min) warn({ name, value, min }, o);
}
/** 열린 공고 수에 따라 커지는 파일 크기 기준 */
export function supplyCap(name: string, value: number, max: number, o: Opts = {}): void {
  if (!isRound(o)) expect(value, name).toBeLessThan(max);
  else if (value >= max) warn({ name, value, max }, o);
}
/** 추천 자료(/start/pool.json) 크기 — 단위 시험과 산출물 시험이 같은 숫자를 쓴다(12/21 단위만 250KB로 바뀌고 산출물 시험은 200KB로 남아 있었다) */
export const POOL_GZIP_MAX = 250_000, POOL_RAW_MAX = 1_200_000;   // 12/26 — 기업마당 전체와 선착순 공고가 들어와 1,004,801(받는 크기는 gzip 기준 그대로)

interface Opts { round?: boolean; file?: string }
const isRound = (o: Opts): boolean => o.round ?? process.env.SUPPLY_ROUND === '1';
function warn(row: object, o: Opts): void {
  const file = o.file ?? '.cache/supply-warnings.jsonl';
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${JSON.stringify(row)}\n`);
}
