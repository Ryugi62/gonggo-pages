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
import { koreanCriteria, structuredRules } from './criteria-section.ts';
import { pageText } from './export-kit-lib.ts';
import { verifyAll, markPending, mergeVerifiedIntoKit, extractViaChain, EXTRACT_PROMPTS, type Candidate, type VerifiedFile } from './criteria-verify-lib.ts';

const OUT = 'data/criteria-verified.json';
const MAX_CHARS = 150_000;
const readJson = <T>(p: string, d: T): T => (existsSync(p) ? (JSON.parse(readFileSync(p, 'utf8')) as T) : d);

function geminiKey(): string {
  const line = readFileSync(join(homedir(), '.config/jarvis/env/gemini.env'), 'utf8').split('\n').find((l) => l.startsWith('GEMINI_API_KEY='));
  if (!line) throw new Error('GEMINI_API_KEY 없음');
  return line.slice('GEMINI_API_KEY='.length).trim().replace(/^["']|["']$/g, '');
}

const modelsUsed: Record<string, number> = {};
// 모델 대체 사슬(서버와 같은 순서) — 429·503·404면 다음 모델, 전부 막히면 쉬었다 최대 3바퀴
async function extractWithGemini(key: string, text: string, variant: number): Promise<string[] | null> {
  const r = await extractViaChain(key, EXTRACT_PROMPTS[variant](text.slice(0, MAX_CHARS)), fetch as never, { attemptMs: 60_000, rounds: 3 });
  if (!r) return null;
  modelsUsed[r.model] = (modelsUsed[r.model] ?? 0) + 1;
  return r.names;
}

const today = buildDay();
const kitFile = readJson<Record<string, KitQuotes>>('data/kit.json', {});
const pool0 = attachKit(buildPool(readListings(LISTINGS_PATH).listings, readJson('data/prep.json', {}) as never, today), kitFile as never);
const urlOf: Record<string, string> = Object.fromEntries(pool0.map((l) => [l.slug, l.url]));


const ext = extendKitFromOriginals(pool0).listings;
const bySlug = new Map(ext.map((l) => [l.slug, l]));
const cands: Candidate[] = [];
for (const base of pool0) {
  const full = bySlug.get(base.slug)!;
  const altsFull = ruleCriteriaAlternatives(full);
  const hasRule=altsFull.length>0 || ruleCriteriaAlternatives(base).length>0;
  const devpost=/^https?:\/\/(?:[a-z0-9-]+\.)*devpost\.com\//i.test(base.url);
  if(!devpost && !hasRule)continue;
  const raw=readOriginal(base.url);
  const text=raw?pageText(raw):null;
  const structured=devpost && raw ? structuredRules(raw) : text ? koreanCriteria(text) : [];
  if(!hasRule && !structured.length) continue;
  const rules=altsFull.map(cs=>cs.map(c=>({name:c.name, weight:c.weight})));
  if(structured.length)rules.unshift(structured);
  cands.push({slug:base.slug,text,rules});
}
// 대조 대기 후보 = 규칙이 항목을 읽은 공고 전부 — 결과 파일에 없으면 kit에 「공식 아님」으로(확인 없이 공식이 되는 길 0)
const pending = cands.map((c) => c.slug);

// 자료를 뽑은 뒤 — 새로 들어온 평가 문장을 확인 전까지 공식으로 내지 않는다(호출 없음, 이미 확인한 것은 그대로)
if (process.argv.includes('--pending')) {
  const next = markPending(kitFile, pending, urlOf);
  writeFileSync('data/kit.json', JSON.stringify(next) + '\n');
  console.log(`평가항목 확인을 기다리는 공고 ${pending.filter((s) => !kitFile[s]?.criteriaVerified).length}건은 공식 아님으로 둠`);
  process.exit(0);
}
if (process.argv.includes('--apply-only')) {
  const done = readJson<VerifiedFile>(OUT, {});
  const merged = mergeVerifiedIntoKit(kitFile, done, urlOf, pending);
  writeFileSync('data/kit.json', JSON.stringify(merged) + '\n');
  console.log(`kit.json에 교차 확인 ${Object.keys(done).length}건 합침 · 대조 대기 ${pending.filter((s) => !done[s]).length}건은 공식 아님(호출 없음)`);
  process.exit(0);
}
const prev = readJson<VerifiedFile>(OUT, {});
// 원문의 지문이 같은 추출만 새 규칙으로 재검증한다. 이전 판정을 그대로 복사한 결과는 반영하지 않는다.
if (process.argv.includes('--recheck-local')) {
  const existing = cands.filter(c=>c.text && c.rules.length && prev[c.slug]?.raw.length);
  const {file,calls}=await verifyAll(existing,prev,async()=>null,1,0);
  if(calls) throw Error('로컬 대조 중 외부 요청이 발생했습니다');
  const changes = Object.entries(file).filter(([slug,next])=>next!==prev[slug] && next.agree &&
    !prev[slug].agree && next.h===prev[slug].h && next.items.length===next.rule.length &&
    next.items.every((name,i)=>name===next.rule[i]));
  const checked = Object.fromEntries(changes);
  if(findForbidden(JSON.stringify(checked)).length) throw Error('검증 결과에 공개할 수 없는 정보가 있습니다');
  const merged = mergeVerifiedIntoKit(kitFile, checked, urlOf);
  for (const [slug] of changes)kitFile[slug]=merged[slug];
  if(changes.length){
    writeFileSync(OUT,JSON.stringify({...prev,...checked})+'\n');
    writeFileSync('data/kit.json',JSON.stringify(kitFile)+'\n');
  }
  console.log('로컬 원문과 기존 추출이 일치한 새 공고',Object.keys(checked));
  process.exit(0);
}
const key = process.argv.includes('--cache-only') ? '' : geminiKey();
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
// 실패한 공고는 결과 파일에 안 남고(다음 실행에서 다시 호출) kit에서는 「공식 아님」(pending) — 옛 판단(실패 = kit 그대로)은 대조 안 된 새 후보가 규칙만으로 공식이 되는 길이었다
const okFile = Object.fromEntries(okEntries) as VerifiedFile;
const merged = mergeVerifiedIntoKit(kitFile, okFile, urlOf, pending);
if (failed > 0) {
  writeFileSync('data/kit.json', JSON.stringify(merged) + '\n');
  console.error(JSON.stringify({ stopped: 'llm_failed', failed, saved: okEntries.length, note: '실패분은 kit에서 공식 아님 — 한도가 풀린 뒤 같은 명령을 다시 돌리면 실패한 공고만 호출한다' }));
  process.exit(2);
}
writeFileSync('data/kit.json', JSON.stringify(merged) + '\n');
const agree = Object.values(file).filter((e) => e.agree).length;
const reasons: Record<string, number> = {};
for (const e of Object.values(file)) for (const r of e.reasons) reasons[r] = (reasons[r] ?? 0) + 1;
console.log(JSON.stringify({ candidates: cands.length, calls, httpCalls, failed, agree, disagree: cands.length - agree, reasons, seconds: Number(secs), models: modelsUsed }));
