# Gonggokok × Terminal 3 (T3n) usage meter

Gonggokok (공고콕) is a Korean service that turns contest / hackathon / grant announcements into
eligibility-checked pages (deadline, prize, quoted eligibility). It is already live as a static web
entrance and as a Toss mini-app. This folder is the Terminal 3 Developer Platform integration
built for the **T3 Build+Scale Agent Micro Grant**.

## What it does
Whenever the production server generates a new AI application draft for a listing, a small
sidecar container (`gonggo-t3`) notices the new cache file within 60 seconds and writes one entry
to a T3n tenant map (`gonggokok`, key `draft:<listing-slug+hash>`, value `{"at": <timestamp>}`).
Each write is a real call to the T3n sandbox and consumes T3 credits.

- No personal data is sent: only the listing slug/hash and a timestamp.
- Daily cap: 200 writes (KST day) to protect credits.
- Failed writes are retried; `GET /health` (public, read-only: https://gonggo.oaksoo.com/t3/health; dashboard: https://gonggo.oaksoo.com/t3/dashboard) reports `written`, `failed`, `today`, `queued`, `lastWriteAt`, `balance`.
- SDK: `@terminal3/t3n-sdk` 5.49.0, environment `sandbox`.

## Honest limits (as of 2026-12-21)
- **One tenant DID.** The server writes through a single owner DID. Unique-DID count is 1 today.
  New DIDs start with zero credit and we found no way to fund them ourselves (see
  `probe/FINDINGS` notes in the grant folder); per-user DIDs would need extra credit from T3.
- The meter proves real usage events (draft generations) and credit consumption; it is not
  per-user identity yet.
- Credit consumption is measured by owner balance before/after (e.g. 19,369,309,600 → 19,299,232,461
  on 2026-12-20 for one real draft); `getUsage()` lagged behind the balance.

## Run / test
```bash
npm install
T3N_DEMO_KEY=<owner key> WATCH_DIR=/data/draft-cache STATE_FILE=/state/t3.json npm start
npm test        # node --test test/*.test.mjs
```
Deployed with `bash deploy/aws/deploy-t3.sh` (container memory 300 MB). The key lives only in a
600-permission env file on the host.

## Files
- `src/meter.mjs` — pure functions: scan for new draft files, daily cap
- `src/server.mjs` — T3n session, queue, writer, `/health`
- `test/meter.test.mjs` — unit tests
