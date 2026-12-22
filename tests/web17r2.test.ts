// 12/08 웹 17회차 r1(78점·막힘 0) — AI 금지 인용 머리·검색 0건 해결 줄·「·」 앞 줄바꿈 금지·첫 화면 가운데·D-n 한 꼴·인용 막대 위계·후기 틀은 마감 지난 대회만.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DRAFT_COPY, aiBanExcerpt } from '@gonggokok/core';
import { banQuoteLine, nbspDot, freeLeftLineFor } from '../src/application/draftFlow.ts';
import { searchEmptyLine } from '../src/application/findFlow.ts';
import { awardCandidates } from '../src/application/awardFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');

describe('1 AI 금지 원문 인용은 AI 대목 머리부터', () => {
  const long = '제출 파일은 HWP로 하며 파일명 표기시 심사 제외 (반드시 HWP 한글파일로 제출) ③ 응모작은 AI를 활용한 사실이 밝혀지면 수상을 취소한다 ' + '가'.repeat(80);
  it('core aiBanExcerpt를 거친 뒤 줄이고, 「AI」가 앞 60자 안에 있다', () => {
    const line = banQuoteLine(long)!;
    expect(line.startsWith('원문: “')).toBe(true);
    expect(line).toContain(aiBanExcerpt(long)!.slice(0, 20));
    expect(line.indexOf('AI')).toBeGreaterThan(0);
    expect(line.indexOf('AI')).toBeLessThan(40);
  });
  it('짧은 인용·빈 값은 옛 꼴 그대로', () => {
    expect(banQuoteLine('AI 사용 금지')).toBe('원문: “AI 사용 금지”');
    expect(banQuoteLine(null)).toBeNull();
  });
});

describe('2 검색어가 있는 0건 빈 상태엔 해결 한 줄', () => {
  it('검색어가 있으면 해요체 해결 줄, 없으면 null', () => {
    expect(searchEmptyLine('xyz')).toBe('검색어를 바꾸거나 낱말 전체로 찾아 보세요');
    expect(searchEmptyLine('  ')).toBeNull();
  });
  it('FindScreen이 빈 상태 아래에 쓴다', () => {
    const s = src('src/components/FindScreen.astro');
    expect(s).toContain('searchEmptyLine(');
    expect(s).toContain('id="empty-hint"');
  });
});

describe('3 「 · 」 앞 줄바꿈 금지(nbsp) — 미니앱·어플과 같은 처리', () => {
  it('「·」 앞 공백만 nbsp로', () => {
    expect(nbspDot('가 · 나 · 다')).toBe('가 · 나 · 다');
    expect(nbspDot('가 나')).toBe('가 나');
  });
  it('무료 남음 줄은 core 한 문장(「·」 없음)', () => {
    expect(freeLeftLineFor('C', true)).toBe(DRAFT_COPY.draftFreeLeft);
    expect(DRAFT_COPY.draftFreeLeft).toBe('무료 1개는 그대로 있어요');   // core 0f93ea4 — 원인은 바로 위 draftFailNote 한 줄(웹 20회차 r1)
  });
  it('주 버튼 아래·무료 남음·상세 안내가 nbspDot을 거친다', () => {
    expect(src('src/components/StartPicks.astro')).toContain('nbspDot(');
    expect(src('src/components/StartFrame.astro')).toContain('nbspDot(');
    expect(src('src/components/DetailFit.astro')).toContain('nbspDot(');
  });
  it('맞는 대회 주 버튼 아래는 core 「무료 1개」 문장', () => {
    expect(DRAFT_COPY.draftFreeNotice).toBe('무료는 대회 1개예요 · 이 대회에 쓰면 다른 대회는 첫 항목만 보여요');
  });
});

describe('4 첫 화면 묶음은 세로 가운데', () => {
  it('PC 3열 모두 화면 폭에 따라 넓어진다',()=>{
    const s=src('src/pages/index.astro');
    expect(s).toContain('@media (min-width: 1100px)');
    expect(s).toContain('grid-template-columns: minmax(180px, 16fr) minmax(0, 46fr) minmax(0, 38fr)');
    expect(s).toContain('align-items: start');
  });
});

describe('6 남은 −1대 — 내 정보 해지 아래 빈칸·바꿔 보기 전환', () => {
  it('내 정보 안내 위 여백 24(해지 행 아래 빈칸 50 → 약 40 이하, 섹션 간격 하한)', () => {
    expect(src('src/components/MeScreen.astro')).toMatch(/\.notice \{ margin-top: 0;/);   // 23회차 r1: 두 접힘 행은 한 목록 — 사이 빈칸 없이 이어 붙여 위아래 여백이 같다(섹션 간 24는 목록 위에서 지킨다)
  });
  it('바꿔 보기로 카드가 바뀔 때 페이드 전환(감소 모션이면 끔)', () => {
    const s = src('src/components/StartPicks.astro');
    expect(s).toContain('@keyframes pick-in');
    expect(s).toContain('prefers-reduced-motion');
    expect(s).toMatch(/classList\.remove\('swap'\)/);
  });
});

describe('5 D-n 한 꼴 · 인용 막대 위계 · 후기 틀 마감 지난 대회만', () => {
  it('맞는 대회 D-n 배지는 찾기 목록과 같은 알약(회색 카드 바탕)', () => {
    const s = src('src/components/StartPicks.astro');
    expect(s).toMatch(/\n\s*\.bd \{[^}]*background: var\(--card\)/);
    expect(s).not.toContain('.head .bd:not(.soon):not(.warn)');
  });
  it('준비 화면 인용 막대 반복 없음 — 「쓸 것」만 본문, 나머지는 보조 글자', () => {
    const s = src('src/components/StartFrame.astro');
    expect(s).not.toMatch(/\.ms \{[^}]*border-left/);
    expect(s).toContain('ms-sub');
  });
  it('후기 틀 후보는 풀 전체(18회차 r1: 「마감 지난 대회만」은 풀에 지난 공고가 0건이라 늘 비어 되돌림)', () => {
    const pool = [
      { slug: 'a', name: '가', organizer: null, category: '공모전', deadline: '2026-12-20' },
      { slug: 'b', name: '나', organizer: null, category: '공모전', deadline: '2026-11-01' },
      { slug: 'c', name: '다', organizer: null, category: '공모전', deadline: null },
    ];
    expect(awardCandidates(pool, ['a', 'b'], ['c'], '').map((l) => l.slug)).toEqual(['b', 'a', 'c']);
    expect(awardCandidates(pool, [], [], '가').map((l) => l.slug)).toEqual(['a']);
  });
});
