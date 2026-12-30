import { expect, test } from 'vitest';
import { detailBodyBlocks } from '../src/application/detailBody.ts';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
const q = 'Theme. Email us at a@b.co Judging Criteria: Idea 50% Craft 50%';
test('이전 줄에 문의가 남아도 상세에는 배점만', () => {
  const rows = detailBodyBlocks({quote:null, kit:{criteriaQuote:q, criteriaLines:[q]}});
  expect(JSON.stringify(rows)).not.toContain('@');
  expect(JSON.stringify(rows)).toContain('Idea 50% Craft 50%');
});
test('미확인 공고를 모두 알리고 배포 전 중단', () => {
  const cwd = mkdtempSync(tmpdir() + '/review-test-');
  try {
    mkdirSync(cwd + '/data');
    for (const [name, data] of Object.entries({kit:{alpha:{criteriaQuote:q}},prep:{beta:{judging:'문의: 02-1234-5678 아이디어 50% 완성도 50%'}},'criteria-lines':{}})) writeFileSync(`${cwd}/data/${name}.json`,JSON.stringify(data));
    const result = spawnSync(process.execPath,[resolve('scripts/review-criteria.ts')],{cwd,encoding:'utf8'});
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/원문 확인 요청.*alpha, beta/);
    expect(result.stderr).not.toContain('a@b.co');
  } finally { rmSync(cwd,{recursive:true}); }
});
