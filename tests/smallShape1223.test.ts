// 12/23 정한 모양 — 작은 것(디자이너): 알림 자리, 한도 두 줄, PC 준비 화면 폭, 원문 화살표
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { DRAFT_NOTE } from '../src/application/draftFlow.ts';
const src = (p: string) => readFileSync(p, 'utf8');
const frame = src('src/components/StartFrame.astro'), editor = src('src/components/DraftEditor.astro'), picks = src('src/components/StartPicks.astro');
const page = src('src/pages/g/[slug].astro'), fit = src('src/components/DetailFit.astro'), wide = src('public/wide.css'), layout = src('src/layouts/Layout.astro');

it('한도 안내는 두 줄이고 네 화면이 같은 글을 쓴다. 바뀔 수 있는 숫자는 없다', () => {
  expect(DRAFT_NOTE.split('\n')).toEqual(['하루에 3번까지 만들 수 있어요', '학교처럼 같이 쓰는 인터넷은 더 일찍 끝날 수 있어요']);
  expect(DRAFT_NOTE).not.toMatch(/100|400/);
  for (const s of [frame, editor, picks, page]) { expect(s).toContain('DRAFT_NOTE'); expect(s).not.toContain('DRAFT_MAKE.note'); }
});
describe('초안 편집', () => {
  it('횟수·기다림·까닭 글은 만들기 버튼 바로 위', () => {
    expect(editor).toMatch(/id="gen-msg"[^\n]*\n\s*<button type="button" class="cta" id="gen"/);
  });
  it('복사 글은 하단 바 위 알림으로, 만들기 글 자리는 안 바꾼다', () => {
    const copy = editor.slice(editor.indexOf("$('copy-all').addEventListener"));
    expect(copy).toContain("showToast('전체를 복사했어요')"); expect(copy.slice(0, copy.indexOf('\n'))).not.toContain('gen-msg');
    expect(editor).toContain('<Toast />'); expect(frame).toContain('<Toast />'); expect(frame).not.toContain('function toast(');
  });
});
it('PC 준비 화면은 상세와 같은 1060 틀과 340 상자', () => {
  expect(wide).toContain('body:has(main > :is(#fit,#d-title,#frame,.b-list)) .wrap { max-width: 1108px;');
  expect(wide).toContain('body:has(main > :is(#fit,#d-title,#frame,.b-list)) .bl');
  expect(wide).toMatch(/main\.wrap:has\(> :is\(#fit,#frame,\.b-list\)\) \{[^}]*340px/);
});
it('원문 화살표는 글자가 아니라 그림', () => {
  expect(fit).not.toContain('↗'); expect(fit).toContain('class="iv-src out"'); expect(editor).toContain("classList.add('out')");
  expect(layout).toMatch(/\.out::after \{[^}]*width: 16px; height: 16px/);
});
