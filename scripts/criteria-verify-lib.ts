// 평가항목 교차 확인 — 빌드 때 한 번(공고당 1회, 바뀐 공고만). 규칙 판독(core ruleCriteriaOf)과 LLM 추출을 맞대
// 같을 때만 data/criteria-verified.json에 agree=true를 쓰고, kit.json에 criteriaVerified로 합친다(세 문·서버가 같은 값을 읽는다).
// 이 파일은 순수 조립만(LLM 호출은 extract 함수로 받는다) — 실제 호출·파일 읽기는 verify-criteria.ts.
import { createHash } from 'node:crypto';
import { validateExtracted, crossCheckCriteria, type VerifiedCriteria, type VerifiedItem, type KitQuotes } from '@gonggokok/core';

/** rules = 규칙 판독 후보(judging 요약 먼저, 그다음 kit 인용) — 비면 규칙이 항목을 못 읽은 공고 */
export interface Candidate { slug: string; text: string | null; rules: VerifiedItem[][] }
/** 추출 지시문을 바꾸면 올린다 — 옛 캐시를 버린다 */
export const PROMPT_VERSION = 'v3';
export interface VerifiedEntry {
  /** 원문 글자 지문 — 같으면 LLM을 다시 부르지 않는다 */
  h: string;
  /** LLM이 낸 이름 그대로 */
  raw: string[];
  /** 원문 대조를 통과한 이름 */
  items: string[];
  reasons: string[];
  /** 규칙 판독 이름(원문 순서) */
  rule: string[];
  agree: boolean;
  verified: VerifiedCriteria;
}
export type VerifiedFile = Record<string, VerifiedEntry>;

const sha = (s: string): string => createHash('sha1').update(s).digest('hex');
const NO: VerifiedCriteria = { agree: false, items: [] };
const entry = (rule: VerifiedItem[] | null, reasons: string[], h = '', raw: string[] = [], items: string[] = []): VerifiedEntry => ({ h, raw, items, reasons, rule: rule?.map((c) => c.name) ?? [], agree: false, verified: NO });

export function parseGeminiNames(text: string): string[] | null {
  const body = text.replace(/^\s*```(?:json)?\s*|\s*```\s*$/g, '').trim();
  try {
    const v = JSON.parse(body);
    return Array.isArray(v) && v.every((x) => typeof x === 'string') ? v : null;
  } catch { return null; }
}

/** 서버(deploy/api/src/draft.mjs MODEL_CHAIN)와 같은 순서 — 429·503·404면 다음 모델 */
export const EXTRACT_CHAIN: string[] = ['gemini-3.1-flash-lite', 'gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.8-flash'];
type FetchLike = (url: string, init: { method: string; headers: Record<string, string>; body: string; signal: AbortSignal }) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;
export interface ChainOpts { attemptMs?: number; rounds?: number; sleep?: (ms: number) => Promise<void>; chain?: string[]; maxOutputTokens?: number }

/** 모델 사슬로 한 번 묻는다 — 성공한 모델의 이름 배열과 모델 이름. 전부 실패(또는 요청 자체가 틀림)면 null. rounds>1이면 전부 막힌 뒤 쉬었다 다시. */
export async function extractViaChain(key: string, prompt: string, fetchImpl: FetchLike, o: ChainOpts = {}): Promise<{ names: string[]; model: string } | null> {
  const { attemptMs = 60_000, rounds = 1, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), chain = EXTRACT_CHAIN, maxOutputTokens = 1500 } = o;
  for (let round = 0; round < rounds; round++) {
    if (round > 0) await sleep(4000 * round);
    for (const m of chain) {
      const ctl = new AbortController();
      const timer = setTimeout(() => ctl.abort(), attemptMs);
      try {
        const res = await Promise.race([
          fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0, maxOutputTokens, responseMimeType: 'application/json', thinkingConfig: { thinkingBudget: 0 } } }),
            signal: ctl.signal,
          }),
          new Promise<never>((_, rej) => ctl.signal.addEventListener('abort', () => rej(new Error('timeout')))),
        ]);
        if (!res.ok) {
          if (res.status === 404 || res.status === 429 || res.status >= 500) continue;
          return null;   // 400·401·403 — 요청·키 문제, 모델을 바꿔도 같다
        }
        const j = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
        const names = parseGeminiNames((j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join(''));
        if (names) return { names, model: m };
      } catch { /* 시간 초과·네트워크 — 다음 모델 */ } finally { clearTimeout(timer); }
    }
  }
  return null;
}

export interface VerifyResult { file: VerifiedFile; calls: number; failed: number }

/** 후보 전부 → 결과 파일. prev에 같은 원문 지문의 추출이 있으면 호출하지 않고 대조만 다시 한다. */
/** 빌드 1회 LLM 호출 상한 — 라이브 초안 서버와 같은 Gemini 키라, 빌드가 하루 한도를 먼저 다 쓰지 않게(io-202612071930, 12/08 라이브 llm_error).
 *  넘은 공고는 부르지 않고 옛 결과를 유지(없으면 call_cap) — 바뀐 공고만 부르므로 다음 빌드가 이어서 채운다. */
export const BUILD_CALL_CAP = 120;

export async function verifyAll(cands: Candidate[], prev: VerifiedFile, extract: (text: string) => Promise<string[] | null>, concurrency = 6, maxCalls = BUILD_CALL_CAP): Promise<VerifyResult> {
  const file: VerifiedFile = {};
  let calls = 0, failed = 0;
  const todo: Candidate[] = [];
  for (const c of cands) {
    if (!c.rules.length) file[c.slug] = entry(null, ['no_rule']);
    else if (!c.text) file[c.slug] = entry(c.rules[0], ['no_original']);
    else todo.push(c);
  }
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < todo.length) {
      const c = todo[next++];
      const h = sha(`${PROMPT_VERSION}\n${c.text}`);
      const old = prev[c.slug];
      let raw: string[] | null;
      if (old && old.h === h && old.h !== '' && old.raw.length > 0) raw = old.raw;
      else if (calls >= maxCalls) { file[c.slug] = old ?? entry(c.rules[0], ['call_cap']); continue; }
      else { calls++; raw = await extract(c.text!).catch(() => null); }
      if (!raw) { failed++; file[c.slug] = entry(c.rules[0], ['llm_failed']); continue; }
      const v = validateExtracted(raw, c.text!);
      // 그대로 맞는 규칙 후보가 먼저, 없으면 규칙이 요약·번역인 후보(원문을 넘겨 core가 판단 — 12/07 결정)
      const exact = v.ok ? c.rules.findIndex((r) => crossCheckCriteria(r, v.items).agree) : -1;
      const hit = exact >= 0 ? exact : v.ok ? c.rules.findIndex((r) => crossCheckCriteria(r, v.items, c.text!).agree) : -1;
      const rule = c.rules[Math.max(hit, 0)];
      const verified = hit >= 0 ? crossCheckCriteria(rule, v.items, exact >= 0 ? undefined : c.text!) : NO;
      file[c.slug] = { h, raw, items: v.items, reasons: v.reasons, rule: rule.map((x) => x.name), agree: verified.agree, verified };
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, todo.length) }, worker));
  return { file, calls, failed };
}

/** kit.json({slug: 칸})에 교차 확인 값을 합친다 — 칸이 없는 공고는 인용 없는 칸을 만들고, 이번 결과에 없는 옛 값은 걷는다 */
/** SPEC §80 — 확인을 기다리는 공고에만 「공식 아님」을 더한다. 이미 확인 값이 있는 공고는 그대로(사람이 확인한 것을 지우지 않게) */
export function markPending(kit: Record<string, KitQuotes>, slugs: readonly string[], urlOf: Record<string, string>): Record<string, KitQuotes> {
  const out = { ...kit };
  for (const s of slugs) if (!out[s]?.criteriaVerified) out[s] = { ...(out[s] ?? { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: urlOf[s] ?? '' }), criteriaVerified: NO };
  return out;
}

export function mergeVerifiedIntoKit(kit: Record<string, KitQuotes>, verified: VerifiedFile, urlOf: Record<string, string>, pending: string[] = []): Record<string, KitQuotes> {
  const out: Record<string, KitQuotes> = {};
  for (const [slug, k] of Object.entries(kit)) {
    const { criteriaVerified: _drop, ...rest } = k;
    out[slug] = rest;
  }
  const blank = (slug: string): KitQuotes => out[slug] ?? { criteriaQuote: null, purposeQuote: null, judgesQuote: null, source: urlOf[slug] ?? '' };
  for (const [slug, e] of Object.entries(verified)) out[slug] = { ...blank(slug), criteriaVerified: e.verified };
  // 대조 대기 후보(호출 실패·한도) — 확인 없이 규칙만으로 공식이 되지 않게 불일치로 싣는다(다음 실행에서 대조되면 바뀐다)
  for (const slug of pending) if (!verified[slug]) out[slug] = { ...blank(slug), criteriaVerified: NO };
  return out;
}

const BASE = 'Extract the names of the judging / evaluation criteria (the aspects submissions are scored on) from the text below.';
const RULES = 'Return ONLY a JSON array of strings. Copy each name exactly as written in the text (same spelling, spacing, capitalization), in the order they appear. Names only: no scores, no descriptions, no section headings such as "Judging Criteria". If the text has no criteria, return [].';
/**
 * 추출 지시문 3벌 — 모델이 같은 글에 가끔 빈 배열을 내서(지시문마다 놓치는 공고가 다르다) 빈 답이면 다음 벌로 다시 묻는다.
 * 원문 전문은 이미 가진 것(빌드 때 한 번) · 이름만 받는다.
 */
export const EXTRACT_PROMPTS: ((text: string) => string)[] = [
  (t) => `${BASE}\n${RULES}\n\nTEXT:\n${t}`,
  (t) => `${BASE}\nA criterion is often written as a short name followed by a question or a description (for example "Impact How much impact can it have? Creativity How original is it?" has the criteria Impact and Creativity).\n${RULES}\n\nTEXT:\n${t}`,
  (t) => `아래 공고 원문에서 평가·심사 기준(참가작을 채점하는 항목)의 이름을 뽑아 JSON 문자열 배열로만 답하세요.\n이름은 원문 글자 그대로, 원문에 나온 순서대로. 배점·설명·「Judging Criteria」 같은 머리말은 빼세요. 없으면 [].\n\n원문:\n${t}`,
];
