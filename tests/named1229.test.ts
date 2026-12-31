// SPEC §114 — 원문이 사람도 받는 공고에 못 낸다고 하지 않는다. 실제 자료로 본다(규칙 시험은 공용 named1229)
import { describe, expect, it } from 'vitest';
import { canApply } from '../src/application/canApply.ts';
import { bizinfoWho } from '../src/domain/bodyElig.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';
import { openBody } from './_openBody.ts';

const all = readListings(LISTINGS_PATH).listings;
const says = (slug: string) => { const l = all.find((x) => x.slug === slug); return l && ['student', 'jobseeker', 'worker', 'prefounder', 'founder'].map((situation) => canApply(l as never, { situation }, l.eligibilityQuote).line); };
describe('AC-114 이름이나 원문이 사람도 받으면 확인', () => {
  it.each(['g-4a6fc127', '2026-099971ca', '2026-ai-73e2f1cf', '2026-koz-c4c4eaa6', '2026-pledis-auditio-bd909bd6', '2027-pledis-0396961b', 'g-3e6029b3'])('%s', (slug) => {
    const r = says(slug); if (r) expect(r).toEqual(Array(5).fill('공고문에서 확인해 주세요'));
  });
  it.each(['2026-58412c86', '2026-f7b5af5b', '2026-ca259d44', '2026-faba79f3'])('기업이나 소상공인만 받는 %s 는 그대로 못 내요', (slug) => {
    const r = says(slug); if (r) expect(r.slice(0, 4)).toEqual(Array(4).fill('못 내요'));
  });
  it('연구인력이 따로 신청하는 공고는 자격 줄과 공고 내용이 같은 글이다', () => {
    const l = all.find((x) => x.slug === '2026-39c499aa'); if (!l) return;
    expect(l.eligibilityQuote).toContain('(연구인력)');
    expect(says(l.slug)!.slice(0, 4)).toEqual(Array(4).fill('공고문에서 확인해 주세요'));
    const o = openBody(l.slug); if (o) expect(bizinfoWho(l.url, o.body.lines)).toEqual([l.eligibilityQuote]);
  });
});
