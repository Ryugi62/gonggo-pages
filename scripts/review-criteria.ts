import { readFileSync } from 'node:fs';
import { criteriaReview } from '@gonggokok/core';
const read = (name: string) => JSON.parse(readFileSync(`data/${name}.json`, 'utf8'));
const kit = read('kit'), prep = read('prep'), lines = read('criteria-lines');
const ids = new Set([...Object.keys(kit), ...Object.keys(prep)]);
const requests: string[] = [];
for (const slug of ids) {
  const k = kit[slug], saved = lines[k?.source];
  const values = [k?.criteriaQuote, prep[slug]?.judging, ...(saved?.q && saved.q === k?.criteriaQuote ? [saved.full, saved.lines?.join(' ')] : [])];
  if (values.some(v => criteriaReview(v))) requests.push(slug);
}
if (requests.length) throw Error(`심사 기준 원문 확인 요청 — 연락처 뒤에 배점이나 기준이 있습니다. 주최 원문과 대조해 인용 범위를 확인하세요. ${requests.join(', ')}`);
console.log(`심사 기준 원문 확인 요청 0건 / 검사 ${ids.size}건`);
