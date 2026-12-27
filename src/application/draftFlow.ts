// 준비 화면의 초안 — 저장된 초안은 바로 보이고(GET), 없으면 사람이 누를 때만 만든다(POST make). 네 상태(A 초안·M 만들 수 있음·B AI 금지·C 초안 없는 공고) 판정.
// 모두 무료다(12/23). 화면 글자는 core에서만 꺼낸다. 이 파일은 DOM·저장소·fetch 구현을 모른다(대역을 받는다).
import {
  buildScreenCopy, ctaFor, kindLine, type DraftGate, DRAFT_COPY, DRAFT_MAKE, DRAFT_READY, AI_LABEL, AI_POLISH_LINE, aiPolishOnly, aiBanExcerpt, titleNameFull, SCREEN_GRAPHIC, draftAllowed, draftDone, draftNever, draftStopLine, skeletonRows, toHaeyo,
  type Listing,
} from '@gonggokok/core';

export const DRAFT_API = '/api/team/draft';
export { titleNameFull, toHaeyo, DRAFT_MAKE, draftDone, draftStopLine };
/** 누르기 전에 보이는 한도 안내 두 줄 — 같은 인터넷 몫(서버 IP_CAP)이 먼저 찰 수 있다. 서버 숫자는 바뀔 수 있어 적지 않는다 */
export const DRAFT_NOTE = `${DRAFT_MAKE.note}\n학교처럼 같이 쓰는 인터넷은 더 일찍 끝날 수 있어요`;
/** 저장된 초안을 묻는 시한 */
export const DRAFT_TIMEOUT_MS = 5000;
/** 만드는 동안 다시 묻는 간격과 끝 — 서버는 4.5초가 넘으면 「만드는 중」이라 답하고 뒤에서 마저 만든다 */
export const MAKE_POLL_MS = 3000;
export const MAKE_MAX_MS = 45_000;

const PREP = buildScreenCopy(true).prep;
export const copyDone: string = PREP.copyDone ?? '';
export const frameCopyDone: string = PREP.frameCopyDone ?? '';

/** 복사 직후 알림에 다음 행동 한 마디를 붙인다 — 앞말은 core 복사 완료 글자 그대로 */
export const COPY_NEXT = { draft: '', frame: '이제 문서에 붙여 칸을 채워 보세요', review: '신청하기 전에 하나씩 확인해 보세요', ai: '이제 AI에 붙여 넣어 점검받아 보세요' } as const;
export const copyToast = (done: string, kind: keyof typeof COPY_NEXT): string => (COPY_NEXT[kind] ? `${done.replace(/[.。]$/, '')} · ${COPY_NEXT[kind]}` : done.replace(/[.。]$/, ''));

const SLUG = /^[A-Za-z0-9_-]{1,80}$/;

/** 초안 판정이 켜졌는가 — core DRAFT_READY, 또는 시험 빌드의 빌드 시점 값(PUBLIC_DRAFT_FORCE=1, 실서비스 빌드에는 없다) */
export const draftOn = (ready: boolean = DRAFT_READY, force?: string): boolean => ready || force === '1';
export const DRAFT_ON: boolean = draftOn(DRAFT_READY, (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.PUBLIC_DRAFT_FORCE);

export interface DraftSection { heading: string; body: string }
export type DraftResult =
  | { kind: 'ok'; preview: { heading: string; text: string; truncated: boolean }; headings: string[]; sections?: DraftSection[] }
  | { kind: 'fallback'; reason: string; retryAfterMs?: number };
export interface DraftResponse { ok: boolean; status: number; json(): Promise<unknown> }
export type DraftFetch = (url: string, init: { signal: AbortSignal; method?: string; headers?: Record<string, string>; body?: string }) => Promise<DraftResponse>;

const isSections = (v: unknown): v is DraftSection[] => Array.isArray(v) && v.every((s) => s && typeof s.heading === 'string' && typeof s.body === 'string');

/** 요청 하나 — 시한을 넘기거나 어떤 오류든 fallback. 던지지 않는다. */
async function ask(url: string, init: { method?: string; headers?: Record<string, string>; body?: string }, fetchImpl: DraftFetch, timeoutMs: number): Promise<DraftResult> {
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<DraftResult>((resolve) => { timer = setTimeout(() => { ctl.abort(); resolve({ kind: 'fallback', reason: 'timeout' }); }, timeoutMs); });
  const run = (async (): Promise<DraftResult> => {
    try {
      const r = await fetchImpl(url, { ...init, signal: ctl.signal });
      const b = (await r.json().catch(() => null)) as Record<string, unknown> | null;   // 오류 쪽은 JSON이 아닐 수 있다 — 연결 문제로 말하지 않는다
      if (b && typeof b === 'object' && b.fallback) {
        const reason = typeof b.reason === 'string' ? b.reason : 'frame';
        if (reason === 'repeated_sections' && typeof b.retryAfterMs === 'number' && Number.isFinite(b.retryAfterMs)) {
          return { kind: 'fallback', reason, retryAfterMs: Math.max(0, Math.min(60000, b.retryAfterMs)) };
        }
        return { kind: 'fallback', reason };
      }
      if (!r.ok || !b || b.ok !== true) return { kind: 'fallback', reason: `http_${r.status}` };
      const p = b.preview as { heading?: unknown; text?: unknown; truncated?: unknown } | undefined;
      if (!p || typeof p.heading !== 'string' || typeof p.text !== 'string' || !p.text || !Array.isArray(b.headings)) return { kind: 'fallback', reason: 'bad_format' };
      return {
        kind: 'ok', preview: { heading: p.heading, text: p.text, truncated: p.truncated === true }, headings: b.headings.filter((h): h is string => typeof h === 'string'),
        ...(isSections(b.sections) && b.sections.length ? { sections: b.sections } : {}),
      };
    } catch { return { kind: 'fallback', reason: ctl.signal.aborted ? 'timeout' : 'network' }; }
  })();
  try { return await Promise.race([run, late]); } finally { clearTimeout(timer); }
}

/** 저장된 초안이 있으면 받는다 — 화면이 열릴 때 쓰는 길이라 새로 만들지 않는다 */
export async function loadDraft(slug: string, full: boolean, fetchImpl: DraftFetch, timeoutMs: number = DRAFT_TIMEOUT_MS): Promise<DraftResult> {
  if (!SLUG.test(slug)) return { kind: 'fallback', reason: 'bad_slug' };
  return ask(`${DRAFT_API}?s=${encodeURIComponent(slug)}${full ? '&full=1' : ''}`, {}, fetchImpl, timeoutMs);
}

/** 사람이 눌렀을 때 새로 만든다 — 오래 걸리면 다 될 때까지 저장된 초안을 다시 묻는다 */
export async function makeDraft(slug: string, who: string, fetchImpl: DraftFetch, wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<DraftResult> {
  if (!SLUG.test(slug)) return { kind: 'fallback', reason: 'bad_slug' };
  let r = await ask(DRAFT_API, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, full: true, make: true, who }) }, fetchImpl, 15_000);
  for (let spent = 0; r.kind === 'fallback' && (r.reason === 'warming' || r.reason === 'timeout') && spent < MAKE_MAX_MS; spent += MAKE_POLL_MS) {
    await wait(MAKE_POLL_MS);
    r = await loadDraft(slug, true, fetchImpl);
  }
  return r;
}

export type DraftAsk = (body: { slug: string; idea: string; full: true; make: boolean; who: string }) => Promise<{ status: number; json: unknown }>;
/** 편집 화면의 만들기 — 아이디어로 새로 만들고, 오래 걸리면 다 될 때까지 make:false로 묻는다(아이디어는 주소에 남지 않게 늘 본문으로). 잠깐 끊긴 물음은 다음에 다시 묻는다 */
export async function makeIdeaDraft(slug: string, idea: string, who: string, ask: DraftAsk, wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms))): Promise<{ status: number; json: unknown }> {
  const body = { slug, idea, full: true, who } as const;
  let r = await ask({ ...body, make: true });
  for (let spent = 0; (r.json as { reason?: unknown } | null)?.reason === 'warming' && spent < MAKE_MAX_MS; spent += MAKE_POLL_MS) {
    await wait(MAKE_POLL_MS);
    r = await ask({ ...body, make: false }).catch(() => r);
  }
  return r;
}

const WHO = 'gk_who';
/** 하루 횟수를 세는 이 기기의 무작위 번호 — 이름·연락처와 이어지지 않는다. 저장이 막힌 기기는 빈 값(서버가 주소로 센다) */
export function deviceId(store: Pick<Storage, 'getItem' | 'setItem'>, fresh: () => string = () => crypto.randomUUID()): string {
  try {
    const saved = store.getItem(WHO);
    if (saved && /^[0-9a-f-]{36}$/.test(saved)) return saved;
    const id = fresh(); store.setItem(WHO, id); return id;
  } catch { return ''; }
}

const PRESSED = 'gk_make';
/** 상세·맞는 대회에서 「초안 만들기」를 눌렀다는 표시 — 준비 화면이 한 번만 꺼내 바로 만들기 시작한다(두 번 누르게 하지 않는다) */
export const markPressed = (store: Pick<Storage, 'setItem'>, slug: string): void => { try { store.setItem(PRESSED, slug); } catch { /* 준비 화면에서 누르면 된다 */ } };
export function takePressed(store: Pick<Storage, 'getItem' | 'removeItem'>, slug: string): boolean {
  try { const hit = store.getItem(PRESSED) === slug; store.removeItem(PRESSED); return hit; } catch { return false; }
}

/** AI 금지 공고인가의 반대 — core 판정 한 곳(금지면 서버를 부르지 않는다) */
export const isDraftAllowed = (l: Pick<Listing, 'aiUse'>): boolean => draftAllowed(l);

export type DraftState = 'A' | 'M' | 'B' | 'C';
export interface DraftView {
  state: DraftState;
  title: string;
  /** 제목 아래 한 줄 */
  note: string | null;
  /** A만: 초안 전체 */
  sections: DraftSection[];
  /** B만: 「이 대회는 AI 사용이 금지돼 있어요」 */
  forbiddenLine: string | null;
  /** 요건 검토가 열리는 공고 — 누르는 글자·바 옆 한 줄·복사 알림이 이 값 하나를 본다 */
  review: boolean;
}

/** 금지 공고의 제목 아래 한 줄과 색 — 다듬기만 되는 공고는 주황 */
export const banLineOf = (q: string | null | undefined, category: Listing['category']): string => kindLine(category, aiPolishOnly(q) ? AI_POLISH_LINE : PREP.draftForbidden ?? '');
export const banToneOf = (q: string | null | undefined): 'warn' | 'no' => (aiPolishOnly(q) ? 'warn' : 'no');
/** 만들기에 실패한 뒤의 버튼 글자 */
export const DRAFT_AGAIN = '다시 만들기';

/** 네 상태 판정. 꺼짐이면 null(준비 틀만). gate = 화면이 가진 공고 자료의 core draftGate — 걸리면 서버를 부르지 않고 서버 답(result)도 보지 않는다(서버가 429여도 같은 화면, 12/25). */
export function draftView(o: { ready: boolean; name: string; allowed: boolean; gate?: DraftGate | null; result: DraftResult | null }): DraftView | null {
  if (!o.ready) return null;
  const fill = (s: string | null | undefined): string => (s ?? '').replace('{name}', titleNameFull(o.name));
  const base = { title: fill(PREP.draftFailTitle), note: null, sections: [], forbiddenLine: null, review: false };
  if (!o.allowed || o.gate === 'ai_forbidden') return { ...base, state: 'B', title: fill(PREP.title), forbiddenLine: PREP.draftForbidden ?? null };
  if (o.gate) return { ...base, state: 'C', note: o.gate === 'not_writing' ? NO_WRITING_NOTE : NO_CRITERIA_NOTE, review: true };
  const r = o.result;
  if (r?.kind === 'ok' && r.sections?.length) return { ...base, state: 'A', title: fill(PREP.draftTitle), sections: r.sections };
  if (r?.kind === 'fallback' && draftNever(r.reason)) return { ...base, state: 'C' };   // 서버가 아직 모르는 새 공고 — 한 줄 없음, 글쓰기 길 그대로
  return { ...base, state: 'M' };
}

/** 준비 화면 맨 위 그래픽 1개 — A 📝 · B 🚫 · 준비 틀 📑. 주소는 core SCREEN_GRAPHIC 한 곳 */
export const heroOf = (state: DraftState | null): string => (state === 'A' ? SCREEN_GRAPHIC.draft : state === 'B' ? SCREEN_GRAPHIC.ban : SCREEN_GRAPHIC.frame);

/** AI 금지 배지 글자 — 상세와 같은 core AI_LABEL.FORBIDDEN */
export const AI_BAN_BADGE: string = AI_LABEL.FORBIDDEN;

/** 이 공고로 초안을 만들 수 있는가 — 저장된 초안이 있거나, 없어도 만들 수 있는 공고. 아직 모르면(null) 공고의 AI 구분만 본다 */
export const canDraft = (aiUse: string, r: DraftResult | null): boolean => DRAFT_ON && aiUse !== 'FORBIDDEN' && !(r?.kind === 'fallback' && draftNever(r.reason));
/** 이미 만든 초안이 있는 대회 — 눌러도 새로 만들지 않고 그것을 연다 */
export const DRAFT_SEE = '이 대회 초안 보기';
/** 공고 하나의 주 버튼 글자 — 초안을 만들 수 없는 대회는 「준비 시작하기」(눌렀는데 준비 틀이 열리는 길 0) */
export const ctaLabelFor = (aiUse: string, r: DraftResult | null, category: Listing['category']): string => kindLine(category, canDraft(aiUse, r) && r?.kind === 'ok' ? DRAFT_SEE : ctaFor(canDraft(aiUse, r) ? aiUse : 'FORBIDDEN', DRAFT_ON));

/** 원고 블록 머리 라벨 — core DRAFT_COPY.draftBlockLabel(「예시 문장」) */
export const DRAFT_BLOCK_LABEL: string = DRAFT_COPY.draftBlockLabel ?? '';
/** 준비 화면 「더 보기」 접힘 — 펼치면 무엇이 나오는지 말한다 */
export const MORE_OPEN_LABEL = '목차와 점검표 보기';
export const MORE_CLOSE_LABEL = '접기';
/** 준비 A 끝 다음 행동 — 복사한 뒤 막다른 느낌을 없앤다(글자 뒤 › 는 화면이 붙인다) */
export const NEXT_PICKS_LABEL = '맞는 대회로 돌아가기';
/** 질문에 답한 적이 없으면 돌아갈 곳이 없다 — 처음 보는 사람 말로 */
export const NEXT_FIRST_LABEL = '나한테 맞는 대회 보기';
/** 편집 화면으로 가는 줄 — 이 기기에 쓰던 것이 있을 때만 「이어 쓰기」 */
export const editorLinkLabel = (saved: boolean): string => (saved ? '내 초안 이어 쓰기' : '내 아이디어로 직접 쓰기');
/** 요건 검토가 열리는 공고(draftGate가 not_writing·no_criteria) — 쓰던 초안이 있어도 열리는 화면 이름 그대로(12/25) */
export const REVIEW_LINK_LABEL = '요건 검토';
export const prepLinkLabel = (review: boolean, saved: boolean): string => (review ? REVIEW_LINK_LABEL : editorLinkLabel(saved));
/** 편집 화면 끝 한 줄 */
export const EDITOR_NOTE = '초안은 뼈대예요. 내 경험으로 바꿔서 내 주세요';

/** 준비 A 항목 블록의 줄 — 이름표는 첫 항목(seen.labeled가 아직 false)에만, 둘째부터는 이름표 없이 같은 순서 + 예시 문장은 인용 꼴 */
export function labelPlan(rows: readonly { label: string | null; text: string }[], seen: { labeled: boolean }): { label: string | null; text: string; quote: boolean }[] {
  const later = seen.labeled;
  const out = rows.map((r) => ({ label: later ? null : r.label, text: r.text, quote: later && r.label === DRAFT_BLOCK_LABEL }));
  if (!later && rows.some((r) => r.label)) seen.labeled = true;
  return out;
}

/** AI 점검 복사 버튼 — AI 금지 공고(B)에서는 없다(금지 공고에서 AI를 권하면 실격 위험) */
export const showAiCopy = (v: DraftView | null): boolean => !v || v.state !== 'B';
/** 준비 틀 복사 바 옆 한 줄 */
export const FRAME_BAR_NOTE = '이 틀을 보고 직접 써 주세요';
/** 요건 검토 공고의 바 옆 한 줄 — 직접 써 달라는 말이 안 맞는다 */
export const REVIEW_BAR_NOTE = '신청하기 전에 하나씩 확인해 주세요';
export const reviewNote = (review: boolean): string => (review ? REVIEW_BAR_NOTE : FRAME_BAR_NOTE);
/** 제목 아래 한 줄 — 없는 초안 이야기는 하지 않고 이 공고에서 할 일만 */
export const NO_WRITING_NOTE = '자격과 제출 서류를 확인하는 공고예요';
export const NO_CRITERIA_NOTE = '원문에서 읽은 요건을 확인해 주세요';
/** 복사 바 옆 한 줄 — core prep.copyNote(켜짐이면 「본인 경험으로 바꿔 써야 제출할 수 있어요」) */
export const copyNote = (draft: boolean): string => buildScreenCopy(draft).prep.copyNote ?? '';

/** 초안 본문 → 「이름표 + 글」 줄 — core skeletonRows 한 곳 */
export const draftRowsOf = (body: string): { label: string | null; text: string }[] => skeletonRows(body);

/** 「초안 복사하기」가 클립보드에 넣는 글 — 뼈대 예시 한 줄 + 항목별 제목·본문 */
export function draftCopyText(name: string, sections: readonly DraftSection[]): string {
  return [`${name}`, PREP.draftNote ?? '', '', ...sections.flatMap((s) => [`## ${s.heading}`, s.body, ''])].join('\n').trimEnd();
}
export const DRAFT_COPY_CTA: string = PREP.copyCta ?? '';

/** B 화면 근거 한 줄 — 「원문: “…”」. 금지 문장은 kit.aiBanQuote, 없으면 공고의 AI 조항 인용(aiUse). 길면 120자에서 자른다 */
export function banQuoteLine(q: string | null | undefined): string | null {
  const t = aiBanExcerpt(q);   // 휴대폰 2줄에 「AI」 대목이 보이게 core가 AI 대목 머리부터 자른다(원문 부분 문자열만)
  if (!t) return null;
  return `원문: “${t.length > 120 ? `${t.slice(0, 119).trimEnd()}…` : t}”`;
}
export const banQuoteOf = (l: { kit?: { aiBanQuote?: string | null } | null; clauses?: readonly { kind: string; quote: string }[] }): string | null =>
  banQuoteLine(l.kit?.aiBanQuote ?? l.clauses?.find((c) => c.kind === 'AI_USE')?.quote ?? null);
