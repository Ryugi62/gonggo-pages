// §65 공고를 고른 다음의 부가 기능(12/16 사용자 확장 목표) — 공고별 팀원 찾기·모집 · 공고별 초안(작성·편집·재개)/요건 검토 · 공고별 달력.
// 공고 상세 한 묶음(「이 공고로 할 수 있어요」), 판정은 application/listingActions.ts·draftEditor.ts 한 곳. 가짜 버튼 0: 행마다 실제로 열리는 화면·파일.
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { teamHref, draftHref, actionRows } from '../src/application/listingActions.ts';
import { draftKey, editorMode, docSectionsText } from '../src/application/draftEditor.ts';
import type { PublicListing } from '../src/domain/listing.ts';

const L = (o: Partial<PublicListing> = {}): PublicListing => ({
  slug: 'ai-1', name: '대학생 AI 아이디어 공모전', category: '공모전', kind: '공모전', deadline: '2027-01-20', deadlineTime: null, rolling: false,
  url: 'https://ex.org/a', organizer: '한국관광공사', prize: '대상 300만원', eligibilityQuote: '대학생', tags: ['대학생'], constraints: { minAge: null, maxAge: null, studentOnly: true, region: null, business: null, open: false }, aiUse: 'UNSTATED', clauses: [],
  ...o,
} as PublicListing);
const SITE = 'https://gonggo.oaksoo.com';

describe('행이 가는 곳', () => {
  it('팀원 찾기 = 이 공고로 모집(/team/?g=), 초안 = 이 공고 편집기(/start/draft/?g=)', () => {
    expect(teamHref('ai-1')).toBe('/team/?g=ai-1');
    expect(draftHref('ai-1')).toBe('/start/draft/?g=ai-1');
  });
});

describe('초안 편집기 판정 — 기존 금지·무료 규칙 그대로', () => {
  it('AI 금지·평가항목 없음 = 요건 검토(생성 0)', () => {
    expect(editorMode({ gate: 'ai_forbidden', framesOpened: ['ai-1'], slug: 'ai-1' })).toBe('review');
    expect(editorMode({ gate: 'no_criteria', framesOpened: ['ai-1'], slug: 'ai-1' })).toBe('review');
  });
  it('이 공고 준비 틀을 기존 규칙(무료 1개)으로 연 기기만 편집, 아니면 잠김 → 준비 틀 화면으로(새 결제 경로 0)', () => {
    expect(editorMode({ gate: null, framesOpened: ['ai-1'], slug: 'ai-1' })).toBe('edit');
    expect(editorMode({ gate: null, framesOpened: ['other'], slug: 'ai-1' })).toBe('locked');
    expect(editorMode({ gate: null, framesOpened: [], slug: 'ai-1' })).toBe('locked');
  });
  it('저장 키는 공고마다, 복사 글은 머리말 + 본문', () => {
    expect(draftKey('ai-1')).toBe('gk_draft:ai-1');
    expect(docSectionsText([{ heading: '창의성', body: '- 쓸 것: a' }, { heading: '완성도', body: 'b' }])).toBe('## 창의성\n- 쓸 것: a\n\n## 완성도\nb');
  });
});

describe('화면 구조', () => {
  it('상세 「이 공고로 할 수 있어요」 = DetailFit 스크립트가 actionRows로 그린다 — 정적 HTML 0바이트(상세 ≤40KB, 가장 큰 상세가 이미 40,930B)', () => {
    const d = readFileSync('src/pages/g/[slug].astro', 'utf8');
    const fit = readFileSync('src/components/DetailFit.astro', 'utf8');
    expect(d).not.toContain('ListingActions');
    expect(fit).toContain('actionRows(');
    expect(fit).toContain("'acts-h'");
  });
  it('초안 편집기 화면이 있다(색인 제외), 아이디어·생성·편집·자동 저장·복사·요건 검토 꼴', () => {
    expect(existsSync('src/pages/start/draft/index.astro')).toBe(true);
    const e = readFileSync('src/components/DraftEditor.astro', 'utf8');
    for (const id of ['id="idea"', 'id="gen"', 'id="sections"', 'id="saved-at"', 'id="copy-all"', 'id="review"', 'id="locked"']) expect(e, id).toContain(id);
    expect(e).toContain('draftIdeaProblem(');
    expect(e).toContain('parseDraftDoc(');
    expect(e).toContain('reviewChecklist(');
    expect(e).toContain('editorListing(await draftSource(shelfDetailUrl(slug)), slug)');   // 금지 근거가 kit 원문(aiBanQuote)에만 있는 공고도 요건 행 — 상세 JSON의 raw.kit으로(12/21: 전체 묶음 505KB 안 받음)
  });
});

describe('준비 틀 → 편집기 길(잠김에서 온 사람 막다른 길 0)', () => {
  it('준비 틀 화면에 편집기 행(to-editor) — 편집기와 같은 판정으로만 보인다', () => {
    const f = readFileSync('src/components/StartFrame.astro', 'utf8');
    expect((f.match(/class="draft-has to-editor"/g) ?? []).length).toBe(2);
    expect(f).toContain('draftHref(slug)');
    expect(f).toMatch(/opened\.includes\(slug\)/);
  });
});

describe('행 목록(actionRows) — 판정은 기존 규칙 그대로', () => {
  it('팀 대회(TEAM 조항)만 팀원 행, 초안 금지면 요건 검토 — 달력 행은 만들지 않는다(사용자 몫 12/16 19:26)', () => {
    const team = actionRows({ slug: 'ai-1', team: true, gate: null });
    expect(team.map((x) => x.kind)).toEqual(['team', 'draft']);
    expect(team[0]!.href).toBe('/team/?g=ai-1');
    const ban = actionRows({ slug: 'ai-1', team: false, gate: 'ai_forbidden' });
    expect(ban.map((x) => [x.kind, x.label])).toEqual([['review', '요건 검토']]);
  });
});

it('마감일이 있을 때만 같은 공고의 일정 파일을 하나 내려받는다',()=>{
  const rows=(deadline:string|null)=>actionRows({slug:'contest-a',team:true,gate:null,deadline});
  expect(rows('2026-12-19').map(x=>x.kind)).toEqual(['team','ics','draft']);
  expect(rows('2026-12-19')[1].href).toBe('/cal/g/contest-a.ics');
  expect(rows(null).map(x=>x.kind)).toEqual(['team','draft']);
  expect(readFileSync('src/components/DetailFit.astro','utf8')).toContain('a.download');
});
