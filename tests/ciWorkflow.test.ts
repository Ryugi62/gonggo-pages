import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { siteGap } from '../scripts/site-gap.ts';

// SPEC §60 AC-60-5 — 매일 공급 워크플로의 계약(화면 잠금·배포 범위·자료 커밋)과 CI용 core 사본
const wf = existsSync('.github/workflows/daily.yml') ? readFileSync('.github/workflows/daily.yml', 'utf8') : '';

describe('AC-60-5 daily.yml', () => {
  it('매일 06:10 KST(21:10 UTC) + 수동 실행 + 쓰기 권한', () => {
    expect(wf).toContain("cron: '10 21 * * *'");
    expect(wf).toContain('workflow_dispatch');
    expect(wf).toMatch(/permissions:\s*\n\s+contents: write/);
  });
  it('예약이 빠지거나 실패한 날은 둘째 예약이 돌고, 오늘 성공한 회차가 있으면 쉰다(AC-60-8)', () => {
    expect([...wf.matchAll(/- cron: '([^']+)'/g)].map((m) => m[1])).toEqual(['10 21 * * *', '40 23 * * *']);
    expect(wf).toMatch(/permissions:\s*\n\s+contents: write\s*\n\s+actions: read/);
    expect(wf).toMatch(/supply:\n\s+needs: need\n\s+if: needs\.need\.outputs\.go == 'true'/);
    const script = wf.split('run: | # 오늘 돌 차례인지\n')[1].split('\n  supply:')[0].replace(/^ {10}/gm, '');
    const go = (event: string, gh: string) => {
      const dir = mkdtempSync(join(tmpdir(), 'need-'));
      try {
        writeFileSync(join(dir, 'gh'), `#!/bin/sh\n${gh}\n`, { mode: 0o755 });
        execFileSync('bash', ['-e', '-c', script], { env: { PATH: `${dir}:${process.env.PATH}`, EVENT: event, REPO: 'a/b', GITHUB_OUTPUT: join(dir, 'out') } });
        return readFileSync(join(dir, 'out'), 'utf8').trim();
      } finally { rmSync(dir, { recursive: true }); }
    };
    expect(go('schedule', 'echo 0')).toBe('go=true');
    expect(go('schedule', 'echo 1')).toBe('go=false');
    expect(go('schedule', 'exit 1')).toBe('go=true'); // 못 물으면 도는 쪽
    expect(go('workflow_dispatch', 'echo 1')).toBe('go=true');
  });
  it('순서: 수집 → 내보내기 → 시험 → 빌드 → dist 시험 → 화면 잠금 → 배포 → 색인 → 자료 커밋', () => {
    const order = ['collector/collect.py', 'node scripts/fill-eligibility.ts', 'node scripts/export.ts', 'npm test', 'npm run build', 'npm run test:dist', 'ux-passed', 'rsync', 'npm run indexnow', 'git push'];
    let at = -1;
    for (const k of order) {
      const i = wf.indexOf(k, at + 1);
      expect(i, k).toBeGreaterThan(at);
      at = i;
    }
  });
  it('시각은 단위 시험 뒤, 만들기 전에 한 번 고정해 만들기와 완성본 시험이 같이 쓴다', () => {
    const at = ['- run: npm test', 'GK_TODAY=$(TZ=Asia/Seoul date +%F)" >> "$GITHUB_ENV"', 'GK_NOW=$(TZ=Asia/Seoul date +%H:%M)" >> "$GITHUB_ENV"', 'npm run build', 'npm run test:dist'].map((k) => wf.indexOf(k));
    expect(at.every((x, i) => x > (at[i - 1] ?? 0))).toBe(true);
  });
  it('화면 잠금 — ux-passed 뒤 src·public·astro.config 변경이면 배포 건너뜀 + 안내 문구', () => {
    expect(wf).toContain('git diff --quiet "$PASSED" HEAD -- src public astro.config.mjs');
    const skipped = [...wf.matchAll(/':!(src\/[^']+)'/g)].map((m) => m[1]);
    expect(skipped).toEqual(['src/application/visitCount.ts', 'src/application/visitLedger.ts', 'src/application/edgeLogs.ts']);
    // 화면이 이 파일을 쓰기 시작하면 잠금이 새므로 여기서 막는다
    const users = (readdirSync('src', { recursive: true }) as string[]).filter((f) => /\.(ts|astro|mjs)$/.test(f) && !skipped.includes(`src/${f}`))
      .filter((f) => /from ['"][^'"]*\/(visitCount|visitLedger|edgeLogs)(\.ts)?['"]/.test(readFileSync(`src/${f}`, 'utf8')));
    expect(users).toEqual([]);
    expect(wf).toContain("git tag -l 'ux-passed*' --sort=-creatordate"); // 배포마다 새 표시(ux-passed-날짜) — 옛 표시 하나에 묶여 배포가 건너뛰어졌다(12/22)
    expect(wf).toContain('화면 변경 — 맥 배포 대기');
    expect(wf).toMatch(/if: steps\.lock\.outputs\.deploy == 'true'/);
  });
  it('배포는 서버 사이트 폴더에만(rrsync 제한 키) — deploy.sh·ssh 명령 실행 없음', () => {
    expect(wf).toContain('rsync -az --delete dist/ ubuntu@43.202.151.104:');
    expect(wf).toContain('secrets.GONGGO_DEPLOY_KEY');
    expect(wf).toContain('secrets.GONGGO_KNOWN_HOSTS');
    expect(wf).not.toMatch(/deploy\.sh|deploy:aws|\bssh\s+ubuntu/);
  });
  it('기업마당 길(§81) — 수집 앞에서 열고, 서버 명령 없이 기업마당 한 곳으로만, 안 열리면 바로 열어 회차는 계속', () => {
    expect(wf.indexOf('bash collector/bizinfo-road.sh')).toBeGreaterThan(0);
    expect(wf.indexOf('bash collector/bizinfo-road.sh')).toBeLessThan(wf.indexOf('collector/collect.py'));
    const road = readFileSync('collector/bizinfo-road.sh', 'utf8');
    expect(road).toMatch(/ssh -f -N /);
    expect([...road.matchAll(/ -[LRD] "?([^" ]+)/g)].map((m) => m[1])).toEqual(['127.0.0.1:443:$SITE:443']);
    expect(road).toContain('StrictHostKeyChecking=yes');
    expect(road).not.toMatch(/curl[^\n]* (-k|--insecure)/);
    expect(road.trimEnd().endsWith('exit 0')).toBe(true);
  });
  it('서울 서버로 돌아가는 곳은 이름만, 겹치지 않고, 저마다 127.0.0.x 하나씩(§98)', () => {
    const rows = readFileSync('collector/road-hosts.txt', 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
    for (const r of rows) expect(r, r).toMatch(/^[a-z0-9.-]+\.(kr|com|org|net|io)( 80)?$/);
    expect(new Set(rows.map((r) => r.split(' ')[0])).size).toBe(rows.length);
    expect(rows.length).toBeLessThan(250);
    expect(readFileSync('collector/bizinfo-road.sh', 'utf8')).toContain('ip_unprivileged_port_start=80'); // 443이면 80을 못 열어 길 전체가 안 열린다(12/28 시험)
    expect(rows).toEqual(expect.arrayContaining(['www.gov.kr', 'apis.data.go.kr', 'www.mss.go.kr', 'www.jinju.go.kr', 'announce.incheon.go.kr 80']));
  });
  it('같은 날 다시 돌아도 앞 회차의 새 공고를 이어 센다(12/25: 79개가 0개로)', () => {
    expect(wf).toContain('node scripts/keep-new-slugs.ts && KEEP_PREV=1');
  });
  it('기업마당에는 4초에 한 건(1초 1건이면 70건쯤에서 끊긴다)', () => {
    expect(siteGap('https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_1')).toBe(4000);
    expect(siteGap('https://www.wevity.com/?ix=1')).toBe(1100);
    for (const f of ['fill-eligibility', 'fill-body', 'check-deadlines']) expect(readFileSync(`scripts/${f}.ts`, 'utf8'), f).toMatch(/siteGap\((l\.)?url\) - \(Date\.now/);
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
  it('자료 양 기준은 회차에서 경고로 — 경고는 실행 요약에 남긴다(12/22)', () => {
    expect(wf).toMatch(/SUPPLY_ROUND: '1'/);
    expect(wf).toContain('supply-warnings.jsonl');
    expect(wf).toContain('GITHUB_STEP_SUMMARY');
  });
  it('받은 자격 칸을 자료와 함께 저장한다 — 다음 회차가 다시 받지 않게', () => {
    expect(wf).toMatch(/git add .*data\/fill\.jsonl data\/fill-miss\.json/);
    expect(wf).toMatch(/git add .*data\/youth-seen\.json/); // §105 — 온통청년에서 근거를 못 찾은 정책
  });
  it('맥 배포가 화면 통과 표시를 새로 남긴다', () => {
    const sh = readFileSync('deploy/aws/deploy.sh', 'utf8');
    expect(sh).toContain('git tag "$PASSED"');
    expect(sh).toContain('git push -q origin "refs/tags/$PASSED"');
    expect(sh).toContain('git status --porcelain -- src public astro.config.mjs');
  });
  it('LLM·유료 호출 없음', () => {
    expect(wf).not.toMatch(/anthropic|openai|gemini|ANTHROPIC_API_KEY|OPENAI/i);
  });
});

describe('core는 비공개 레포에서 받는다(공개 레포에 소스 사본 0)', () => {
  it('읽기 전용 배포 키로 Ryugi62/gonggokok를 받아 ../gonggokok로 옮긴다', () => {
    expect(wf).toContain('repository: Ryugi62/gonggokok');
    expect(wf).toContain('ssh-key: ${{ secrets.GONGGOKOK_CORE_KEY }}');
    expect(wf).toContain('mv gonggokok-src ../gonggokok');
    expect(wf.indexOf('mv gonggokok-src')).toBeLessThan(wf.indexOf('npm ci'));
  });
  it('vendor 사본 없음', () => expect(existsSync('vendor')).toBe(false));
});
