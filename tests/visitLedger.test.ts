import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { countLandings } from '../src/application/visitCount.ts';
import { edgeFilesSince, edgeReadAllCommand } from '../src/application/edgeLogs.ts';
import { dayRows, mergeLedger, parseLedger, renderLedger } from '../src/application/visitLedger.ts';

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
  it('온종일 기록이 있는 날과 일부만 있는 날을 가른다', () => {
    const rows = dayRows(log, o, now);
    expect(rows.map((r) => [r.day, r.visitors, r.scope])).toEqual([['2026-12-23', 3, '온종일'], ['2026-12-24', 1, '일부']]);
  });
  it('방문이 0명인 날도 줄이 남는다', () => {
    const t = [edge('2026-12-23T00:01:00+09:00', '1.1.1.1', '/x.css'), edge('2026-12-23T23:59:00+09:00', '1.1.1.1', '/x.css')].join('\n');
    expect(dayRows(t, o, now)).toMatchObject([{ day: '2026-12-23', visitors: 0, scope: '온종일' }]);
  });
  it('기록이 지워진 뒤 다시 재도 앞날 숫자가 줄지 않는다', () => {
    const [full] = dayRows(log, o, now);
    const less = { ...full, visitors: 1, scope: '일부' as const };
    expect(mergeLedger([full], [less])).toEqual([full]);
    expect(mergeLedger([less], [full])).toEqual([full]);
    expect(mergeLedger([{ ...less, visitors: 5 }], [less])[0].visitors).toBe(5);
  });
  it('적고 다시 읽으면 같다', () => {
    const rows = dayRows(log, o, now);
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
});
