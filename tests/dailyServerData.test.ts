import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { keepLongerQuotes } from '../scripts/criteria-originals.ts';
// SPEC §66 — 매일 회차가 팀 모집·AI 초안 목록도 갱신한다. 사이트 폴더(app-data)에 함께 실어 새 열쇠·서버 명령이 필요 없다.
const pkg = JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: Record<string, string> };
const sh = readFileSync('deploy/aws/deploy-team-api.sh', 'utf8');
describe('§66 서버 목록을 사이트와 함께', () => {
  it('빌드가 app-data에 팀·초안 목록을 만든다', () => expect(pkg.scripts.build).toContain('DRAFT_OUT=dist/app-data node scripts/export-draft-input.ts'));
  it('팀 서버는 사이트 폴더를 읽기 전용으로 붙인다', () => {
    expect(sh).toContain('-v $R/site:/site:ro');
    expect(sh).toContain('LIVE_DATA=/site/app-data');
  });
  it('원문이 없는 회차에서도 이미 길게 읽어 둔 평가 인용을 잃지 않는다', () => {
    const l = { slug: 'a', url: 'u', kit: { criteriaQuote: '창의성 30점, 완성도…' } };
    const out = keepLongerQuotes([l, { ...l, slug: 'b' }], { a: '창의성 30점, 완성도 40점, 확산성 30점', b: '전혀 다른 글 전혀 다른 글 전혀 다른' });
    expect(out[0].kit.criteriaQuote).toBe('창의성 30점, 완성도 40점, 확산성 30점');
    expect(out[1].kit.criteriaQuote).toBe(l.kit.criteriaQuote);
  });
});
