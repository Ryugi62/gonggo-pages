import { createServer } from 'node:http';
import { createApp } from './app.mjs';
import { createStore } from './store.mjs';

const port = Number(process.env.PORT ?? 8090);
const file = process.env.TEAM_DATA ?? '/data/team.json';
const server = createServer(createApp({ store: createStore(file) }));
server.requestTimeout = 10_000;
server.listen(port, process.env.HOST ?? '127.0.0.1', () => console.log(`team-api listening ${port}`));
for (const s of ['SIGTERM', 'SIGINT']) process.on(s, () => server.close(() => process.exit(0)));
