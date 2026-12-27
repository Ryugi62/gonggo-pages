import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';

// SPEC §102 — 지은 온통청년 상세와 읽는 법의 보이는 글, 공유 설명, 검색용 자료에 붙은 쉼표가 없다
it('온통청년 쪽의 자격 글은 쉼표 뒤가 한 칸 떨어진다', () => {
  const youth = (JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as { slug: string; url: string }[]).filter((l) => l.url.includes('youthcenter.go.kr'));
  const files = youth.flatMap((l) => [`dist/g/${l.slug}/index.html`, `dist/g/${l.slug}/read/index.html`]).filter((f) => existsSync(f));
  expect(files.length).toBeGreaterThan(50);
  const bad = files.flatMap((f) => {
    const html = readFileSync(f, 'utf8');
    const seen = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, ' ').replace(/<\/?(?:nobr|span|b|strong|wbr)\b[^>]*>/g, '').replace(/<[^>]+>/g, '\n');
    const said = [...html.matchAll(/(?:content="|"(?:text|description|eligibilityQuote|quote)":")([^"]*)"/g)].map((m) => m[1]!).filter((x) => !/^(?:https?:|width=)/.test(x)).join('\n');
    return [...`${seen}\n${said}`.matchAll(/.{0,14}(?:[가-힣)①-⑳],(?=[^\s\d…])|[^\d\s],(?=\d)).{0,14}/g)].map((m) => `${f} ${m[0]}`);
  });
  expect(bad.slice(0, 20)).toEqual([]);
});
