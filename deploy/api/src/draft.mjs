// AI 초안 맛보기(SPEC-AI초안맛보기 §2·§3) — 세 문(웹 입구·토스 미니앱·어플)이 같은 경로를 부른다.
// 규칙(금지 판정·프롬프트·파싱·위반 검사·앞부분)은 core vendor 사본만 쓰고, 여기는 Gemini 호출·파일 캐시·속도 제한·시한만 맡는다.
// 로그인·개인 저장 없음: 저장하는 건 공고별 초안 캐시(slug 키)뿐.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DRAFT_REPEAT_PREFIX, draftPrompt, parseDraft, draftViolations, draftPreview, draftGate } from '../vendor/aiDraft.ts';
import { ideaDraftPrompt, draftIdeaProblem } from '../vendor/ideaDraft.ts';
import { createHash } from 'node:crypto';

/** 허용 Origin — 앱인토스 미니앱(공식 server-api.md: 실서비스 https://<appName>.apps.tossmini.com, SDK cli: .web / .private-web 꼴도 함께) + 웹 입구 정식 주소. appName은 miniApp.ts 가안 gonggokok. */
export const ORIGINS = [
  'https://gonggokok.apps.tossmini.com',
  'https://gonggokok.private-apps.tossmini.com',
  'https://gonggokok.web.tossmini.com',
  'https://gonggokok.private-web.tossmini.com',
  'https://gonggo.oaksoo.com',
];

/**
 * 모델 대체 사슬 — 429(한도)·503(과부하)·404(없음)·시한 초과면 다음 모델. 순서는 상수(2026-12-07 19:3x 실측):
 * 3.1-flash-lite 200 정상 · 2.5-flash 일일 한도 소진(429, 한도가 풀리면 되살아남) · 3.5-flash 503 · 3.5-flash-lite·flash-lite-latest 429 · 3.8-flash 503·응답 지연.
 * 2.5-flash-lite는 신규 사용자 404라 넣지 않는다. 한 모델 장애가 초안 전체를 끊지 않게 하는 게 목적(SPEC-AI초안맛보기 §1 5초 안 표시).
 */
export const MODEL_CHAIN = ['gemini-3.1-flash-lite', 'gemini-2.5-flash', 'gemini-3.5-flash', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-3.8-flash'];
export const DEFAULT_MODEL = MODEL_CHAIN[0];
/** 생각을 끄는 설정 — 3.5 이상·latest는 thinkingBudget 0을 400으로 거절하고 thinkingLevel만 받는다, 3.8은 minimal도 거절해 low(2026-12-22 실측). 400은 사슬을 멈추므로 모델마다 맞는 꼴로 보낸다. */
export const thinkingFor = (m) => (/3\.8/.test(m) ? { thinkingLevel: 'low' } : /3\.[5-9]|latest/.test(m) ? { thinkingLevel: 'minimal' } : { thinkingBudget: 0 });
/** 모델 하나를 기다리는 최대 — 응답이 없는 모델이 사슬 전체 시간을 먹지 않게 */
export const ATTEMPT_MS = 8_000;
/** 한도·과부하로 막힌 모델을 건너뛰는 시간(404는 하루) */
export const SKIP_MS = 5 * 60_000;
const NEXT_STATUS = new Set([429, 503, 500, 502, 504]);
/** 화면 시한 5초 − 왕복·렌더 여유 0.5초 = 서버가 기다리는 최대. 못 끝나면 준비 틀 신호를 주고 뒤에서 계속 만든다. */
export const WAIT_MS = 4500;
/** 뒤에서 계속 만드는 호출의 최대 시간(첫 생성이 5초를 넘어도 다음 요청이 캐시를 맞히게) */
export const LLM_TIMEOUT_MS = 25_000;
/** IP당 분당 요청 — 추천 카드 3장을 사람이 넘겨 보는 속도(분당 3~4회)의 3배. nginx(분당 60·burst 20)는 엣지 방어, 이건 초안 전용 */
export const RPM = 10;
/** 저장된 초안을 보기만 하는 요청의 분당 상한(주소마다) — 학교 와이파이처럼 주소 하나를 여럿이 쓴다. 모델을 부르지 않아 넉넉히 둔다 */
export const OPEN_RPM = 60;
/** 하루 새 생성 상한 — 열린 공고 약 700건 × 1회(캐시)가 정상 총량이라, 데우기 + 자연 유입을 덮되 폭주(1건 약 0.001달러 기준 하루 약 0.4달러)를 끊는다 */
export const DAILY_CAP = 400;
/** 한 사람이 하루에 새로 만드는 초안 — 이미 만들어진 초안을 보는 것은 세지 않는다(사용자 12/23: 전부 무료, 초안만 사람별 하루 한도) */
export const PERSON_CAP = 3;
/** 한 주소(IP)가 하루에 새로 만드는 초안 — 학교·통신사는 여러 사람이 한 주소를 쓴다. 33명이 저마다 3번 쓸 몫(30이었을 때는 10명이면 막혔다, 12/23) */
export const IP_CAP = 100;
/** 하루치 가운데 처음 온 주소에 남겨 두는 몫 — 여기부터는 주소마다 PERSON_CAP번까지만. 몇 주소가 몰아 써도 처음 온 사람은 만든다 */
export const FIRST_RESERVE = 100;
/** 데우기 도구(warm-draft)가 하루에 쓰는 최대 — 나머지는 늘 사람 몫 */
export const WARM_CAP = 150;
/** 실패한 까닭을 묻기만 하는 요청에 알려 주는 시간 */
export const FAIL_COOLDOWN_MS = 60_000;
/** 실패 직후 다시 눌러도 새로 안 만드는 시간 — 연달아 누른 것만 막는다. 60초였을 때는 「다시 눌러 주세요」대로 눌러도 같은 실패만 돌아왔다(12/23). 비용은 분당·하루 상한이 막는다 */
export const PRESS_REST_MS = 3_000;

const fallback = (reason, status = 200, extra = {}) => ({ status, json: { fallback: 'frame', reason, ...extra } });
const kstDay = (ms) => new Date(ms + 9 * 3600 * 1000).toISOString().slice(0, 10);

export function createDraftService({ inputs, cacheDir, fetchImpl = globalThis.fetch, apiKey = process.env.GEMINI_API_KEY, model = process.env.GEMINI_MODEL || '', now = Date.now, waitMs = WAIT_MS, rpm = RPM, openRpm = OPEN_RPM, dailyCap = DAILY_CAP, personCap = PERSON_CAP, ipCap = IP_CAP, reserve = Math.min(FIRST_RESERVE, Math.floor(dailyCap / 4)), warmCap = WARM_CAP, llmTimeoutMs = LLM_TIMEOUT_MS, failCooldownMs = FAIL_COOLDOWN_MS, pressRestMs = PRESS_REST_MS, attemptMs = ATTEMPT_MS, skipMs = SKIP_MS }) {
  mkdirSync(cacheDir, { recursive: true });
  const chain = model ? [model, ...MODEL_CHAIN.filter((m) => m !== model)] : MODEL_CHAIN;
  const skipUntil = new Map();  // 모델 → 이 시각까지 건너뜀
  const hits = new Map();       // ip → [시각…] (최근 1분)
  const inflight = new Map();   // slug → Promise<{ok, sections}|{fail}>
  const failedDraft = (reason, remaining) => reason === 'repeated_sections'
    ? fallback(reason, 200, { retryAfterMs: Math.max(0, Math.ceil(remaining)) })
    : fallback(reason);
  const failedAt = new Map();   // slug → { at, reason }
  // 오늘 쓴 횟수 — 다시 켜도 잊지 않게 파일에 둔다. 사람·주소는 그날만 쓰는 해시로만 남긴다
  const dayFile = join(cacheDir, '_day.json');
  let day = { key: '', n: 0, warm: 0, who: {} };
  try { const d = JSON.parse(readFileSync(dayFile, 'utf8')); if (typeof d?.key === 'string' && Number.isInteger(d.n) && Number.isInteger(d.warm) && d.who && typeof d.who === 'object') day = d; } catch { /* 처음이거나 깨졌으면 0부터 */ }
  const saveDay = () => { const tmp = `${dayFile}.tmp`; writeFileSync(tmp, JSON.stringify(day)); renameSync(tmp, dayFile); };

  const cacheFile = (slug) => join(cacheDir, `${slug}.json`);
  const readCache = (slug) => { try { return JSON.parse(readFileSync(cacheFile(slug), 'utf8')); } catch { return null; } };
  const writeCache = (slug, sections, usedModel, inputHash) => {
    const tmp = `${cacheFile(slug)}.tmp`;
    writeFileSync(tmp, JSON.stringify({ sections, model: usedModel, inputHash, at: now() }));
    renameSync(tmp, cacheFile(slug));
  };

  function rateLimited(who, max) {
    const t = now();
    const list = (hits.get(who) ?? []).filter((x) => t - x < 60_000);
    if (list.length >= max) { hits.set(who, list); return true; }
    list.push(t); hits.set(who, list);
    if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((x) => t - x < 60_000)) hits.delete(k);
    return false;
  }

  /** 새 초안 하나를 만들 자리를 잡는다 — { stop: 까닭 } 또는 { undo }(못 만들면 사람 횟수를 돌려준다. 전체 횟수는 모델을 이미 불렀으므로 그대로) */
  function takeDaily({ ip, who, warm }) {
    const k = kstDay(now());
    if (day.key !== k) day = { key: k, n: 0, warm: 0, who: {} };
    const mark = (s) => createHash('sha256').update(`${k}|${s}`).digest('hex').slice(0, 16);
    const person = mark(/^[0-9a-f-]{36}$/.test(who ?? '') ? `who:${who}` : `ip-only:${ip}`), addr = mark(`ip:${ip}`);
    if (day.n >= dailyCap) return { stop: 'daily_cap' };
    const reserved = day.n >= dailyCap - reserve;
    if (warm) {
      if (reserved || day.warm >= warmCap) return { stop: 'warm_cap' };
      day.warm += 1;
    } else {
      if ((day.who[person] ?? 0) >= personCap) return { stop: 'person_cap' };
      if ((day.who[addr] ?? 0) >= ipCap) return { stop: 'addr_cap' };   // 내가 쓴 3번이 아니라 같은 인터넷을 쓰는 사람들의 몫
      if (reserved && (day.who[addr] ?? 0) >= personCap) return { stop: 'daily_cap' };
      for (const x of [person, addr]) day.who[x] = (day.who[x] ?? 0) + 1;
    }
    day.n += 1; saveDay();
    return { undo: () => { if (warm || day.key !== k) return; for (const x of [person, addr]) day.who[x] -= 1; saveDay(); } };
  }

  /** 모델 하나에 1회 — { text } | { next: true }(다음 모델로) | { stop: true }(요청 자체 문제, 넘기지 않음) */
  async function callModel(m, prompt, signal) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), attemptMs);
    const onOuter = () => ctl.abort();
    signal.addEventListener('abort', onOuter);
    try {
      const res = await Promise.race([
        fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 2000, thinkingConfig: thinkingFor(m) } }),
          signal: ctl.signal,
        }),
        new Promise((_, rej) => ctl.signal.addEventListener('abort', () => rej(new Error('timeout')))),
      ]);
      if (!res.ok) {
        if (res.status === 404) { skipUntil.set(m, now() + 24 * 3600_000); return { next: true }; }
        if (NEXT_STATUS.has(res.status)) { skipUntil.set(m, now() + skipMs); return { next: true }; }
        return { stop: true };
      }
      const j = await res.json();
      const text = (j?.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? '').join('');
      return text ? { text } : { next: true };
    } catch { skipUntil.set(m, now() + skipMs); return { next: true }; } finally { clearTimeout(timer); signal.removeEventListener('abort', onOuter); }
  }

  /** 사슬을 차례로 — 처음 성공한 모델의 글과 이름. 전부 실패면 null */
  async function callGemini(prompt, exclude = []) {
    const all = new AbortController();
    const timer = setTimeout(() => all.abort(), llmTimeoutMs);
    try {
      const live = chain.filter((m) => !exclude.includes(m) && (skipUntil.get(m) ?? 0) <= now());
      for (const m of live.length || exclude.length ? live : chain) {
        if (all.signal.aborted) break;
        const r = await callModel(m, prompt, all.signal);
        if (r.text) return { text: r.text, model: m };
        if (r.stop) break;
      }
      return null;
    } finally { clearTimeout(timer); }
  }

  /** 생성 1회 — 검사 통과분만 캐시. 반환: { sections } | { fail: reason } */
  async function generate(key, e, frame, prompt, inputHash, idea) {
    if (!prompt) return { fail: 'no_criteria' };
    // 형식 불합격·위반이면 사슬의 다음 모델로 딱 1회만 다시(공고당 응답 받는 호출 최대 2회) —
    // 12/07 실측: 3.1-flash-lite 한 모델로는 표본 3개가 한 번에 안 통과(violation·bad_format이 확률로 섞임). 2회가 상한인 이유는 비용·시한: 공고 1건 약 0.001달러×2, 두 번째 호출이 waitMs(4.5초)를 넘으면 뒤에서 캐시를 채운다.
    const tried = [];
    let fail = 'llm_error';
    for (let attempt = 0; attempt < 2; attempt++) {
      const got = await callGemini(prompt, tried);
      if (!got) return { fail: attempt === 0 ? 'llm_error' : fail };
      tried.push(got.model);
      const parsed = parseDraft(got.text, frame);
      if (!parsed.ok) { fail = 'bad_format'; continue; }
      const issues = draftViolations(parsed, e.l, { idea, frame });
      if (issues.length) {
        fail = issues.some(issue => issue.startsWith(DRAFT_REPEAT_PREFIX)) ? 'repeated_sections' : 'violation';
        continue;
      }
      writeCache(key, parsed.sections, got.model, inputHash);
      return { sections: parsed.sections, model: got.model };
    }
    return { fail };
  }

  const okBody = (slug, sections, full, usedModel) => ({ status: 200, json: { ok: true, slug, preview: draftPreview({ sections }), headings: sections.map((s) => s.heading), ...(usedModel ? { model: usedModel } : {}), ...(full ? { sections } : {}) } });

  async function handle({ slug, ip = 'unknown', full = false, idea: rawIdea = '', crawler = false, make = true, who = '', warm = false }) {
    if (typeof slug !== 'string' || !/^[a-z0-9-]{1,60}$/.test(slug)) return fallback('unknown_slug', slug === undefined || slug === '' ? 400 : 404);
    // §65 지원자 아이디어(선택) — 검사(300자·연락처·링크 0) 실패면 LLM 0으로 400. 캐시 키 = 공고 + 아이디어 해시(공통 초안 캐시와 섞이지 않는다)
    const idea = typeof rawIdea === 'string' ? rawIdea.trim() : '';
    if (idea && draftIdeaProblem(idea)) return fallback('bad_idea', 400, { error: { code: 'bad_idea', message: draftIdeaProblem(idea) } });
    const key = idea ? `${slug}~${createHash('sha256').update(idea).digest('hex').slice(0, 12)}` : slug;
    if (make ? rateLimited(ip, rpm) : rateLimited(`open:${ip}`, openRpm)) return fallback('rate_limited', 429, { error: { code: 'rate_limited', message: '잠시 뒤에 다시 해 주세요' } });
    const e = inputs[slug];
    if (!e) return fallback('unknown_slug', 404);
    // 금지 → ai_forbidden · 평가항목 없음 → no_criteria · 급부 지원(장려금·대출·수수료 환급) → not_writing — 판정은 core 한 곳(draftGate)
    const gate = draftGate(e.l, { criteria: e.criteria ?? [], source: e.source });
    if (gate) return fallback(gate);
    const frame = { criteria: e.criteria, purpose: e.purpose, source: e.source };
    const prompt = idea ? ideaDraftPrompt(e.l, frame, idea) : draftPrompt(e.l, frame); // §65 아이디어가 있으면 원문 제출물 + 아이디어 칸(core ideaDraftPrompt), 없으면 옛 프롬프트 그대로
    // 공고 수정·작성 규칙 변경 시 이전 초안은 재사용하지 않는다. 원문과 아이디어는 해시로만 대조한다.
    const inputHash = createHash('sha256').update(JSON.stringify([e, prompt])).digest('hex');
    const cached = readCache(key);
    if (cached?.inputHash === inputHash && Array.isArray(cached.sections) &&
        cached.sections.every(s => typeof s?.heading === 'string' && typeof s.body === 'string')) {
      // 새 응답과 같은 검사로 원문 순서, 누락, 중복과 본문 형식을 모두 확인한다.
      const parsed = parseDraft(cached.sections.map(s => `## ${s.heading}\n${s.body}`).join('\n'), frame);
      if (parsed.ok && !draftViolations(parsed, e.l, { idea, frame }).length) return okBody(slug, parsed.sections, full, cached.model);
    }
    // 화면이 열리기만 한 요청은 저장된 초안까지만 — 이름을 숨긴 로봇이 화면을 한 장씩 열어 하루 몫을 17분 만에 다 썼다(12/23). 새로 만들기는 사람이 누를 때만
    const f = failedAt.get(key), since = f ? now() - f.at : Infinity;
    if (!make) return inflight.has(key) ? fallback('warming') : since < failCooldownMs ? failedDraft(f.reason, pressRestMs - since) : fallback('not_made');   // 만드는 중이면 화면이 잠시 뒤 다시 묻는다
    // 크롤러는 저장된 초안까지만 — 새로 만들면 Gemini와 T3 크레딧이 나간다(12/22 초안 요청의 78%가 봇)
    if (crawler) return fallback('crawler');
    if (since < pressRestMs) return failedDraft(f.reason, pressRestMs - since);
    if (!apiKey) return fallback('llm_error');
    let job = inflight.get(key);
    if (!job) {
      const seat = takeDaily({ ip, who, warm });
      if (seat.stop) return fallback(seat.stop);
      job = generate(key, e, frame, prompt, inputHash, idea).then((r) => { if (r.fail) { console.log(`초안 실패 ${slug} ${r.fail}${idea ? ' 아이디어' : ''}`); failedAt.set(key, { at: now(), reason: r.fail }); seat.undo(); } return r; }).finally(() => inflight.delete(key));
      inflight.set(key, job);
    }
    let timer;
    const late = new Promise((r) => { timer = setTimeout(() => r({ fail: 'warming' }), waitMs); });
    const r = await Promise.race([job, late]);
    clearTimeout(timer);
    return r.sections ? okBody(slug, r.sections, full, r.model) : failedDraft(r.fail, pressRestMs);
  }

  return { handle, cached: (slug) => existsSync(cacheFile(slug)) };
}
