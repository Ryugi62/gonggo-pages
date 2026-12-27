// 12/23 정한 모양(디자이너) — 상세는 점핏 채용 상세를 따르고, 걷어 낸 자리와 초안 상태는 표대로
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { actionRows, resumeRow } from '../src/application/listingActions.ts';
import { banLineOf, banToneOf, draftView, ctaLabelFor } from '../src/application/draftFlow.ts';
import { WEB_DARK_VARS } from '@gonggokok/core';
const src = (p: string) => readFileSync(p, 'utf8');
const page = src('src/pages/g/[slug].astro'), fit = src('src/components/DetailFit.astro'), acts = src('src/components/DetailActs.astro');
const frame = src('src/components/StartFrame.astro'), editor = src('src/components/DraftEditor.astro'), wide = src('public/wide.css'), layout = src('src/layouts/Layout.astro');
const POLISH = 'AI는 자료 조사, 맞춤법 다듬기 같은 보조 용도로만 쓸 수 있고, AI가 쓴 글을 본문으로 올릴 수 없어요.';

describe('상세', () => {
  it('저장과 주 버튼은 할 일 묶음에 한 번씩만', () => {
    expect(acts.match(/id="save-btn"/g)).toHaveLength(1); expect(acts.match(/class="cta"/g)).toHaveLength(1);
    expect(fit).not.toContain('fit-acts'); expect(page).not.toContain('bottomCta='); expect(acts).toContain('aria-label={DETAIL_COPY.save}');
  });
  it('PC는 오른쪽 340 상자가 80 아래에 붙어 따라오고 1060 가운데', () => {
    expect(wide).toMatch(/grid-template-columns: minmax\(0, 1fr\) 340px/); expect(wide).toMatch(/column-gap: 80px/);
    expect(wide).toMatch(/position: sticky; top: 80px/); expect(wide).toContain('max-width: 1108px');
  });
  it('정보 줄: 값은 이름 옆 왼쪽, 줄 높이 44, 선 없음, 원문은 정보 줄에', () => {
    expect(fit).not.toContain('text-align: right'); expect(fit).toMatch(/\.irow \{[^}]*min-height: 44px/); expect(fit).not.toMatch(/\.irow \{[^}]*border-top/);
    expect(fit).toContain('class="iv-src out"');
  });
  it('질문 줄은 정보 줄 아래, 마감 표시는 위', () => {
    expect(fit.indexOf('fit-badge no')).toBeLessThan(fit.indexOf('class="info-rows"')); expect(fit.indexOf('id="fit-line"')).toBeGreaterThan(fit.indexOf('class="info-rows"'));
  });
  it('할 일 줄: 팀원 → 요건 검토(캘린더는 마감 줄 밑, §72). 초안 줄은 쓰던 것이 있을 때만', () => {
    expect(actionRows({ slug: 'a', team: true, gate: null, teamless: false }).map((r) => r.kind)).toEqual(['board', 'team']);
    expect(actionRows({ slug: 'a', team: false, gate: 'ai_forbidden', teamless: false }).map((r) => r.kind)).toEqual(['board', 'review']);
    expect(resumeRow('a')).toMatchObject({ kind: 'draft', label: '내 초안 이어 쓰기' });
  });
});
describe('다듬기만 되는 공고', () => {
  it('금지와 다른 글자와 색', () => {
    expect(banLineOf(POLISH, '공모전')).toBe('이 대회는 AI로 문장 다듬기만 할 수 있어요'); expect(banToneOf(POLISH)).toBe('warn');
    expect(banLineOf('AI 사용 금지', '공모전')).toBe('이 대회는 AI 사용이 금지돼 있어요'); expect(banToneOf('AI 사용 금지')).toBe('no');
    expect(page).toContain('aiBanLabel('); expect(ctaLabelFor('FORBIDDEN', null, '공모전')).toContain('준비 시작하기');
  });
});
it('PC 상자의 저장·공유 줄(높이 44)과 첫 할 일 줄은 8 떨어지고(§72), AI 표시는 글자만큼만 넓고, 다듬기는 주황', () => {
  expect(acts).toContain('@media (max-width: 899px) { .acts .rows { margin-top: 0; } }'); expect(wide).toMatch(/\.acts \.rows \{ margin-top: 8px/);
  expect(wide).toContain('> .ai-badge { justify-self: start; }'); expect(layout).toContain('.ai-badge.warn { background: var(--warn-bg); color: var(--warn); }');
});
describe('초안 상태', () => {
  it('초안 전에는 버튼과 같은 말을 되풀이하지 않는다', () => { expect(draftView({ ready: true, name: 'x', allowed: true, result: null })).toMatchObject({ state: 'M', note: null }); });
  it('3번 다 쓰면 흐린 버튼 없이 틀 복사하기만, 실패면 다시 만들기', () => {
    expect(frame).toContain('stopMaking()'); expect(frame).toContain('DRAFT_AGAIN'); expect(editor).toContain('DRAFT_AGAIN'); expect(editor).toContain('id="frame-bar"');
  });
  it('편집: 완료 글이 위에서 80', () => { expect(editor).toMatch(/#gen-msg \{ scroll-margin-top: 16px/); expect(layout).toContain('scroll-padding-top: 64px'); });
});
it('검은 테마는 더 진하게(웹만)', () => { expect(layout).toContain("cssVariables('dark')}${WEB_DARK_VARS}"); expect(WEB_DARK_VARS).toBe('--bg:#0a0a0c;--card:#1a1a1f;--line:#2b2b32;'); });
