import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { deadlineEvent, deadlineEvents, googleAddUrl } from '../src/domain/ics.ts';
import { searchDescription } from '../src/domain/searchLanding.ts';
import { deadlineLabel, leadSummary } from '../src/domain/aiCitation.ts';
import { axisFacts } from '../src/domain/readFacts.ts';
import { renderSubDigest } from '../src/application/subDigest.ts';

const SITE = 'https://gonggo.oaksoo.com', T = '2026-12-28';
const mk = (o: Record<string, unknown> = {}) => ({ slug: 'a', name: 'A 공모전', category: '공모전', kind: '공모', deadline: '2026-12-31', deadlineTime: '00:00', rolling: false, url: 'https://x.test/a', organizer: '창원시', prize: null, eligibilityQuote: null, tags: [], constraints: {}, clauses: [], aiUse: 'UNSTATED', ...o }) as any;
const texts = (l: any): string[] => {
  const ev = deadlineEvent(l, SITE)!, brief = deadlineEvent(l, SITE, { brief: true })!;
  return [ev.summary, ev.description, brief.description, decodeURIComponent(googleAddUrl(ev)), searchDescription(l), deadlineLabel(l, T)!, leadSummary(l)[0], axisFacts(l, T).polish, renderSubDigest([l], T, SITE, { name: 'n', email: 'e' })];
};

describe('SPEC §101 마감 시각 00:00은 어떤 글에도 쓰지 않는다', () => {
  it('00:00이면 날짜만', () => { for (const t of texts(mk())) expect(t).not.toContain('00:00'); });
  it('진짜 시각은 그대로 쓴다', () => {
    const t = texts(mk({ deadlineTime: '18:00' }));
    [0, 1, 2, 4, 5, 6, 7, 8].forEach((i) => expect(t[i], String(i)).toContain('18:00'));
  });
  it('부문마다 마감이 다른 공고의 일정도 같다', () => {
    const evs = deadlineEvents(mk({ tracks: [{ label: '1차', deadline: '2026-12-30', time: '00:00' }, { label: '2차', deadline: '2026-12-31', time: '00:00' }] }), SITE, T);
    expect(evs).toHaveLength(2);
    expect(JSON.stringify(evs)).not.toContain('00:00');
  });
  it('시각을 글에 바로 붙이는 코드가 없다 — 모두 timeTail을 거친다', () => {
    const files = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${d}/${e.name}`) : /\.(ts|astro)$/.test(e.name) ? [`${d}/${e.name}`] : []));
    const raw = files('src').filter((f) => /deadlineTime \? (` \$\{|' ' \+)/.test(readFileSync(f, 'utf8')));
    expect(raw).toEqual([]);
  });
});
