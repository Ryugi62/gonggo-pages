import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { createApp } from './app.mjs';
import { createStore } from './store.mjs';
import { createDraftService } from './draft.mjs';

const port = Number(process.env.PORT ?? 8090);
const file = process.env.TEAM_DATA ?? '/data/team.json';
// AI 초안 — 입력은 빌드가 만든 JSON(공고 slug → 원문 발췌·평가항목), 캐시는 /data 볼륨. 키는 환경변수 GEMINI_API_KEY만(호스트 team-secrets.env).
const inputFile = process.env.DRAFT_INPUT ?? new URL('../data/draft-input.json', import.meta.url);
const draft = existsSync(inputFile)
  ? createDraftService({ inputs: JSON.parse(readFileSync(inputFile, 'utf8')), cacheDir: process.env.DRAFT_CACHE ?? '/data/draft-cache' })
  : null;
console.log(`draft ${draft ? 'on' : 'off(입력 없음)'} key=${process.env.GEMINI_API_KEY ? 'set' : 'missing'}`);
const catalog = process.env.TEAM_CATALOG ?? new URL('../data/team-catalog.json', import.meta.url);
const listings = existsSync(catalog) ? JSON.parse(readFileSync(catalog, 'utf8')) : [];
const server = createServer(createApp({ store: createStore(file), draft, listings }));
server.requestTimeout = 10_000;
server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`team-api listening ${port}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => server.close(() => process.exit(0)));
