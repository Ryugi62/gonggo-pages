// 웹 AI 초안(12/23 전부 무료) — 열면 저장된 것만 읽고, 사람이 누를 때만 만든다. 네 상태(A·M·B·C) 판정과 화면 소스 규칙.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildScreenCopy, NO_GHOSTWRITING, TAPS_TO_PREP, DRAFT_MAKE, DRAFT_PER_DAY, draftStopLine } from '@gonggokok/core';
import {
  loadDraft, makeDraft, makeIdeaDraft, deviceId, markPressed, takePressed, draftView, draftOn, canDraft, ctaLabelFor, DRAFT_TIMEOUT_MS, DRAFT_API, draftCopyText,
  type DraftFetch,
} from '../src/application/draftFlow.ts';

const okBody = (full = false) => ({
  ok: true, slug: 'a-1',
  preview: { heading: '지원 동기', text: '이 공모전은 ○○를 풀어요…', truncated: true },
  headings: ['지원 동기', '문제 정의', '실행 계획'],
  ...(full ? { sections: [{ heading: '지원 동기', body: '본문 하나 [내 경험]' }, { heading: '문제 정의', body: '본문 둘' }] } : {}),
});
const res = (body: unknown, status = 200) => ({ ok: status >= 200 && status < 300, status, json: async () => body });
const calls: string[] = [];
const fakeFetch = (body: unknown, status = 200, delayMs = 0): DraftFetch => async (url) => {
  calls.push(url);
  if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
  return res(body, status);
};

describe('loadDraft — 서버 경로 한 번, 5초 시한', () => {
  it('시한 상수는 5초, 경로는 같은 출처 /api/team/draft', () => {
    expect(DRAFT_TIMEOUT_MS).toBe(5000);
    expect(DRAFT_API).toBe('/api/team/draft');
  });
  it('ok 응답 → 앞부분과 제목 목록, full이면 sections까지, 주소에 s·full 인코딩', async () => {
    calls.length = 0;
    const r = await loadDraft('a-1', true, fakeFetch(okBody(true)));
    expect(r).toMatchObject({ kind: 'ok', preview: { heading: '지원 동기' }, headings: ['지원 동기', '문제 정의', '실행 계획'] });
    expect(r.kind === 'ok' && r.sections?.length).toBe(2);
    expect(calls[0]).toBe('/api/team/draft?s=a-1&full=1');
    const p = await loadDraft('a-1', false, fakeFetch(okBody()));
    expect(p.kind === 'ok' && p.sections).toBeUndefined();
    expect(calls[1]).toBe('/api/team/draft?s=a-1');
  });
  it('fallback·404·429·모양 어긋남·네트워크 오류 → fallback(C)', async () => {
    expect(await loadDraft('a', false, fakeFetch({ fallback: 'frame', reason: 'ai_forbidden' }))).toEqual({ kind: 'fallback', reason: 'ai_forbidden' });
    expect(await loadDraft('a', false, fakeFetch({ fallback: 'frame', reason: 'unknown_slug' }, 404))).toMatchObject({ kind: 'fallback' });
    expect(await loadDraft('a', false, fakeFetch({ fallback: 'frame', reason: 'rate' }, 429))).toMatchObject({ kind: 'fallback' });
    expect(await loadDraft('a', false, fakeFetch({ ok: true, preview: {} }))).toMatchObject({ kind: 'fallback' });
    const boom: DraftFetch = async () => { throw new Error('network'); };
    expect(await loadDraft('a', false, boom)).toMatchObject({ kind: 'fallback', reason: 'network' });
  });
  it('시한을 넘기면 기다리지 않고 fallback(C) — 지연 6초 대역을 줄인 시계로', async () => {
    const t0 = Date.now();
    const r = await loadDraft('a', false, fakeFetch(okBody(), 200, 300), 40);
    expect(r).toEqual({ kind: 'fallback', reason: 'timeout' });
    expect(Date.now() - t0).toBeLessThan(250);
  });
  it('위험한 slug는 서버를 부르지 않는다', async () => {
    calls.length = 0;
    expect(await loadDraft('a b/../c', false, fakeFetch(okBody()))).toMatchObject({ kind: 'fallback', reason: 'bad_slug' });
    expect(calls.length).toBe(0);
  });
});

describe('makeDraft — 누를 때만 POST make', () => {
  it('POST로 slug·make·기기 번호를 보내고, 만드는 중이면 저장된 것을 다시 묻는다', async () => {
    const seen: { url: string; method?: string; body?: string }[] = [];
    const replies = [{ fallback: 'frame', reason: 'warming' }, { fallback: 'frame', reason: 'warming' }, okBody(true)];
    const f: DraftFetch = async (url, init) => { seen.push({ url, method: init.method, body: init.body }); return res(replies[seen.length - 1]); };
    const r = await makeDraft('a-1', 'w-1', f, async () => {});
    expect(r.kind === 'ok' && r.sections?.length).toBe(2);
    expect(seen[0]).toMatchObject({ url: DRAFT_API, method: 'POST' });
    expect(JSON.parse(seen[0].body!)).toEqual({ slug: 'a-1', full: true, make: true, who: 'w-1' });
    expect(seen.slice(1).map((x) => [x.url, x.method])).toEqual([[`${DRAFT_API}?s=a-1&full=1`, undefined], [`${DRAFT_API}?s=a-1&full=1`, undefined]]);
  });
  it('하루 횟수를 다 쓰면 다시 묻지 않고 바로 끝난다 · 끝없이 묻지 않는다', async () => {
    let n = 0;
    const cap: DraftFetch = async () => { n++; return res({ fallback: 'frame', reason: 'person_cap' }); };
    expect(await makeDraft('a-1', 'w', cap, async () => {})).toEqual({ kind: 'fallback', reason: 'person_cap' });
    expect(n).toBe(1);
    n = 0;
    const slow: DraftFetch = async () => { n++; return res({ fallback: 'frame', reason: 'warming' }); };
    expect((await makeDraft('a-1', 'w', slow, async () => {})).kind).toBe('fallback');
    expect(n).toBe(16);
  });
  it('편집 화면: 아이디어 초안이 오래 걸리면 다 될 때까지 묻는다. 새로 만들기는 처음 한 번, 물음 하나가 끊겨도 이어 묻는다', async () => {
    const seen: { make: boolean; idea: string }[] = [];
    const replies = [{ reason: 'warming' }, null, { reason: 'warming' }, { ok: true }];
    const r = await makeIdeaDraft('a-1', '감귤 지도', 'w', async (b) => { seen.push(b); const j = replies[seen.length - 1]; if (!j) throw new Error('끊김'); return { status: 200, json: j }; }, async () => {});
    expect(r.json).toEqual({ ok: true });
    expect(seen.map((b) => [b.make, b.idea])).toEqual([[true, '감귤 지도'], [false, '감귤 지도'], [false, '감귤 지도'], [false, '감귤 지도']]);
    let n = 0;
    await makeIdeaDraft('a-1', '감귤 지도', 'w', async () => { n++; return { status: 200, json: { reason: 'warming' } }; }, async () => {});
    expect(n).toBe(16);
  });
  it('여는 길(loadDraft)은 만들기를 싣지 않는다', async () => {
    let init: unknown;
    await loadDraft('a-1', true, async (_u, i) => { init = i; return res(okBody(true)); });
    expect(init).not.toHaveProperty('method'); expect(init).not.toHaveProperty('body');
  });
});

describe('기기 번호·누름 표시', () => {
  const box = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }; };
  it('같은 기기는 같은 번호, 저장이 막히면 빈 값', () => {
    const b = box(); const id = deviceId(b);
    expect(id).toMatch(/^[0-9a-f-]{36}$/); expect(deviceId(b)).toBe(id);
    expect(deviceId({ getItem() { throw new Error('막힘'); }, setItem() {} })).toBe('');
  });
  it('누름 표시는 그 공고에 한 번만 쓰인다', () => {
    const b = box(); markPressed(b, 'a-1');
    expect(takePressed(b, 'a-1')).toBe(true); expect(takePressed(b, 'a-1')).toBe(false);
    markPressed(b, 'a-1'); expect(takePressed(b, 'b-2')).toBe(false); expect(takePressed(b, 'a-1')).toBe(false);
  });
});

describe('draftView — 네 상태, 잠김 없음', () => {
  const copy = buildScreenCopy(true).prep;
  const sections = [{ heading: '지원 동기', body: 'x' }, { heading: '문제 정의', body: 'y' }];
  const ok = { kind: 'ok' as const, preview: { heading: '지원 동기', text: '앞부분…', truncated: true }, headings: ['지원 동기', '문제 정의'], sections };
  const base = { ready: true, name: '해커톤 A', allowed: true };
  it('DRAFT_READY 꺼짐이면 null — 준비 틀만', () => {
    expect(draftView({ ...base, ready: false, result: ok })).toBeNull();
    expect([draftOn(false), draftOn(false, '1'), draftOn(true)]).toEqual([false, true, true]);
  });
  it('A 초안 있음 — 누구에게나 전체', () => {
    const v = draftView({ ...base, result: ok })!;
    expect(v).toMatchObject({ state: 'A', title: '해커톤 A 초안이에요', sections, forbiddenLine: null });
  });
  it('M 아직 없음·실패·횟수 끝 — 만들기 버튼이 있는 상태', () => {
    for (const reason of ['not_made', 'timeout', 'network', 'person_cap']) expect(draftView({ ...base, result: { kind: 'fallback', reason } }), reason).toMatchObject({ state: 'M', note: null, sections: [] });
    expect(draftView({ ...base, result: null })!.state).toBe('M');
  });
  it('B AI 금지 — 서버 답과 상관없이 금지 한 줄', () => {
    expect(draftView({ ...base, allowed: false, result: ok })).toMatchObject({ state: 'B', forbiddenLine: copy.draftForbidden, sections: [] });
  });
  it('C 초안을 쓸 수 없는 공고 — 만들기를 권하지 않는다', () => {
    for (const reason of ['no_criteria', 'not_writing', 'unknown_slug']) {
      const r = { kind: 'fallback' as const, reason };
      expect(draftView({ ...base, result: r })!.state, reason).toBe('C');
      expect(canDraft('UNKNOWN', r), reason).toBe(false);
      expect(ctaLabelFor('UNKNOWN', r, '공모전')).toBe('이 대회로 준비 시작하기');
    }
  });
  it('하루 횟수는 문안과 서버가 같다', () => {
    expect(DRAFT_PER_DAY).toBe(3);
    expect(DRAFT_MAKE.note).toContain(`${DRAFT_PER_DAY}번`);
    expect(readFileSync('deploy/api/src/draft.mjs', 'utf8')).toContain(`PERSON_CAP = ${DRAFT_PER_DAY};`);
    expect(draftStopLine('person_cap')).toBeTruthy();
  });
  it('대필 고지: core 상수는 그대로', () => {
    expect(NO_GHOSTWRITING).toBe('준비 목차·증거 목록·점검표를 제공합니다. 제출용 완성 원고를 대신 쓰거나 제출하지 않습니다.');
  });
});

describe('복사 글', () => {
  it('draftCopyText — 제목·본문을 순서대로, 뼈대 예시 줄 한 줄 머리', () => {
    const t = draftCopyText('해커톤 A', [{ heading: '지원 동기', body: '가' }, { heading: '문제', body: '나' }]);
    expect(t.indexOf('지원 동기')).toBeLessThan(t.indexOf('문제'));
    expect(t).toContain(buildScreenCopy(true).prep.draftNote!);
  });
});

describe('화면 소스 — 글자는 core, 잠김·구독 0', () => {
  const frame = readFileSync('src/components/StartFrame.astro', 'utf8').split('\n---\n').pop()!;   // 머리 설명글 뺌
  const flow = readFileSync('src/application/draftFlow.ts', 'utf8');
  it('초안 화면 글자를 문 코드에 쓰지 않는다', () => {
    expect(flow).toContain('buildScreenCopy(');
    for (const t of ['초안이에요', '초안 대신', '뼈대 예시예요', 'AI 사용이 금지돼', '초안 복사하기', 'AI 초안 만들기']) expect(frame, t).not.toContain(t);
  });
  it('만들기 버튼 하나·초안 자리 하나, 구독·잠김 0', () => {
    expect((frame.match(/id="draft-make"/g) ?? []).length).toBe(1);
    expect((frame.match(/id="draft"/g) ?? []).length).toBe(1);
    for (const s of [frame, flow]) expect(s).not.toMatch(/subscribe|lockedCta|lock-name|\d[\d,]*\s*원/);
  });
  it('첫 화면→초안 누름은 core 상수 ≤6', () => expect(TAPS_TO_PREP).toBeLessThanOrEqual(6));
});

it('반복된 초안의 남은 대기시간만 전달하고 잘못된 시한을 제한한다', async () => {
  const request = (retryAfterMs: unknown) => loadDraft('a-1', true, fakeFetch({ fallback:'frame', reason:'repeated_sections', retryAfterMs }));
  expect(await request(11000)).toEqual({kind:'fallback',reason:'repeated_sections',retryAfterMs:11000});
  expect(await request(900000)).toMatchObject({retryAfterMs:60000});
  expect(await request('0')).not.toHaveProperty('retryAfterMs');
});
