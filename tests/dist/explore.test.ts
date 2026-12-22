import { test, expect } from 'vitest';
import { readFileSync } from 'node:fs';
const json = (path: string) => JSON.parse(readFileSync('dist/'+path,'utf8'));
test('웹 홈 전체의 공고 순서·대상·AI 금지가 앱 홈에도 그대로 실린다', () => {
  const pool = json('start/pool.json'), app = json('app-data/explore.json');
  expect(app.length).toBeGreaterThan(0);
  expect(app.map((x:any)=>[x.slug,x.target,x.aiUse])).toEqual(pool.map((r:any[])=>[r[0],r[15].join(' · ')||null,['UNSTATED','ALLOWED','FORBIDDEN'][r[12]]]));
});
