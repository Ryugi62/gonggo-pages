import { describe, it, expect } from 'vitest';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { countLandings } from '../src/application/visitCount.ts';
import { edgeFilesSince, edgeReadAllCommand, edgeSpanCommand, edgeSpanFiles, spanOf } from '../src/application/edgeLogs.ts';
import { dayRows, mergeLedger, parseLedger, renderLedger, withPosts } from '../src/application/visitLedger.ts';

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.5 Mobile/15E148 Safari/604.1';
const edge = (t: string, ip: string, uri: string, ref = '') => JSON.stringify({ ts: Date.parse(t) / 1000, status: 200, request: { client_ip: ip, method: 'GET', host: 'gonggo.oaksoo.com', uri, headers: {
  'User-Agent': [UA], 'Accept-Language': ['ko-KR'], 'Sec-Fetch-Mode': ['navigate'], ...(ref ? { Referer: [ref] } : {}) } } });
const Q = '?utm_source=naver_blog&utm_medium=organic&utm_campaign=';
const log = [
  edge('2026-12-23T00:05:00+09:00', '1.1.1.1', '/g/a/', 'https://search.naver.com/'),
  edge('2026-12-23T10:00:00+09:00', '1.1.1.2', `/g/a/${Q}blog_kpr`),
  edge('2026-12-23T10:01:00+09:00', '1.1.1.2', `/g/a/${Q}blog_kpr`), // 새로고침
  edge('2026-12-23T10:02:00+09:00', '1.1.1.2', `/g/b/${Q}blog_open27`), // 같은 사람이 다른 글로도 옴
  edge('2026-12-23T23:55:00+09:00', '1.1.1.3', `/g/b/${Q}blog_open27`),
  edge('2026-12-24T09:00:00+09:00', '1.1.1.2', `/g/a/${Q}%E0%A4%A`), // 깨진 값에도 안 멈춘다
].join('\n');
const o = { since: '2026-12-22', selfIps: [] };

describe('글마다(utm_campaign) 사람 방문', () => {
  it('한 사람은 글마다 하루 1, 블로그는 blog로 나뉜다', () => {
    const r = countLandings(log, o);
    expect(r.visitors).toBe(4);
    expect(r.byCampaign).toEqual({ blog_kpr: 1, blog_open27: 2, other: 1 });
    expect(r.bySource).toEqual({ naver: 1, blog: 3 });
    expect(r.days['2026-12-23']).toEqual({ visitors: 3, pageviews: 5, bySource: { naver: 1, blog: 2 }, byCampaign: { blog_kpr: 1, blog_open27: 2 } });
  });
});

describe('날짜별 장부', () => {
  const now = '2026-12-24 09:10';
  const at = (t: string) => Date.parse(`${t}+09:00`) / 1000;
  const span = { first: at('2026-12-23T00:00:00'), last: at('2026-12-24T09:05:00') };
  it('조용한 밤에도 기록 파일의 첫·끝 시각으로 온종일을 정한다', () => {
    const t = edge('2026-12-23T10:00:00+09:00', '1.1.1.1', '/');
    expect(dayRows(t, o, now, { first: at('2026-12-22T20:00:00'), last: at('2026-12-24T09:05:00') }).map((r) => [r.day, r.visitors, r.scope]))
      .toEqual([['2026-12-22', 0, '일부'], ['2026-12-23', 1, '온종일'], ['2026-12-24', 0, '일부']]);
  });
  it('자정에서 1초라도 모자라면 일부다', () => {
    const scope = (first: string, last: string) => dayRows(log, o, now, { first: at(first), last: at(last) })[0].scope;
    expect(scope('2026-12-23T00:00:01', '2026-12-24T09:00:00')).toBe('일부');
    expect(scope('2026-12-23T00:00:00', '2026-12-23T23:59:59')).toBe('일부');
    expect(scope('2026-12-23T00:00:00', '2026-12-24T00:00:00')).toBe('온종일');
  });
  it('들어온 사람이 없는 글도 올린 날부터 0으로 남는다', () => {
    const rows = dayRows(log, o, now, { first: at('2026-12-22T20:00:00'), last: at('2026-12-24T09:05:00') });
    expect(rows[0].byCampaign).toEqual({});
    expect(rows[1].byCampaign).toEqual({ blog_kpr24: 0, blog_open27: 2, blog_lotte27: 0, blog_kpr: 1 });
    expect(rows[2].byCampaign).toEqual({ blog_kpr24: 0, blog_open27: 0, blog_lotte27: 0, other: 1 });
    expect(withPosts({ blog_kpr24: 3 }, '2026-12-24')).toEqual({ blog_kpr24: 3, blog_open27: 0, blog_lotte27: 0 });
  });
  it('온종일 기록이 있는 날과 일부만 있는 날을 가른다', () => {
    const rows = dayRows(log, o, now, span);
    expect(rows.map((r) => [r.day, r.visitors, r.scope])).toEqual([['2026-12-23', 3, '온종일'], ['2026-12-24', 1, '일부']]);
  });
  it('방문이 0명인 날도 줄이 남는다', () => {
    const t = [edge('2026-12-23T00:01:00+09:00', '1.1.1.1', '/x.css'), edge('2026-12-23T23:59:00+09:00', '1.1.1.1', '/x.css')].join('\n');
    expect(dayRows(t, o, now, span).slice(0, 1)).toMatchObject([{ day: '2026-12-23', visitors: 0, scope: '온종일' }]);
  });
  it('기록이 지워진 뒤 다시 재도 앞날 숫자가 줄지 않는다', () => {
    const [full] = dayRows(log, o, now, span);
    const less = { ...full, visitors: 1, scope: '일부' as const };
    expect(mergeLedger([full], [less])).toEqual([full]);
    expect(mergeLedger([less], [full])).toEqual([full]);
    expect(mergeLedger([{ ...less, visitors: 5 }], [less])[0].visitors).toBe(5);
  });
  it('적고 다시 읽으면 같다', () => {
    const rows = dayRows(log, o, now, span);
    expect(parseLedger(renderLedger(rows))).toEqual(rows);
  });
});

describe('접속 기록 보관', () => {
  it('두 주소 모두 90일 보관, 새 파일 이름', () => {
    const c = readFileSync('deploy/aws/gonggo.caddy', 'utf8');
    expect(c.match(/output file \/data\/logs\/gonggo-access-keep\.log/g)).toHaveLength(2);
    expect(c.match(/roll_keep_for 90d/g)).toHaveLength(2);
    expect(c.match(/roll_keep 2000/g)).toHaveLength(2);
  });
  it('기간 앞에 닫힌 파일은 건너뛰고, 이름이 이상하면 안 읽는다', () => {
    const n = ['gonggo-access.log', 'gonggo-access-keep.log', 'gonggo-access-keep-2026-12-20T01-00-00.000-size.log.gz', 'gonggo-access-keep-2026-12-22T16-00-00.000-size.log.gz', 'seatdiff-access.log'];
    expect(edgeFilesSince(n, '2026-12-23')).toEqual([n[0], n[1], n[3]]);
    expect(() => edgeReadAllCommand(['a;rm.log'])).toThrow();
  });

  it('기간 바로 앞에 닫힌 파일까지 보고 첫·끝 시각을 읽는다. 한 파일이라도 못 읽으면 멈춘다', () => {
    const [a, b, c, live] = ['gonggo-access-2026-12-21T01-00-00.000-size.log.gz', 'gonggo-access-keep-2026-12-22T14-59-59.000-size.log.gz', 'gonggo-access-keep-2026-12-23T16-00-00.000-size.log.gz', 'gonggo-access-keep.log'];
    expect(edgeSpanFiles([a, b, c, live], '2026-12-23')).toEqual([b, c, live]);
    expect(edgeSpanFiles([c, live], '2026-12-23')).toEqual([c, live]);
    const d = mkdtempSync(join(tmpdir(), 'edge-'));
    try {
      const l = (t: number) => `{"level":"info","ts":${t}.5,"request":{"uri":"/?x=\\"ts\\":9"}}\n`;
      execFileSync('bash', ['-c', `gzip > '${d}/${c}'`], { input: l(100) + l(150) + l(200) });
      writeFileSync(join(d, live), l(201));
      writeFileSync(join(d, 'gonggo-access.log'), '');
      const run = (names: string[]) => spawnSync('bash', ['-c', edgeSpanCommand(names, d)], { encoding: 'utf8' });
      const ok = run([c, live, 'gonggo-access.log']);
      expect(ok.status).toBe(0);
      expect(spanOf(ok.stdout)).toEqual({ first: 100.5, last: 201.5 });
      writeFileSync(join(d, b), 'not gzip');
      expect(run([b, live]).status).not.toBe(0);
      expect(() => spanOf('')).toThrow();
    } finally { rmSync(d, { recursive: true, force: true }); }
  });

  it('서버 상자 안이 아니라 바깥에서 읽고, 한 파일이라도 못 읽으면 멈춘다(12/24 압축 풀기 613개가 상자에 쌓여 조용히 적게 셈)', () => {
    const d = mkdtempSync(join(tmpdir(), 'edge-'));
    try {
      const line = edge('2026-12-23T10:00:00+09:00', '1.2.3.4', '/');
      writeFileSync(join(d, 'gonggo-access-keep.log'), line + '\n');
      execFileSync('bash', ['-c', `echo '${line}' | gzip > ${d}/gonggo-access-keep-2026-12-23T01-00-00.000-size.log.gz`]);
      writeFileSync(join(d, 'gonggo-access-keep-2026-12-23T02-00-00.000-size.log.gz'), 'not gzip');
      const good = ['gonggo-access-keep-2026-12-23T01-00-00.000-size.log.gz', 'gonggo-access-keep.log'];
      const cmd = edgeReadAllCommand(good, d);
      expect(cmd).not.toContain('docker exec');
      expect(cmd).not.toContain('|| true');
      const ok = spawnSync('bash', ['-c', cmd], { encoding: 'utf8' });
      expect(ok.status).toBe(0);
      expect(ok.stdout.trim().split('\n')).toHaveLength(2);
      const none = spawnSync('bash', ['-c', edgeReadAllCommand(['gonggo-access-keep.log'], d).replace("'/'", "'/x'")], { encoding: 'utf8' });
      expect(none.status).toBe(0);
      const bad = spawnSync('bash', ['-c', edgeReadAllCommand([good[0], 'gonggo-access-keep-2026-12-23T02-00-00.000-size.log.gz', good[1]], d)], { encoding: 'utf8' });
      expect(bad.status).not.toBe(0);
      const gone = spawnSync('bash', ['-c', edgeReadAllCommand(['gonggo-access-keep-2026-12-01T00-00-00.000-size.log.gz'], d)], { encoding: 'utf8' });
      expect(gone.status).not.toBe(0);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
});
