import { createServer } from 'node:http';
import { createApp } from './app.mjs';
import { createStore } from './store.mjs';
import { createDraftService } from './draft.mjs';
import { liveData } from './liveData.mjs';

const port = Number(process.env.PORT ?? 8090);
const file = process.env.TEAM_DATA ?? '/data/team.json';
// 공고 목록 — 매일 회차가 사이트와 함께 올린 파일(LIVE_DATA)을 5분마다 확인해 바뀌면 다시 읽는다. 없으면 이미지에 든 자료(§66).
// AI 초안 캐시는 /data 볼륨, 키는 환경변수 GEMINI_API_KEY만(호스트 team-secrets.env).
const baked = (f) => new URL(`../data/${f}`, import.meta.url).pathname;
const liveDir = process.env.LIVE_DATA ?? '/site/app-data';
const data = liveData({
  live: { inputs: `${liveDir}/draft-input.json`, catalog: `${liveDir}/team-catalog.json` },
  baked: { inputs: baked('draft-input.json'), catalog: baked('team-catalog.json') },
});
setInterval(() => { if (data.refresh()) console.log(`목록 갱신 ${data.catalog.size}건`); }, 5 * 60_000).unref();
const draft = createDraftService({ inputs: data.inputs, cacheDir: process.env.DRAFT_CACHE ?? '/data/draft-cache' });
console.log(`목록 ${data.catalog.size}건 · draft key=${process.env.GEMINI_API_KEY ? 'set' : 'missing'}`);
const server = createServer(createApp({ store: createStore(file), draft, listings: data.catalog }));
server.requestTimeout = 10_000;
server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`team-api listening ${port}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => server.close(() => process.exit(0)));
