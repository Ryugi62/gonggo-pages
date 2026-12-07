// v5 빈칸 1 — 채점표 원문 글자 읽기(scripts/export-kit-lib.ts). 메인 세션 소유 시험.
import { describe, expect, it } from 'vitest';
import { decodeTwice, pageText, ruleText } from '../scripts/export-kit-lib.ts';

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

// 12/07 판정 4회차: AI 금지 문장이 본문 추출에 안 잡히고 원문 HTML 속 내장 데이터(스크립트 JSON 문자열)에만 있던 공고(Codevirus) — 금지 판독용 글자는 줄 단위로 둘 다
describe('ruleText — AI 금지 판독용 원문 글자(본문 + 스크립트 속 긴 문자열, 줄바꿈 보존)', () => {
  it('스크립트 JSON 문자열 속 규칙 줄을 줄바꿈과 함께 꺼낸다', () => {
    const raw = '<html><body><p>Overview</p><script>self.__d={"rules":"Copying is not allowed.\\nAI tools not allowed for prompting.\\nSubmit on time please, everyone."}</script></body></html>';
    const t = ruleText(raw);
    expect(t).toContain('Overview');
    expect(t.split('\n')).toContain('AI tools not allowed for prompting.');
  });
  it('JSON 원문(unstop)은 본문 + 다른 칸의 긴 문자열까지(Gyantrix: 금지 문장이 details 밖 칸에 있었다)', () => {
    const j = JSON.stringify({ data: { competition: { title: 'T', details: '<p>Rules</p>', overall_prizes: '', regnRequirements: { rules: '<li><p>Use of Google, AI tools, external assistance, or communication with other participants is <strong>strictly prohibited</strong>.</p></li>' } } } });
    const t = ruleText(j);
    expect(t).toContain(pageText(j));
    expect(t.split('\n').some((x) => x.includes('AI tools') && x.includes('strictly prohibited'))).toBe(true);
  });
});
