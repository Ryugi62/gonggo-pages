// U4(SPEC-AI초안맛보기 §2·화면명세 §4·§5) — 웹 초안 맛보기: 서버 경로 한 번(5초 시한) → 세 상태(A 초안·B AI 금지·C 실패) 판정, 무료 1개, 구독 이어받기 링크.
// 화면 글자는 core buildScreenCopy에서만 꺼낸다. 이 파일은 DOM·fetch 구현을 모른다(대역 fetch를 받는다).
import {
  buildScreenCopy, ctaFor, DRAFT_COPY, DRAFT_READY, freeUsedLine, AI_LABEL, aiBanExcerpt, titleNameFull, SCREEN_GRAPHIC, canOpenFree, encodeContinue, parseAnswers, tossOpenLink, buildPrepFrame, draftAllowed, skeletonRows, toHaeyo,
  type PrepFrame, type Usage, type Listing,
} from '@gonggokok/core';

export const DRAFT_API = '/api/team/draft';
/** 카드·상세·준비 제목이 쓰는 공고 이름 한 규칙 — core titleNameFull(세 문 같은 이름) */
export { titleNameFull };
/** 화면 시한(서버는 4.5초 — 왕복·렌더 여유 0.5초) */
export const DRAFT_TIMEOUT_MS = 5000;
/** 이어받기 링크 스위치(SPEC-세문통일 §4-9): 앱 -25가 12/08 18:23 출시돼 켠다(U9 ⑥). 꺼짐이면 지금 쓰는 앱 링크 */
export const CONTINUE_LINK_ON = true;

/** 「초안을 복사했어요」 — core prep.copyDone(초안이 켜진 글자 묶음에서) */
export const copyDone: string = buildScreenCopy(true).prep.copyDone ?? '';
/** 「틀을 복사했어요」 — core prep.frameCopyDone(마침표·「만」 없는 같은 꼴, 5회차 r1) */
export const frameCopyDone: string = buildScreenCopy(true).prep.frameCopyDone ?? '';

/** 복사 직후 알림에 다음 행동 한 마디를 붙인다(웹 11회차 장부: 복사하고 나면 무엇을 할지 모르는 끝) — 앞말은 core 복사 완료 글자 그대로 */
export const COPY_NEXT = { draft: '', frame: '이제 문서에 붙여 칸을 채워 보세요', ai: '이제 AI에 붙여 넣어 점검받아 보세요' } as const;   // 15회차: 초안 복사는 고정 안내(본인 경험으로 바꿔 써야 제출…)가 이미 말해 한 마디를 붙이지 않는다
export const copyToast = (done: string, kind: keyof typeof COPY_NEXT): string => (COPY_NEXT[kind] ? `${done.replace(/[.。]$/, '')} · ${COPY_NEXT[kind]}` : done.replace(/[.。]$/, ''));

const SLUG =/^[A-Za-z0-9_-]{1,80}$/;

/** 초안 판정이 켜졌는가 — core DRAFT_READY, 또는 시험 빌드의 빌드 시점 값(PUBLIC_DRAFT_FORCE=1, 실서비스 빌드에는 없다) */
export const draftOn = (ready: boolean = DRAFT_READY, force?: string): boolean => ready || force === '1';

export interface DraftSection { heading: string; body: string }
export type DraftResult =
  | { kind: 'ok'; preview: { heading: string; text: string; truncated: boolean }; headings: string[]; sections?: DraftSection[] }
  | { kind: 'fallback'; reason: string; retryAfterMs?: number };

export interface DraftResponse { ok: boolean; status: number; json(): Promise<unknown> }
export type DraftFetch = (url: string, init: { signal: AbortSignal }) => Promise<DraftResponse>;

const isSections = (v: unknown): v is DraftSection[] => Array.isArray(v) && v.every((s) => s && typeof s.heading === 'string' && typeof s.body === 'string');

/** 서버 경로 GET 하나 — 시한을 넘기거나 어떤 오류든 fallback(C). 던지지 않는다. */
export async function loadDraft(slug: string, full: boolean, fetchImpl: DraftFetch, timeoutMs: number = DRAFT_TIMEOUT_MS): Promise<DraftResult> {
  if (!SLUG.test(slug)) return { kind: 'fallback', reason: 'bad_slug' };
  const ctl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<DraftResult>((resolve) => { timer = setTimeout(() => { ctl.abort(); resolve({ kind: 'fallback', reason: 'timeout' }); }, timeoutMs); });
  const url = `${DRAFT_API}?s=${encodeURIComponent(slug)}${full ? '&full=1' : ''}`;
  const run = (async (): Promise<DraftResult> => {
    try {
      const r = await fetchImpl(url, { signal: ctl.signal });
      const b = (await r.json()) as Record<string, unknown> | null;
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
        ...(full && isSections(b.sections) && b.sections.length ? { sections: b.sections } : {}),
      };
    } catch { return { kind: 'fallback', reason: ctl.signal.aborted ? 'timeout' : 'network' }; }
  })();
  try { return await Promise.race([run, late]); } finally { clearTimeout(timer); }
}

/** AI 금지 공고인가의 반대 — core 판정 한 곳(금지면 서버를 부르지 않는다) */
export const isDraftAllowed = (l: Pick<Listing, 'aiUse'>): boolean => draftAllowed(l);

/** 무료 1개 — core canOpenFree 한 곳(웹에서 연 것은 usage.framesOpened) */
export const canOpenFreeFor = (u: Pick<Usage, 'framesOpened'>, slug: string): boolean => canOpenFree({ opened: u.framesOpened, fromWeb: null, paid: false }, slug);

export type DraftState = 'A' | 'B' | 'C';
export interface DraftView {
  state: DraftState;
  title: string;
  /** A만: 「본인 경험으로 바꿔 쓰는 뼈대 예시예요」 */
  note: string | null;
  /** A 맛보기: 앞부분 한 항목의 제목·본문 */
  heading: string | null;
  body: string | null;
  /** A 전체(무료 1개 안): 전체 항목 */
  sections: DraftSection[];
  /** A 맛보기: 잠김 줄 — 아직 못 보는 항목 제목들 */
  lockedHeadings: string[];
  /** A 맛보기: 잠긴 항목 위 한 줄 — 왜 잠겼는지(무료 1개를 썼다) */
  lockLine: string | null;
  /** B: 「이 대회는 AI 사용이 금지돼 있어요」 */
  forbiddenLine: string | null;
  /** B·C: 준비 틀 앞부분을 같은 자리에 보인다 */
  showFrame: boolean;
  /** 주 버튼 1개 — subscribe=구독 결정으로 · copy=초안 복사 · frame=이미 열린 준비 틀 화면의 복사 바가 주 버튼 */
  cta: { kind: 'subscribe' | 'copy' | 'frame'; label: string | null };
}

const fill = (s: string | null | undefined, name: string): string => (s ?? '').replace('{name}', name);

/** 세 상태 판정. 꺼짐이면 null(지금 준비 틀 꼴). allowed=false면 서버를 부르지 않았으므로 result는 쓰지 않는다. */
export function draftView(o: { ready: boolean; name: string; allowed: boolean; free: boolean; result: DraftResult | null; lockedFrame?: readonly string[] }): DraftView | null {
  if (!o.ready) return null;
  const copy = buildScreenCopy(true).prep;
  // 제목의 {name} 자리는 core titleNameFull(괄호·부제 뗌, 말줄임 없음) — 화면이 CSS로 최대 2줄(세 문 같은 규칙, 6회차 r1)
  const shown = titleNameFull(o.name);
  // 무료 1개를 쓴 뒤 B·C도 잠긴 꼴 — 잠김 줄 + 잠긴 항목 제목(맛보기 A와 같은 자리)
  const lockedBase = !o.free && o.lockedFrame?.length ? { lockedHeadings: [...o.lockedFrame] } : null;
  const locked = lockedBase ? { ...lockedBase, lockLine: DRAFT_LOCK_LINE } : null;
  const lockedC = lockedBase ? { ...lockedBase, lockLine: DRAFT_COPY.draftFailLocked ?? DRAFT_LOCK_LINE } : null;   // 초안이 없는 대회(C)는 초안을 약속하지 않는 잠김 줄(12/08 어플 9회차 r1)
  // 웹 잠김 주 버튼 = prep.webCta(「토스 앱에서 이어서 보기」) — SPEC 정본, 웹은 구독이 안 된다(8회차 r1: 9회차 「구독하고 나머지 보기」 경유는 되돌림).
  // 가치 설명은 잠김 화면 안 혜택 목록(DRAFT_SUBSCRIPTION_BENEFITS)이 주 버튼 위에서 맡는다. 구독 결정 화면은 PC QR·내 정보 구독 행 길.
  const subscribe = { kind: 'subscribe', label: copy.webCta ?? null } as const;
  const empty = { note: null, heading: null, body: null, sections: [], lockedHeadings: [], forbiddenLine: null, lockLine: null };
  if (!o.allowed) {
    return { ...empty, ...locked, state: 'B', title: fill(copy.title, shown), forbiddenLine: copy.draftForbidden ?? null, showFrame: true, cta: o.free ? { kind: 'frame', label: null } : subscribe };
  }
  const r = o.result;
  if (!r || r.kind !== 'ok') {
    return { ...empty, ...lockedC, state: 'C', title: fill(copy.draftFailTitle, shown), note: copy.draftFailNote ?? null, showFrame: true, cta: o.free ? { kind: 'frame', label: null } : subscribe };
  }
  // 제목은 잠금 여부와 상관없이 core draftTitle 그대로(U9 2차 판정 차이 1: 세 문 같은 글자, 「맛보기」는 제목에 쓰지 않는다)
  const title = fill(copy.draftTitle, shown);
  const base = { ...empty, state: 'A' as const, title, note: copy.draftNote ?? null, showFrame: false };
  if (o.free && r.sections?.length) {
    return { ...base, sections: r.sections, cta: { kind: 'copy', label: copy.copyCta ?? null } };
  }
  const lockedHeadings = r.headings.filter((h) => h !== r.preview.heading);
  return { ...base, heading: r.preview.heading, body: r.preview.text, lockedHeadings, lockLine: lockedHeadings.length ? DRAFT_LOCK_LINE : null, cta: subscribe };
}

/** 웹 잠김 주 버튼 도착지 — 모바일은 바로 토스 앱 이어받기, PC는 폰이 안 열리므로 구독 결정(QR) 화면 */
export const lockedCtaHref = (o: { isPC: boolean; decisionHref: string; continueHref: string }): string => (o.isPC ? o.decisionHref : o.continueHref);

/** 준비 화면 맨 위 그래픽 1개 — A 📝 · B 🚫 · C 📑, 초안 없이 열린 틀(null)도 📑. 주소는 core SCREEN_GRAPHIC 한 곳 */
export const heroOf = (state: DraftState | null): string => (state === 'A' ? SCREEN_GRAPHIC.draft : state === 'B' ? SCREEN_GRAPHIC.ban : SCREEN_GRAPHIC.frame);

type FreeState = { draft: boolean; aiUse: string; opened: readonly string[]; slug: string; usedName?: string | null };

/** 무료를 쓴 대회 이름 — 저장된 값은 slug 목록뿐이라 공고 목록(pool)에서 찾는다. 이 대회에 쓴 것·안 쓴 것·못 찾은 것은 null(원래 줄) */
export const usedNameOf = (opened: readonly string[], slug: string, pool: readonly { slug: string; name: string }[]): string | null => {
  if (opened.length === 0 || opened.includes(slug)) return null;
  return pool.find((l) => l.slug === opened[0])?.name ?? null;
};
/** 맞는 대회 「다른 맞는 대회」 행 — 무료 1개를 쓴 대회의 보조 줄(웹 22회차 r1) */
export const FREE_OPENED_ROW_LINE = '무료로 열었어요';
/** AI 금지 배지 글자 — 상세와 같은 core AI_LABEL.FORBIDDEN, 문장(draftForbidden)은 배지 아래 보조 줄 */
export const AI_BAN_BADGE: string = AI_LABEL.FORBIDDEN;
/** 카드 하나의 주 버튼 — 초안이 없다고 확인된 대회(hasDraft===false)는 AI 금지 카드와 같은 「준비 시작하기」(눌렀는데 준비 틀이 열리는 길 0, 웹 19회차 r1). 아직 모르면(undefined) 기존 글자 */
export const ctaLabelForCard = (o: FreeState, hasDraft: boolean | undefined): string => ctaLabelFor(hasDraft === false ? { ...o, aiUse: 'FORBIDDEN' } : o);
/** 초안이 없는 대회는 무료 예고 줄도 없다(초안을 약속하지 않는다) */
export const freeNoticeForCard = (o: FreeState, hasDraft: boolean | undefined): string | null => (hasDraft === false ? null : freeNoticeFor(o));
/** 「초안이 있는 맞는 대회 보기」로 온 맞는 대회 제목 아래 보조 줄 — 무엇이 바뀌었는지(순서)를 말한다 */
export const draftPicksLine = (hit: number | null): string => (hit === null ? '맞는 대회 중에 아직 초안이 없어요' : '초안이 있는 대회부터 보여 드려요');

/** 무료 초안 1개를 다른 대회에 이미 썼다 — 이 대회는 앞부분만 열린다(이 대회를 쓴 것이면 그대로 열림) */
const usedElsewhere = (o: FreeState): boolean => o.opened.length > 0 && !o.opened.includes(o.slug);

/** 공고 하나의 주 버튼 글자 — core ctaFor(aiUse, 초안 켜짐, 무료를 다른 대회에 씀). 눌러야 잠긴 걸 아는 길 0 */
export const ctaLabelFor = (o: FreeState): string => ctaFor(o.aiUse, o.draft, usedElsewhere(o), o.opened.includes(o.slug));   // 4번째: 무료를 바로 이 대회에 썼다 → 「이 대회 초안 다시 보기」

/** 원고 블록 머리 라벨 — core DRAFT_COPY.draftBlockLabel(「예시 문장」), 화면에 직접 쓴 글자 0 */
export const DRAFT_BLOCK_LABEL: string = DRAFT_COPY.draftBlockLabel ?? '';

/** 잠긴 준비 화면 혜택 목록 머리말 — 구독 혜택인지 이 대회 내용인지 한 번에 읽히게(웹 14회차 r1, 화면 쪽 상수 — core 글자 후보) */
export const DRAFT_BENEFITS_HEADING = '구독하면 열려요';
/** 잠긴 A — 자물쇠 행 아래 혜택 3줄 머리(웹 21회차 r1: 「잠긴 항목」인지 「구독 혜택」인지 구분). 잠긴 이유 줄이 이미 「열려요」를 말해 머리는 짧게 */
export const LOCKED_BENEFITS_HEADING = '구독하면';
/** 준비 화면 「더 보기」 접힘 — 펼치면 무엇이 나오는지 말한다(웹 21회차 r1). 인용 펼침·찾기 목록 「더 보기」는 따로 */
export const MORE_OPEN_LABEL = '목차와 점검표 보기';
export const MORE_CLOSE_LABEL = '접기';
/** 준비 A 끝 다음 행동 — 복사한 뒤 막다른 느낌을 없앤다(웹 21회차 r1, 글자 뒤 › 는 화면이 붙인다) */
export const NEXT_PICKS_LABEL = '맞는 대회로 돌아가기';

/** 준비 A 항목 블록의 줄 — 「쓸 것·넣을 근거·예시 문장」 이름표는 첫 항목(seen.labeled가 아직 false)에만, 둘째부터는 이름표 없이 같은 순서 + 예시 문장은 인용 꼴(웹 21회차 r1, 미니앱 수리 23과 한 꼴) */
export function labelPlan(rows: readonly { label: string | null; text: string }[], seen: { labeled: boolean }): { label: string | null; text: string; quote: boolean }[] {
  const later = seen.labeled;
  const out = rows.map((r) => ({ label: later ? null : r.label, text: r.text, quote: later && r.label === DRAFT_BLOCK_LABEL }));
  if (!later && rows.some((r) => r.label)) seen.labeled = true;
  return out;
}

/** 주 버튼 아래 보조 글자 — 안 썼으면 예고(draftFreeNotice), 다른 대회에 썼으면 잠김 이유(draftLocked). 초안 꺼짐·AI 금지·이 대회에 쓴 것이면 null */
export const freeNoticeFor = (o: FreeState): string | null => {
  if (!o.draft || o.aiUse === 'FORBIDDEN') return null;
  if (o.opened.length === 0) return DRAFT_COPY.draftFreeNotice;
  return usedElsewhere(o) ? freeUsedLine(DRAFT_COPY.draftLocked.split(' · ')[0]!, o.usedName) : null;   // 16회차 r1: 앞 반쪽(버튼이 바뀐 사실)만 — 뒤 반쪽은 잠긴 준비 화면이 말한다(같은 글자 두 번 0)   // 10회차 r1: 버튼 글자가 「준비 시작하기」로 바뀐 이유를 버튼 바로 아래에서 말한다(준비 화면 안의 잠김 줄은 따로 한 곳)
};

/** 초안 없는 대회(C)를 무료가 남은 채 열었을 때 한 줄 — core draftFreeLeft. A·B·무료 소진이면 null (C 준비 틀은 무료를 쓰지 않는다) */
export const freeLeftLineFor = (state: DraftState, freeLeft: boolean): string | null => (state === 'C' && freeLeft ? DRAFT_COPY.draftFreeLeft ?? null : null);

/** C·B(초안 없는 길)에서 잠김 이유 — 초안을 약속하지 않고 준비 틀 말로(웹 10회차 r1 −2: 위 「초안이 없어」와 아래 「나머지 항목」이 어긋났다) */
export const DRAFT_LOCK_FRAME_LINE = '구독하면 나머지 준비 틀 항목이 열려요';

/** 잠긴 항목 위 이유 한 줄 — core DRAFT_COPY.draftLocked(세 문 글자 차이 0) */
export const DRAFT_LOCK_LINE = DRAFT_COPY.draftLocked;
/** 준비 화면 구독 주 버튼 위 한 줄 — A는 null(같은 문장 「무료 초안은 다른 대회에 썼어요…」를 맞는 대회·상세 주 버튼 아래가 이미 말했다, 한 곳만) · B는 준비 틀 말 · C는 core draftFailLocked */
export const prepLockLineFor = (state: DraftState, usedName?: string | null): string | null =>
  state === 'A' ? null : state === 'B' ? DRAFT_LOCK_FRAME_LINE : freeUsedLine(DRAFT_COPY.draftFailLocked ?? DRAFT_LOCK_FRAME_LINE, usedName);

/** 구독 화면 제목 — 초안이 켜지면 「나머지 초안」을 판다. 글자는 core buildScreenCopy 정본 */
export const subscribeTitle = (draft: boolean): string => buildScreenCopy(draft).subscribe.title;

/** 무료 1개를 쓰는 때 — 초안 전체가 실제로 보이는 A뿐(B 금지·C 준비 틀·맛보기는 0). 초안이 꺼져 있으면(null) 기존 꼴대로 소모 */
export const shouldConsumeFree = (v: DraftView | null): boolean => !v || (v.state === 'A' && v.sections.length > 0);

/** AI 점검 복사 버튼 — AI 금지 공고(B)에서는 없다(금지 공고에서 AI를 권하면 실격 위험) */
export const showAiCopy = (v: DraftView | null): boolean => !v || v.state !== 'B';

/** 초안 본문 → 「이름표 + 글」 줄 — core skeletonRows 한 곳(「- 쓸 것:」·「**」 원문 노출 0) */
/** 안내 칸(쓸 것·넣을 근거) 글자 끝 합니다체 → 해요체. 예시 문장 칸에는 쓰지 않는다 */
/** 준비 틀(B·C 열린 화면) 복사 바 옆 한 줄 — 틀엔 바꿔 쓸 예시 문장이 없어 「바꿔 써야」가 맞지 않는다(웹 16회차 r1, core 글자 후보) */
export const FRAME_BAR_NOTE = '이 틀을 보고 직접 써 주세요';

/** 잠긴 A 준비 화면 제목 아래 한 줄 — core 잠김 줄의 뒤 반쪽(앞 반쪽은 맞는 대회·상세 주 버튼 아래가 이미 말했다) */
export const aLockNoteOf = (lockLine: string): string => lockLine.split(' · ').slice(1).join(' · ') || lockLine;

/** 「초안이 있는 맞는 대회 보기」 — C 준비 틀 행(세 문 같은 글자, 미니앱 30f05bb) · 후보 카드마다 초안 유무를 순서대로 받아 첫 카드, 없으면 null */
export const DRAFT_HAS_LABEL = '초안이 있는 맞는 대회 보기';
export const draftPickIndex = (has: readonly boolean[]): number | null => { const i = has.indexOf(true); return i < 0 ? null : i; };
export const wantDraftFromSearch = (search: string): boolean => new URLSearchParams(search).get('draft') === '1';

export { toHaeyo };   // core 한 곳(6a24120) — 받침 따라 이에요/예요

export const draftRowsOf =(body: string): { label: string | null; text: string }[] => skeletonRows(body);

/** 「초안 복사하기」가 클립보드에 넣는 글 — 뼈대 예시 한 줄 + 항목별 제목·본문 */
export function draftCopyText(name: string, sections: readonly DraftSection[]): string {
  const note = buildScreenCopy(true).prep.draftNote ?? '';
  return [`${name}`, note, '', ...sections.flatMap((s) => [`## ${s.heading}`, s.body, ''])].join('\n').trimEnd();
}

/** B·C·잠김 화면의 「준비 틀 앞부분」 — 평가항목 앞 2개와 항목당 증거 앞 2개 */
export function frameFront(f: Pick<PrepFrame, 'criteria'>): { name: string; weight: number | null; evidence: string[] }[] {
  return f.criteria.slice(0, 2).map((c) => ({ name: c.name, weight: c.weight, evidence: c.evidence.slice(0, 2) }));
}

/** 잠긴 항목 제목 — 틀 앞 2개(보이는 것) 뒤 평가항목 이름들 */
export const lockedFrameHeadings = (f: Pick<PrepFrame, 'criteria'>): string[] => f.criteria.slice(2).map((c) => c.name);

/** 복사 바 옆 한 줄 — core prep.copyNote(켜짐이면 「본인 경험으로 바꿔 써야 제출할 수 있어요」) */
export const copyNote = (draft: boolean): string => buildScreenCopy(draft).prep.copyNote ?? '';

/** 잠긴 사람(무료 1개 사용)에게 보이는 틀 앞부분 — 열기 기록을 남기지 않고 core 틀 빌더로 만든다 */
export const lockedHeadingsOf = (l: Listing, today: string): string[] => lockedFrameHeadings(buildPrepFrame(l, today));

export const frameFrontOf =(l: Listing, today: string) => frameFront(buildPrepFrame(l, today));

/** 화면이 쓰는 켜짐 값 — 실서비스는 core DRAFT_READY 그대로 */
export const DRAFT_ON: boolean = draftOn(DRAFT_READY, (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.PUBLIC_DRAFT_FORCE);

/** 구독 결정의 앱 이어받기 링크 — 스위치 꺼짐이면 지금 쓰는 앱 링크(fallback) 그대로 */
export function continueHref(o: { slug: string; answers: unknown; freeUsed: string | null; fallback: string; on?: boolean }): string {
  if (!(o.on ?? CONTINUE_LINK_ON)) return o.fallback;
  const enc = encodeContinue({ to: 'prep', slug: o.slug, answers: parseAnswers(o.answers), freeUsed: o.freeUsed });
  return enc ? tossOpenLink(enc) : o.fallback;
}

/** 「 · 」 앞 공백을 줄바꿈 없는 공백으로 — 줄이 꺾여도 둘째 줄이 「· …」로 시작하지 않는다(미니앱·어플과 같은 처리, core 2d27a4d 알림) */
export const nbspDot = (s: string): string => s.replace(/ · /g, ' · ');

/** B 화면 근거 한 줄 — 「원문: “…”」. 금지 문장은 kit.aiBanQuote, 없으면 공고의 AI 조항 인용(aiUse). 길면 120자에서 자른다 */
export function banQuoteLine(q: string | null | undefined): string | null {
  const t = aiBanExcerpt(q);   // 17회차 r1: 휴대폰 2줄에 「AI」 대목이 보이게 core가 AI 대목 머리부터 자른다(원문 부분 문자열만)
  if (!t) return null;
  return `원문: “${t.length > 120 ? `${t.slice(0, 119).trimEnd()}…` : t}”`;
}
export const banQuoteOf = (l: { kit?: { aiBanQuote?: string | null } | null; clauses?: readonly { kind: string; quote: string }[] }): string | null =>
  banQuoteLine(l.kit?.aiBanQuote ?? l.clauses?.find((c) => c.kind === 'AI_USE')?.quote ?? null);
