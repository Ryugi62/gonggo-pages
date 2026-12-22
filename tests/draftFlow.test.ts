// U4(SPEC-AI초안맛보기 §2·화면명세 §4·§5) — 웹 초안 맛보기 3상태 + 구독 결정. 순수 판정(draftFlow)과 화면 소스 규칙.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildScreenCopy, NO_GHOSTWRITING, parseAnswers, decodeContinue, TAPS_TO_PREP } from '@gonggokok/core';
import {
  loadDraft, draftView, draftOn, canOpenFreeFor, continueHref, CONTINUE_LINK_ON, DRAFT_TIMEOUT_MS, DRAFT_API, draftCopyText, frameFront,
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

describe('draftView — 같은 자리 세 상태, 주 버튼 1개', () => {
  const copy = buildScreenCopy(true).prep;
  const ok = { kind: 'ok' as const, preview: { heading: '지원 동기', text: '앞부분…', truncated: true }, headings: ['지원 동기', '문제 정의', '실행 계획'], sections: undefined };
  const base = { ready: true, name: '해커톤 A', allowed: true, free: false };

  it('DRAFT_READY 꺼짐이면 null — 지금 준비 틀 꼴 그대로', () => {
    expect(draftView({ ...base, ready: false, result: ok })).toBeNull();
    expect(draftOn(false)).toBe(false);
    expect(draftOn(false, '1')).toBe(true);
    expect(draftOn(true)).toBe(true);
  });
  it('A 초안 있음(무료 다 씀) — draftTitle·draftNote·앞부분·잠김 줄(남은 제목들)·주 버튼 webCta(구독 결정으로)', () => {
    const v = draftView({ ...base, result: ok })!;
    expect(v.state).toBe('A');
    expect(v.title).toBe('해커톤 A 초안이에요');   // U9 2차: 잠금 A도 core draftTitle 그대로
    expect(v.note).toBe(copy.draftNote);
    expect(v.body).toBe('앞부분…');
    expect(v.lockedHeadings).toEqual(['문제 정의', '실행 계획']);
    expect(v.cta).toEqual({ kind: 'subscribe', label: copy.webCta });   // 웹 잠김 주 버튼 = prep.webCta(SPEC 정본, 8회차 r1 — 9회차의 prep.cta 경유는 되돌림)
    expect(v.showFrame).toBe(false);
    expect(v.forbiddenLine).toBeNull();
  });
  it('A 전체(무료 1개 안) — 전체 sections·잠김 줄 없음·주 버튼 「초안 복사하기」', () => {
    const full = { ...ok, sections: [{ heading: '지원 동기', body: 'x' }, { heading: '문제 정의', body: 'y' }] };
    const v = draftView({ ...base, free: true, result: full })!;
    expect(v.state).toBe('A');
    expect(v.sections).toHaveLength(2);
    expect(v.lockedHeadings).toEqual([]);
    expect(v.cta).toEqual({ kind: 'copy', label: copy.copyCta });
    expect(copy.copyCta).toBe('초안 복사하기');
  });
  it('무료 안인데 서버가 sections를 안 주면 앞부분으로 보이고 주 버튼은 잠긴 쪽(거짓 복사 약속 없음)', () => {
    const v = draftView({ ...base, free: true, result: ok })!;
    expect(v.cta.kind).toBe('subscribe');
  });
  it('B AI 금지 — 서버 호출 없이 틀 앞부분 + draftForbidden 한 줄, 주 버튼 1개', () => {
    const v = draftView({ ...base, allowed: false, result: null })!;
    expect(v.state).toBe('B');
    expect(v.title).toBe(buildScreenCopy(true).prep.title!.replace('{name}', '해커톤 A'));
    expect(v.forbiddenLine).toBe(copy.draftForbidden);
    expect(v.showFrame).toBe(true);
    expect(v.cta).toEqual({ kind: 'subscribe', label: copy.webCta });   // 웹 잠김 주 버튼 = prep.webCta(SPEC 정본, 8회차 r1 — 9회차의 prep.cta 경유는 되돌림)
    expect(draftView({ ...base, allowed: false, free: true, result: null })!.cta.kind).toBe('frame');
  });
  it('C 실패·시한 초과 — draftFailTitle·틀 앞부분·주 버튼(오류 공통 꼴 아님)', () => {
    const v = draftView({ ...base, result: { kind: 'fallback', reason: 'timeout' } })!;
    expect(v.state).toBe('C');
    expect(v.title).toBe(copy.draftFailTitle!.replace('{name}', '해커톤 A'));
    expect(v.showFrame).toBe(true);
    expect(v.forbiddenLine).toBeNull();
    expect(v.cta).toEqual({ kind: 'subscribe', label: copy.webCta });   // 웹 잠김 주 버튼 = prep.webCta(SPEC 정본, 8회차 r1 — 9회차의 prep.cta 경유는 되돌림)
    expect(draftView({ ...base, free: true, result: { kind: 'fallback', reason: 'x' } })!.cta.kind).toBe('frame');
  });
  it('대필 고지: core 상수는 그대로, 초안 화면 하단 바는 기존 짧은 문장(준비 틀 화면 시험 v5가 긴 문장을 막는다)', () => {
    expect(NO_GHOSTWRITING).toBe('준비 목차·증거 목록·점검표를 제공합니다. 제출용 완성 원고를 대신 쓰거나 제출하지 않습니다.');
    expect(readFileSync('src/components/StartFrame.astro', 'utf8')).toContain('<p class="nogw" id="draft-nogw">{copyNote(DRAFT_ON)}</p>\n  <div class="bar-acts one">');   // 웹 검수3 r1: 복사 바 옆 한 줄 = core prep.copyNote
  });
});

describe('무료 1개 — canOpenFree', () => {
  const u = (opened: string[]) => ({ month: '2026-12', framesOpened: opened, paidMonthFrames: [] });
  it('아직 안 열었으면 열림, 이미 연 것은 다시 열림, 다른 공고는 닫힘', () => {
    expect(canOpenFreeFor(u([]), 'a')).toBe(true);
    expect(canOpenFreeFor(u(['a']), 'a')).toBe(true);
    expect(canOpenFreeFor(u(['a']), 'b')).toBe(false);
  });
});

describe('구독 결정 — 이어받기 링크', () => {
  const answers = { situation: 'student', interest: 'it', goal: 'prize' };
  it('스위치는 켜짐(앱 -25 12/08 18:23 출시) — 스위치 인자 없이도 이어받기 링크(continue v=2)를 싣는다', () => {
    expect(CONTINUE_LINK_ON).toBe(true);
    const h = continueHref({ slug: 'a-1', answers, freeUsed: 'a-1', fallback: 'https://app.example/now' });
    expect(h).not.toBe('https://app.example/now');
    expect(decodeURIComponent(h)).toContain('continue?v=2');
  });
  it('끄면(on:false) 지금 쓰는 앱 링크 그대로', () => {
    expect(continueHref({ slug: 'a-1', answers, freeUsed: 'a-1', fallback: 'https://app.example/now', on: false })).toBe('https://app.example/now');
  });
  it('표본 10개(서로 다른 공고·답) — decodeContinue로 되돌리면 같은 공고·같은 화면(prep) 10/10', () => {
    const sit = ['student', 'jobseeker', 'worker', 'student', 'student'];
    const int = ['it', 'design', 'startup', 'it', 'media'];
    const goal = ['prize', 'portfolio', 'prize', 'portfolio', 'prize'];
    let ok = 0;
    for (let i = 0; i < 10; i++) {
      const a = { situation: sit[i % 5], interest: int[i % 5], goal: goal[i % 5] };
      const slug = `2027-sample-${i}`;
      const h = continueHref({ slug, answers: a, freeUsed: i % 2 ? slug : null, fallback: 'F' });
      const back = decodeContinue(new URL(h).searchParams.get('deep_link_value'));
      if (back && back.to === 'prep' && back.slug === slug) ok++;
    }
    expect(ok).toBe(10);
  });
  it('켜면 encodeContinue(prep·slug·답·쓴 무료)를 토스 링크로 감싼다', () => {
    const h = continueHref({ slug: 'a-1', answers, freeUsed: 'a-1', fallback: 'https://app.example/now', on: true });
    expect(h).not.toBe('https://app.example/now');
    const back = decodeContinue(new URL(h).searchParams.get('deep_link_value'));
    expect(back).toMatchObject({ to: 'prep', slug: 'a-1', freeUsed: 'a-1', answers: parseAnswers(answers) });
  });
  it('slug가 위험하면 켜져도 fallback', () => {
    expect(continueHref({ slug: 'a b', answers, freeUsed: null, fallback: 'F', on: true })).toBe('F');
  });
});

describe('복사 글·틀 앞부분', () => {
  it('draftCopyText — 제목·본문을 순서대로, 뼈대 예시 줄 한 줄 머리', () => {
    const t = draftCopyText('해커톤 A', [{ heading: '지원 동기', body: '가' }, { heading: '문제', body: '나' }]);
    expect(t.indexOf('지원 동기')).toBeLessThan(t.indexOf('문제'));
    expect(t).toContain(buildScreenCopy(true).prep.draftNote!);
  });
  it('frameFront — 평가항목 앞 2개와 항목당 증거 앞 2개', () => {
    const f = { criteria: [1, 2, 3].map((n) => ({ name: `항목${n}`, weight: 10 * n, evidence: ['e1', 'e2', 'e3'] })) } as never;
    const r = frameFront(f);
    expect(r).toHaveLength(2);
    expect(r[0]!.evidence).toEqual(['e1', 'e2']);
  });
});

describe('화면 소스 — 글자는 core, 가격 숫자 0, 주 버튼 하나', () => {
  const frame = readFileSync('src/components/StartFrame.astro', 'utf8');
  const sub = readFileSync('src/components/StartSubscribeDecision.astro', 'utf8');
  const flow = readFileSync('src/application/draftFlow.ts', 'utf8');
  it('초안 화면 글자를 문 코드에 쓰지 않고 core buildScreenCopy에서 받는다', () => {
    expect(flow).toContain('buildScreenCopy(');
    expect(flow).toContain('DRAFT_READY');
    for (const t of ['초안이에요', '초안 대신', '뼈대 예시예요', 'AI 사용이 금지돼', '초안 복사하기']) { expect(frame).not.toContain(t); expect(sub).not.toContain(t); }
  });
  it('구독 결정에 가격 숫자(숫자+원)가 없다', () => {
    for (const s of [sub, flow]) expect(s).not.toMatch(/\d[\d,]*\s*원/);
  });
  it('구독 결정 글자는 core subscribe 키에서(제목·webNote·webQr·link)', () => {
    expect(sub).toMatch(/\.subscribe\b|subscribe\b/);
    for (const k of ['webNote', 'webQr', 'link', 'title']) expect(sub).toContain(k);
    expect(sub).toContain('u1F3AB');   // 3D 🎫 하나
    expect(sub).not.toContain('btn primary');
  });
  it('프레임은 초안 상태 자리 하나(#draft)와 주 버튼 하나(#draft-cta)', () => {
    expect(frame).toContain('id="draft"');
    expect((frame.match(/id="draft-cta"/g) ?? []).length).toBe(1);
  });
  it('첫 화면→초안 누름은 core 상수 ≤6', () => expect(TAPS_TO_PREP).toBeLessThanOrEqual(6));
});

it('반복된 초안의 남은 대기시간만 전달하고 잘못된 시한을 제한한다', async () => {
  const request = (retryAfterMs: unknown) => loadDraft('a-1', true, fakeFetch({ fallback:'frame', reason:'repeated_sections', retryAfterMs }));
  expect(await request(11000)).toEqual({kind:'fallback',reason:'repeated_sections',retryAfterMs:11000});
  expect(await request(900000)).toMatchObject({retryAfterMs:60000});
  expect(await request('0')).not.toHaveProperty('retryAfterMs');
});
