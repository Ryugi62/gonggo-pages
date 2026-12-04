// §55 — 앱 번들(~/dev/gonggo-appsintoss) 준비 틀 후보 중 웹 공고와 같은 slug만 data/app-prep-slugs.json에 적는다.
// 웹 잠김 화면이 이 목록에 있는 공고만 토스 앱 그 준비 틀로 바로 보낸다(없으면 앱 첫 화면). 앱 빌드 뒤 한 번: node scripts/app-prep-slugs.ts [앱 dist/pro/prep-candidates.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';

const file = process.argv[2] ?? `${homedir()}/dev/gonggo-appsintoss/dist/pro/prep-candidates.json`;
const web = new Set((JSON.parse(readFileSync('data/listings.json', 'utf8')).listings as { slug: string }[]).map((l) => l.slug));
const app = (JSON.parse(readFileSync(file, 'utf8')).items as { slug: string }[]).map((c) => c.slug);
const both = [...new Set(app.filter((s) => web.has(s)))].sort();
writeFileSync('data/app-prep-slugs.json', JSON.stringify(both) + '\n');
console.log(`웹 ${web.size} · 앱 준비 틀 ${app.length} · 같은 slug ${both.length}`);
