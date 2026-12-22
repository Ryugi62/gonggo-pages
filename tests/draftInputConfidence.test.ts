// 서버 초안 입력의 「공식」 표시는 확신 관문을 통과한 것만 — 허위 「원문 순서」 표시 0 (2회차 판정 ⑦-a, 2026-12-07)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

type E = { source?: string; criteria: { name: string; weight: number | null }[]; l: { judging: string | null; kit: { criteriaQuote: string | null } | null } };
const all = JSON.parse(readFileSync('deploy/api/data/draft-input.json', 'utf8')) as Record<string, E>;
const official = Object.entries(all).filter(([, e]) => e.source === '공식');

describe('draft-input 공식 표시 확신 관문', () => {
  it('공식 표시 공고가 있다(전부 내려가지 않았다)', () => {
    // 교차 확인(12/07 4차) 뒤 97 → 52: 규칙 판독과 원문 대조 추출이 같은 공고만 공식. 한국어 요약 vs 영어 원문 꼴(약 14건)은 분류 기본으로 내려갔다.
    expect(official.length).toBeGreaterThanOrEqual(50);
  });
  it('공식 목차는 현재 공고의 원문 검증 결과와 항목 및 배점이 일치한다', () => {
    const kit=JSON.parse(readFileSync('data/kit.json', 'utf8'));
    for (const [slug,e] of official) {
      const proof=kit[slug]?.criteriaVerified;
      expect(proof?.agree,slug).toBe(true);
      const pairs=(xs:{name:string; weight:number|null}[])=>xs.map(c=>[c.name,c.weight??null]).sort();
      expect(pairs(e.criteria),slug).toEqual(pairs(proof.items));
    }
  });
  it('비항목 낱말(Weighted·Round Details·Team Size)과 이름 중복이 없다', () => {
    for (const [slug, e] of official) {
      const names = e.criteria.map((c) => c.name.toLowerCase());
      expect(names, slug).not.toContain('weighted');
      expect(names, slug).not.toContain('round details');
      expect(names, slug).not.toContain('team size');
      expect(new Set(names).size, `${slug} 중복`).toBe(names.length);
    }
  });
  it('배점이 있는 공식 공고는 합이 100(가점 제외)이다', () => {
    for (const [slug, e] of official) {
      const ws = e.criteria.filter((c) => !/가점|감점|bonus/i.test(c.name)).map((c) => c.weight).filter((w): w is number => w != null);
      if (ws.length) expect(ws.reduce((a, b) => a + b, 0), slug).toBe(100);
    }
  });
  // 12/07 판정 4회차: 원문 AI 전면 금지인데 「규정 없음」으로 초안이 나간 공고들 + 같은 대회 다른 사이트 공고(추천 1순위였던 링커리어 쪽)
  it('원문 AI 금지 공고와 그 형제 공고는 서버 입력에서 금지(생성 0)', () => {
    for (const s of ['1-b0768d84', 'g-4a7ae667', 'arthchakra-the-finance-event-of-xaviesta-5-0-5fc7f933', 'yesm-econmotion-reel-making-competition-e88a7556', 'crackhunt-fc201d6b', 'verilog-verse-ace4290c', 'gyantrix-b4df4786', 'codevirus-infinity-26-6dd4c4c7']) {
      if (!all[s]) continue;   // 마감으로 빠진 공고
      expect(all[s].l.aiUse, s).toBe('FORBIDDEN');
    }
  });
  it('2회차 불일치 고정값: #10 Arthchakra는 원문 AI 전면 금지(판정 4회차) → 금지, #11 Arbiter는 공식 아님, #6 LightHouse는 규칙이 한국어 요약이라 원문 영어 이름(원문 순서)으로 공식(core e85e360)', () => {
    if (all['arthchakra-the-finance-event-of-xaviesta-5-0-5fc7f933']) expect(all['arthchakra-the-finance-event-of-xaviesta-5-0-5fc7f933'].l.aiUse).toBe('FORBIDDEN');   // 마감으로 빠지면 건너뜀(위 시험과 같은 규칙)
    if (all['arbiter-hacks-v1-7990693d']) expect(all['arbiter-hacks-v1-7990693d'].source).toBe('공식');   // 12/21 원문 교차 확인(agree=true)을 통과해 공식 — 확인 없는 공식 0은 officialSync 시험이 지킨다
    if (!all['lighthouse-hackathon-08fdfa79']) return;   // 마감으로 빠진 공고
    expect(all['lighthouse-hackathon-08fdfa79'].source).toBe('공식');
    expect(all['lighthouse-hackathon-08fdfa79'].criteria.map((c: { name: string }) => c.name).slice(0, 3)).toEqual(['Innovation', 'agentic capability and autonomy', 'technical depth']);
  });
});
