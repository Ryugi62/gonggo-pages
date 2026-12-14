import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

// SPEC §60 AC-60-5 — 매일 공급 워크플로의 계약(화면 잠금·배포 범위·자료 커밋)과 CI용 core 사본
const wf = existsSync('.github/workflows/daily.yml') ? readFileSync('.github/workflows/daily.yml', 'utf8') : '';

describe('AC-60-5 daily.yml', () => {
  it('매일 06:10 KST(21:10 UTC) + 수동 실행 + 쓰기 권한', () => {
    expect(wf).toContain("cron: '10 21 * * *'");
    expect(wf).toContain('workflow_dispatch');
    expect(wf).toMatch(/permissions:\s*\n\s+contents: write/);
  });
  it('순서: 수집 → 내보내기 → 시험 → 빌드 → dist 시험 → 화면 잠금 → 배포 → 색인 → 자료 커밋', () => {
    const order = ['collector/collect.py', 'node scripts/export.ts', 'npm test', 'npm run build', 'npm run test:dist', 'ux-passed', 'rsync', 'npm run indexnow', 'git push'];
    let at = -1;
    for (const k of order) {
      const i = wf.indexOf(k, at + 1);
      expect(i, k).toBeGreaterThan(at);
      at = i;
    }
  });
  it('화면 잠금 — ux-passed 뒤 src·public·astro.config 변경이면 배포 건너뜀 + 안내 문구', () => {
    expect(wf).toContain('git diff --quiet ux-passed HEAD -- src public astro.config.mjs');
    expect(wf).toContain('화면 변경 — 맥 배포 대기');
    expect(wf).toMatch(/if: steps\.lock\.outputs\.deploy == 'true'/);
  });
  it('배포는 서버 사이트 폴더에만(rrsync 제한 키) — deploy.sh·ssh 명령 실행 없음', () => {
    expect(wf).toContain('rsync -az --delete dist/ ubuntu@43.202.151.104:');
    expect(wf).toContain('secrets.GONGGO_DEPLOY_KEY');
    expect(wf).toContain('secrets.GONGGO_KNOWN_HOSTS');
    expect(wf).not.toMatch(/deploy\.sh|deploy:aws|\bssh\s+ubuntu/);
  });
  it('자료 커밋은 [skip ci], 화면 파일은 건드리지 않는다', () => {
    expect(wf).toContain('[skip ci]');
    expect(wf).toMatch(/git add data\/listings\.json data\/digest-dates\.json/);
    expect(wf).not.toMatch(/git add (-A|\.)/);
  });
  it('내보내기는 export.ts만 — export-prep(준비 틀 재료)는 원천 brief가 없어 data/prep.json을 비운다', () => {
    expect(wf).toContain('KEEP_PREV=1 OPPS_PATH=.cache/opps.jsonl node scripts/export.ts');
    expect(wf).not.toMatch(/export-prep|npm run export/);
    expect(wf).not.toContain('data/prep.json');
  });
  it('LLM·유료 호출 없음', () => {
    expect(wf).not.toMatch(/anthropic|openai|gemini|ANTHROPIC_API_KEY|OPENAI/i);
  });
});

describe('CI용 core 사본(vendor) — 맥 형제 폴더와 같다', () => {
  const sib = '../gonggokok/packages/core';
  const list = (d: string): string[] => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? list(join(d, f)).map((x) => join(f, x)) : [f]));
  it('vendor/gonggokok-core가 있다', () => {
    expect(existsSync('vendor/gonggokok-core/package.json')).toBe(true);
    expect(existsSync('vendor/gonggokok-core/src/index.ts')).toBe(true);
  });
  it.skipIf(!existsSync(`${sib}/src`))('src 전 파일이 형제 폴더와 바이트 동일', () => {
    const a = list(`${sib}/src`).sort();
    const b = list('vendor/gonggokok-core/src').sort();
    expect(b).toEqual(a);
    for (const f of a) expect(readFileSync(`vendor/gonggokok-core/src/${f}`, 'utf8') === readFileSync(`${sib}/src/${f}`, 'utf8'), f).toBe(true);
  });
});
