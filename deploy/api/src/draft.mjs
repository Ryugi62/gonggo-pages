// AI 초안 맛보기(SPEC-AI초안맛보기 §2·§3) — 세 문(웹 입구·토스 미니앱·어플)이 같은 경로를 부른다.
// 규칙(금지 판정·프롬프트·파싱·위반 검사·앞부분)은 core vendor 사본만 쓰고, 여기는 Gemini 호출·파일 캐시·속도 제한·시한만 맡는다.
// 로그인·개인 저장 없음: 저장하는 건 공고별 초안 캐시(slug 키)뿐.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { draftPrompt, parseDraft, draftViolations, draftPreview, draftGate } from '../vendor/aiDraft.ts';

/** 허용 Origin — 앱인토스 미니앱(공식 server-api.md: 실서비스 https://<appName>.apps.tossmini.com, SDK cli: .web / .private-web 꼴도 함께) + 웹 입구 정식 주소. appName은 miniApp.ts 가안 gonggokok. */
export const ORIGINS = [
  'https://gonggokok.apps.tossmini.com',
  'https://gonggokok.private-apps.tossmini.com',
  'https://gonggokok.web.tossmini.com',
  'https://gonggokok.private-web.tossmini.com',
  'https://gonggo.oaksoo.com',
];

export const DEFAULT_MODEL = 'gemini-2.5-flash';
/** 화면 시한 5초 − 왕복·렌더 여유 0.5초 = 서버가 기다리는 최대. 못 끝나면 준비 틀 신호를 주고 뒤에서 계속 만든다. */
export const WAIT_MS = 4500;
/** 뒤에서 계속 만드는 호출의 최대 시간(첫 생성이 5초를 넘어도 다음 요청이 캐시를 맞히게) */
export const LLM_TIMEOUT_MS = 25_000;
/** IP당 분당 요청 — 추천 카드 3장을 사람이 넘겨 보는 속도(분당 3~4회)의 3배. nginx(분당 60·burst 20)는 엣지 방어, 이건 초안 전용 */
export const RPM = 10;
/** 하루 새 생성 상한 — 열린 공고 약 700건 × 1회(캐시)가 정상 총량이라, 데우기 + 자연 유입을 덮되 폭주(1건 약 0.001달러 기준 하루 약 0.4달러)를 끊는다 */
export const DAILY_CAP = 400;
/** 위반·오류 직후 같은 공고를 다시 부르는 비용 폭주 방지(캐시는 안 함, 호출만 쉰다) */
export const FAIL_COOLDOWN_MS = 60_000;

const fallback = (reason, status = 200, extra = {}) => ({ status, json: { fallback: 'frame', reason, ...extra } });
const kstDay = (ms) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);

export function createDraftService({ inputs, cacheDir, fetchImpl = globalThis.fetch, apiKey = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || DEFAULT_MODEL, now = Date.now, waitMs = WAIT_MS, rpm = RPM, dailyCap = DAILY_CAP, llmTimeoutMs = LLM_TIMEOUT_MS, failCooldownMs = FAIL_COOLDOWN_MS }) {
  mkdirSync(cacheDir, { recursive: true });
  const hits = new Map();       // ip → [시각…] (최근 1분)
  const inflight = new Map();   // slug → Promise<{ok, sections}|{fail}>
  const failedAt = new Map();   // slug → { at, reason }
  const day = { key: '', n: 0 };

  const cacheFile = (slug) => join(cacheDir, `${slug}.json`);
  const readCache = (slug) => { try { return JSON.parse(readFileSync(cacheFile(slug), 'utf8')); } catch { return null; } };
  const writeCache = (slug, sections) => {
    const tmp = `${cacheFile(slug)}.tmp`;
    writeFileSync(tmp, JSON.stringify({ sections, model, at: now() }));
    renameSync(tmp, cacheFile(slug));
  };

  function rateLimited(ip) {
    const t = now();
    const list = (hits.get(ip) ?? []).filter((x) => t - x < 60_000);
    if (list.length >= rpm) { hits.set(ip, list); return true; }
    list.push(t); hits.set(ip, list);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((x) => t - x < 60_000)) hits.delete(k);
    return false;
  }

  function takeDaily() {
    const k = kstDay(now());
    if (day.key !== k) { day.key = k; day.n = 0; }
    if (day.n >= dailyCap) return false;
    day.n += 1; return true;
  }

  async function callGemini(prompt) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), llmTimeoutMs);
    try {
      const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 2000, thinkingConfig: { thinkingBudget: 0 } } }),
        signal: ctl.signal,
      });
      if (!res.ok) return null;
      const j = await res.json();
      const text = (j?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
      return text || null;
    } catch { return null; } finally { clearTimeout(timer); }
  }

  /** 생성 1회 — 검사 통과분만 캐시. 반환: { sections } | { fail: reason } */
  async function generate(slug, e) {
    const frame = { criteria: e.criteria, purpose: e.purpose, source: e.source };
    const prompt = draftPrompt(e.l, frame);
    if (!prompt) return { fail: 'no_criteria' };
    const text = await callGemini(prompt);
    if (!text) return { fail: 'llm_error' };
    const parsed = parseDraft(text, frame);
    if (!parsed.ok) return { fail: 'bad_format' };
    if (draftViolations(parsed, e.l).length) return { fail: 'violation' };
    writeCache(slug, parsed.sections);
    return { sections: parsed.sections };
  }

  const okBody = (slug, sections, full) => ({ status: 200, json: { ok: true, slug, preview: draftPreview({ sections }), headings: sections.map((s) => s.heading), ...(full ? { sections } : {}) } });

  async function handle({ slug, ip = 'unknown', full = false }) {
    if (typeof slug !== 'string' || !/^[a-z0-9-]{1,60}$/.test(slug)) return fallback('unknown_slug', slug === undefined || slug === '' ? 400 : 404);
    if (rateLimited(ip)) return fallback('rate_limited', 429, { error: { code: 'rate_limited', message: '잠시 뒤에 다시 해 주세요' } });
    const e = inputs[slug];
    if (!e) return fallback('unknown_slug', 404);
    // 금지 → ai_forbidden · 평가항목 없음 → no_criteria · 급부 지원(장려금·대출·수수료 환급) → not_writing — 판정은 core 한 곳(draftGate)
    const gate = draftGate(e.l, { criteria: e.criteria ?? [], source: e.source });
    if (gate) return fallback(gate);
    const cached = readCache(slug);
    if (cached?.sections?.length) return okBody(slug, cached.sections, full);
    const f = failedAt.get(slug);
    if (f && now() - f.at < failCooldownMs) return fallback(f.reason);
    if (!apiKey) return fallback('llm_error');
    let job = inflight.get(slug);
    if (!job) {
      if (!takeDaily()) return fallback('daily_cap');
      job = generate(slug, e).then((r) => { if (r.fail) failedAt.set(slug, { at: now(), reason: r.fail }); return r; }).finally(() => inflight.delete(slug));
      inflight.set(slug, job);
    }
    let timer;
    const late = new Promise((r) => { timer = setTimeout(() => r({ fail: 'warming' }), waitMs); });
    const r = await Promise.race([job, late]);
    clearTimeout(timer);
    return r.sections ? okBody(slug, r.sections, full) : fallback(r.fail);
  }

  return { handle, cached: (slug) => existsSync(cacheFile(slug)) };
}
