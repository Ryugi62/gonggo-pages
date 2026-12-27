// SPEC §95 — 이름 뒤에 조사를 고정으로 붙이지 않는다(받침이 이름마다 다르다)
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter((f) => /\.(astro|ts|js)$/.test(f)).map((f) => join('src', f));
// ${l.name}를 · {l.organizer}는 — 바뀌는 이름 바로 뒤의 조사. 늘 같은 글자인 SITE_NAME은 받침이 있어 이·을·은·과만 맞다
const FIXED = /\{[^{}]*\b(?:name|organizer|title|label)\}(?:<\/\w+>)?(?:을|를|은|는|이|가|과|와)(?![가-힣])/g;
const SITE = /SITE_NAME\}(?:를|는|가|와|로)(?![가-힣])/g;

describe('이름 뒤 조사 고정 0', () => {
  it('화면과 설명 글 어디에도 없다', () => {
    const bad = files.flatMap((f) => { const s = readFileSync(f, 'utf8'); return [...s.matchAll(FIXED), ...s.matchAll(SITE)].map((m) => `${f}: ${m[0]}`); });
    expect(bad).toEqual([]);
  });
});
