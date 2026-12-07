// 평가항목 교차 확인 빌드 — 열린 공고 중 규칙 판독이 항목을 낸 공고만, 이미 가진 원문(.cache/orig)을 Gemini에 한 번 보여 항목 이름을 뽑고
// core 대조(원문 글자 그대로·위치 순서·머리말/기관명 제외)를 통과한 이름이 규칙 판독과 같을 때만 agree=true.
// 결과: data/criteria-verified.json(공고별 {items, agree, ...}) + data/kit.json의 criteriaVerified(세 문·서버가 같은 값을 읽음).
// 사용: node scripts/verify-criteria.ts            (바뀐 공고만 호출)
//       node scripts/verify-criteria.ts --apply-only   (호출 없이 결과 파일을 kit.json에 다시 합치기 — export-kit 뒤)
// 런타임·새 수집 없음 — 키는 ~/.config/jarvis/env/gemini.env만 읽는다(출력·저장 안 함). 원문 전문은 화면에 싣지 않는다(항목 이름만).
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { ruleCriteriaAlternatives, type KitQuotes } from '@gonggokok/core';
import { buildPool } from '../src/application/startFlow.ts';
import { attachKit } from '../src/application/frameBoard.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH, buildDay } from '../src/infrastructure/config.ts';
import { findForbidden } from '../src/domain/privacy.ts';
import { extendKitFromOriginals, readOriginal } from './criteria-originals.ts';
import { pageText } from './export-kit-lib.ts';
import { verifyAll, mergeVerifiedIntoKit, parseGeminiNames, EXTRACT_PROMPTS, type Candidate, type VerifiedFile } from './criteria-verify-lib.ts';

const OUT = 'data/criteria-verified.json';
const MODEL = 'gemini-2.5-flash';
const MAX_CHARS = 150_000;
const readJson = <T>(p: string, d: T): T => (existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : d);

function geminiKey(): string {
  const line = readFileSync(join(homedir(), '.config/jarvis/env/gemini.env'), 'utf8').split('\n').find((l) => l.startsWith('GEMINI_API_KEY='));
  if (!line) throw new Error('GEMINI_API_KEY 없음');
  return line.slice('GEMINI_API_KEY='.length).trim().replace(/^["']|["']$/g, '');
}

async function extractWithGemini(key: string, text: string, variant: number): Promise<string[] | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 90_000);
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({ contents: [{ parts: [{ text: EXTRACT_PROMPTS[variant](text.slice(0, MAX_CHARS)) }] }], generationConfig: { temperature: 0, maxOutputTokens: 1500, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } } }),
        signal: ctl.signal,
      });
      if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 4000 * (attempt + 1))); continue; }
      if (!res.ok) return null;
      const j = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
      const out = (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
      return parseGeminiNames(out);
    } catch { /* 시간 초과·네트워크 — 한 번 더 */ } finally { clearTimeout(timer); }
  }
  return null;
}

const today = buildDay();
const kitFile = readJson<Record<string, KitQuotes>>('data/kit.json', {});
const pool0 = attachKit(buildPool(readListings(LISTINGS_PATH).listings, readJson('data/prep.json', {}) as never, today), kitFile as never);
const urlOf: Record<string, string> = Object.fromEntries(pool0.map((l) => [l.slug, l.url]));

if (process.argv.includes('--apply-only')) {
  const merged = mergeVerifiedIntoKit(kitFile, readJson<VerifiedFile>(OUT, {}), urlOf);
  writeFileSync('data/kit.json', JSON.stringify(merged) + '\n');
  console.log(`kit.json에 교차 확인 ${Object.keys(readJson<VerifiedFile>(OUT, {})).length}건 합침(호출 없음)`);
  process.exit(0);
}

const ext = extendKitFromOriginals(pool0).listings;
const bySlug = new Map(ext.map((l) => [l.slug, l]));
const cands: Candidate[] = [];
for (const base of pool0) {
  const full = bySlug.get(base.slug)!;
  const altsFull = ruleCriteriaAlternatives(full);
  if (!altsFull.length && !ruleCriteriaAlternatives(base).length) continue;   // 규칙이 항목을 못 읽으면 어차피 공식이 아니다(분류 기본) — 호출할 이유 없음
  const raw = readOriginal(base.url);
  cands.push({ slug: base.slug, text: raw ? pageText(raw) : null, rules: altsFull.map((cs) => cs.map((c) => ({ name: c.name, weight: c.weight }))) });
}
const prev = readJson<VerifiedFile>(OUT, {});
const key = geminiKey();
const t0 = Date.now();
// 무료 등급 분당 15회 한도 — 4.5초 간격으로 한 줄씩(캐시 적중은 호출 없음)
let lastCall = 0;
let httpCalls = 0;
const pacedOnce = async (t: string, variant: number): Promise<string[] | null> => {
  const wait = lastCall + 4500 - Date.now();
  lastCall = Math.max(Date.now(), lastCall + 4500);
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  httpCalls++;
  return extractWithGemini(key, t, variant);
};
// 규칙이 항목을 읽은 공고인데 모델이 []를 내는 일이 있다(지시문마다 놓치는 공고가 다르다) — 빈 답이면 다음 지시문으로 최대 3번까지 묻는다
const paced = async (t: string): Promise<string[] | null> => {
  if (process.argv.includes('--cache-only')) return null;   // 한도 소진 중 — 호출 없이 캐시만 정리
  for (let i = 0; i < EXTRACT_PROMPTS.length - 1; i++) { const r = await pacedOnce(t, i); if (r === null || r.length > 0) return r; }
  return pacedOnce(t, EXTRACT_PROMPTS.length - 1);
};
const { file, calls, failed } = await verifyAll(cands, prev, paced, 1);
const secs = ((Date.now() - t0) / 1000).toFixed(1);

// 호출 실패(한도·네트워크)는 「모른다」이지 「불일치」가 아니다 — 캐시 파일에는 확인된 것만 남기고, 하나라도 실패하면 kit.json은 건드리지 않는다
// (실패를 agree=false로 합치면 일시 장애 한 번에 멀쩡한 공식 평가항목이 통째로 분류 기본으로 내려간다)
const okEntries = Object.entries(file).filter(([, e]) => !e.reasons.includes('llm_failed')).sort(([a], [b]) => (a < b ? -1 : 1));
const text = JSON.stringify(Object.fromEntries(okEntries), null, 0);
const bad = findForbidden(text);
if (bad.length) { console.error('금지 토큰', bad); process.exit(1); }
writeFileSync(OUT, text + '\n');
if (failed > 0) {
  console.error(JSON.stringify({ stopped: 'llm_failed', failed, saved: okEntries.length, note: 'kit.json 그대로 — 한도가 풀린 뒤 같은 명령을 다시 돌리면 실패한 공고만 호출한다' }));
  process.exit(2);
}
const merged = mergeVerifiedIntoKit(kitFile, file, urlOf);
writeFileSync('data/kit.json', JSON.stringify(merged) + '\n');
const agree = Object.values(file).filter((e) => e.agree).length;
const reasons: Record<string, number> = {};
for (const e of Object.values(file)) for (const r of e.reasons) reasons[r] = (reasons[r] ?? 0) + 1;
console.log(JSON.stringify({ candidates: cands.length, calls, httpCalls, failed, agree, disagree: cands.length - agree, reasons, seconds: Number(secs), model: MODEL }));
