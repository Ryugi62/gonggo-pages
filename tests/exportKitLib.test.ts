// v5 빈칸 1 — 채점표 원문 글자 읽기(scripts/export-kit-lib.ts). 메인 세션 소유 시험.
import { describe, expect, it } from 'vitest';
import { decodeTwice, pageText } from '../scripts/export-kit-lib.ts';

describe('채점표 원문 글자 읽기', () => {
  it('unstop 공개 API JSON은 details 본문을 글자로 읽는다', () => {
    const raw = JSON.stringify({ data: { competition: { title: 'Hack', details: '<p>Judging Criteria</p><p>Impact &amp;ndash; 40%</p>' } } });
    expect(pageText(raw)).toContain('Judging Criteria Impact – 40%');
  });
  it('엔티티를 두 번 감싼 글자를 한 번 더 푼다', () => {
    expect(decodeTwice('A &ndash; B &amp; C')).toBe('A – B & C');
  });
  it('일반 HTML은 태그를 걷고 Next.js 데이터 안 본문도 붙인다', () => {
    const html = '<html><body><h1>공모전</h1><script id="__NEXT_DATA__" type="application/json">{"props":{"detail":"■ 심사기준 창의성 40점, 완성도 60점 그리고 이어지는 설명 문장입니다"}}</script></body></html>';
    const t = pageText(html);
    expect(t).toContain('공모전');
    expect(t).toContain('창의성 40점');
  });
  it('깨진 JSON은 빈 글자', () => {
    expect(pageText('{broken')).toBe('');
  });
});
