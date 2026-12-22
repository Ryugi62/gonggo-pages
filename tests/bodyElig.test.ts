// SPEC §66 AC-66-19 — 분류칸 「제한 없음」보다 원문 자격(12/23 직접 눌러 보다 발견: 1919 오디션 「누구나」 ↔ 「남성 20대~40대」)
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { eligFromBody } from '../src/domain/bodyElig.ts';
import { readBodies } from '../src/adapters/bodyStore.ts';

const run = (lines: string[], head = '지원자격', tags = ['대학생', '누구나']) => eligFromBody({ name: '공모', tags }, ['## 주제', '자유', `## ${head}`, ...lines, '## 시상', '100만원']);

describe('원문 자격이 분류보다 먼저', () => {
  it.each([
    ['남성 20대~40대/여성 20대~30대 초반'], ['중·고등학교 미술 선생님'], ['제주도민 누구나'], ['만 19~29세 서울/경기 청년 누구나'],
    ['전국 대학교 재학생 및 휴학생 전공 및 학년 제한 없음'], ['20대 (직장인 / 대학생 무관), 수도권 거주'],
  ])('「%s」는 누구나가 아니다', (x) => { const e = run([x])!; expect(e.tags).not.toContain('누구나'); expect(e.eligibilityQuote).toBe(x); expect(e.constraints.open).toBe(false); });
  it.each([
    ['누구나'], ['만 14세 이상 개인 또는 팀'], ['국적, 성별, 학력, 나이 제한 없음'], ['대한민국 국내 거주 누구나'], ['유치부, 초등부, 중.고등부, 일반'],
    ['국내 거주자 누구나 참여 가능, 만 14세 미만은 법정대리인 동의 후 참여'],
  ])('「%s」는 그대로 둔다', (x) => expect(run([x])).toBeNull());
  it('나이만 판정에 쓴다', () => expect(run(['만 19세 이상 34세 이하의 청년'])).toMatchObject({ tags: ['청년'], constraints: { minAge: 19, maxAge: 34, studentOnly: false, business: null } }));
  it('「대학생은 응모할 수 없음」을 대학생 공고라 하지 않는다', () => expect(run(['전국 초, 중, 고등학생. (대학생은 응모할 수 없음)'])!.tags).toEqual([]));
  it('성인이 드는 청소년 나이는 인용을 비우고 나이로 판정한다', () => expect(run(['9세 ~ 24세 이하 청소년'])).toMatchObject({ eligibilityQuote: null, constraints: { minAge: 9, maxAge: 24 } }));
  it('시상·유의 묶음은 자격이 아니다', () => expect(run(['청년 1명'], '수상 대상')).toBeNull());
  it('이미 다른 분류인 공고는 건드리지 않는다', () => expect(run(['전국 대학생'], '지원자격', ['대학생', '창업자'])).toBeNull());
  it('「대학생(휴학생 제외)」는 대학생 공고다', () => expect(run(['참여 대학생(휴학생 제외) 4인 이내'])!.tags).toEqual(['대학생']));
});

it('실린 자료 전수: 원문 자격과 어긋나는 「누구나」 0', () => {
  const b = readBodies();
  const bad = JSON.parse(readFileSync('data/listings.json', 'utf8')).listings.filter((l: { url: string; name: string; tags: string[]; eligibilityQuote: string | null }) => l.tags.includes('누구나') && eligFromBody(l, b.get(l.url)?.lines ?? []));
  expect(bad.map((l: { slug: string }) => l.slug)).toEqual([]);
});
