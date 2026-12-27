// 12/23 무료판 1차 검수(r1 84·r3 77)에서 짚인 것 — 다시 생기지 않게
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ctaLabelFor, DRAFT_SEE, editorLinkLabel, EDITOR_NOTE, loadDraft, NEXT_FIRST_LABEL } from '../src/application/draftFlow.ts';
const src = (p: string) => readFileSync(p, 'utf8');
const editor = src('src/components/DraftEditor.astro');
const frame = src('src/components/StartFrame.astro');

describe('무료판 1차 검수', () => {
  it('편집 칸 바탕은 테마 색 — 검은 테마에서 글자가 안 보이던 막힘', () => {
    expect(editor).not.toMatch(/textarea[^}]*background:\s*#/);
    expect(editor).toMatch(/\.d-sec textarea \{[^}]*background: var\(--card\); color: var\(--text\)/);
  });
  it('빈 아이디어로는 만들기를 시작하지 않는다', () => { expect(editor).toContain('아이디어를 한 줄만 적어 주세요'); });
  it('다 만들면 초안 자리로 내려 준다', () => { expect(editor).toContain('scrollIntoView'); });
  it('이미 있는 초안은 「초안 보기」', () => {
    const ok = { kind: 'ok' as const, preview: { heading: 'a', text: 'b', truncated: false }, headings: ['a'] };
    expect(ctaLabelFor('UNSTATED', ok, '공모전')).toBe(DRAFT_SEE);
    expect(ctaLabelFor('UNSTATED', null, '공모전')).toContain('초안 만들기');
    expect(ctaLabelFor('FORBIDDEN', ok, '공모전')).toContain('준비 시작하기');
  });
  it('쓰던 것이 있을 때만 「이어 쓰기」, 답한 적 없으면 「돌아가기」라 하지 않는다', () => {
    expect(editorLinkLabel(true)).toContain('이어 쓰기'); expect(editorLinkLabel(false)).not.toContain('이어');
    expect(NEXT_FIRST_LABEL).not.toContain('돌아가기'); expect(frame).toContain('NEXT_FIRST_LABEL');
  });
  it('초안이 없으면 「초안은 뼈대예요」도 「내 초안 이어 쓰기」도 말하지 않는다', () => {
    expect(editor).toMatch(/id="no-ghost" hidden/); expect(editor).toContain("$('no-ghost').hidden = !doc?.sections.length");
    expect(frame).toContain('saved = !!d && d.sections.length > 0;');
  });
  it('편집 화면 끝 글은 해요체 한 줄', () => { expect(EDITOR_NOTE).toMatch(/요$/); expect(editor).toContain('{EDITOR_NOTE}'); });
  it('서버가 글이 아닌 503을 주면 연결 문제로 말하지 않는다', async () => {
    const r = await loadDraft('abc', true, async () => ({ ok: false, status: 503, json: async () => { throw new SyntaxError('html'); } }));
    expect(r).toEqual({ kind: 'fallback', reason: 'http_503' });
  });
});
