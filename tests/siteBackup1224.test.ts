import { describe, it, expect } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// §74 되돌릴 사본은 최근 3개만 — 진짜 폴더로 돌린다
const script = join(process.cwd(), 'deploy/aws/site-backup.sh');
const sh = readFileSync('deploy/aws/deploy.sh', 'utf8');
const wait = () => new Promise((r) => setTimeout(r, 1100)); // 만든 때는 초 단위

const mk = () => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'sb-')));
  mkdirSync(join(d, 'site'));
  writeFileSync(join(d, 'site/index.html'), 'live');
  for (const keep of ['logs', 'team-data', 'team-api.prev-1', 'conf.prev-1']) {
    mkdirSync(join(d, keep));
    writeFileSync(join(d, keep, 'a'), 'x');
  }
  return d;
};
const addCopy = (d: string, name: string) => {
  mkdirSync(join(d, `site.prev-${name}`));
  writeFileSync(join(d, `site.prev-${name}`, 'index.html'), name);
};
const run = (d: string, args: string[], inUse = 'true') =>
  spawnSync('bash', [script, args[0]!, d, ...args.slice(1)], { encoding: 'utf8', env: { ...process.env, IN_USE_CMD: inUse } });
const copies = (d: string) => readdirSync(d).filter((f) => f.startsWith('site.prev-')).sort();

describe('§74 되돌릴 사본', () => {
  it('AC-74-1 새로 뜨고 만든 때로 최근 3개만 남긴다(이름과 고친 때는 안 본다), 지운 것은 기록에 남는다', async () => {
    const d = mk();
    for (const n of ['z-first', 'y-second', 'a-third', 'b-fourth']) { addCopy(d, n); await wait(); }
    utimesSync(join(d, 'site.prev-z-first'), new Date(4e12), new Date(4e12));
    const r = run(d, ['backup', '20261225-0900']);
    expect(r.status, r.stderr).toBe(0);
    expect(copies(d)).toEqual(['site.prev-20261225-0900', 'site.prev-a-third', 'site.prev-b-fourth']);
    expect(readFileSync(join(d, 'site.prev-20261225-0900/index.html'), 'utf8')).toBe('live');
    expect(readFileSync(join(d, 'site/index.html'), 'utf8')).toBe('live');
    for (const k of ['logs/a', 'team-data/a', 'team-api.prev-1/a', 'conf.prev-1/a']) expect(existsSync(join(d, k)), k).toBe(true);
    const log = readFileSync(join(d, 'site-backup.log'), 'utf8');
    expect(log).toMatch(/site\.prev-z-first/);
    expect(log).toMatch(/site\.prev-y-second/);
  });
  it('AC-74-2 3개 이하면 안 지우고, 링크는 건드리지 않는다', () => {
    const d = mk();
    addCopy(d, 'one');
    symlinkSync(join(d, 'site'), join(d, 'site.prev-link'));
    expect(run(d, ['prune']).status).toBe(0);
    expect(copies(d)).toEqual(['site.prev-link', 'site.prev-one']);
  });
  it('AC-74-3 컨테이너가 쓰는 사본은 남기고, 쓰는지 못 알아내거나 기록을 못 적으면 하나도 안 지운다', async () => {
    const d = mk();
    for (const n of ['1', '2', '3', '4', '5']) { addCopy(d, n); await wait(); }
    expect(run(d, ['prune'], 'false').status).not.toBe(0);
    expect(copies(d)).toHaveLength(5);
    mkdirSync(join(d, 'site-backup.log'));
    expect(run(d, ['prune']).status).not.toBe(0);
    expect(copies(d)).toHaveLength(5);
    const e = mk();
    for (const n of ['1', '2', '3', '4', '5']) { addCopy(e, n); await wait(); }
    expect(run(e, ['prune'], `echo ${join(e, 'site.prev-1')}`).status).toBe(0);
    expect(copies(e)).toEqual(['site.prev-1', 'site.prev-3', 'site.prev-4', 'site.prev-5']);
  }, 30000);
  it('AC-74-4 deploy.sh는 웹 폴더를 바꾸기 전에 사본을 뜬다', () => {
    const at = sh.indexOf('deploy/aws/site-backup.sh');
    expect(at).toBeGreaterThan(-1);
    expect(at).toBeLessThan(sh.indexOf('rsync -az --delete dist/'));
  });
});
