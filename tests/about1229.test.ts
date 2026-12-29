import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
test('AC-ABOUT-1 정리 기준과 자격 확인', () => {
  const page = (name: string) => readFileSync(`src/pages/${name}.astro`, 'utf8');
  const about = page('about');
  for (const word of ['상시 접수', '정책 대출', '은행이나 카드사', '/terms/#contact', '/check/']) expect(about).toContain(word);
  expect(about).not.toMatch(/REPO_URL|300자|금융 상품/);
  for (const text of [about, page('check')]) {
    expect(text).toContain('고른 조건은 이 브라우저에만 남고 공고콕 서버로 보내지 않아요.');
    expect(text).not.toContain('저장하거나 보내지');
  }
});
