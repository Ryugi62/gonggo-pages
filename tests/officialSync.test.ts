// 「공식」 판정은 한 곳 — 화면 틀(세 문이 쓰는 core buildPrepFrame + 웹이 받는 kit)과 서버 초안 입력(draft-input.json)이 공고마다 같아야 한다.
// 3회차 판정(2026-12-07): BearHacks는 화면 「분류 기본」·서버 「공식」으로 어긋났다 → 전수로 어긋남 0.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildPrepFrame } from '@gonggokok/core';
import { buildPool } from '../src/application/startFlow.ts';
import { attachKit, kitFor } from '../src/application/frameBoard.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { readLending } from '../src/adapters/lendingStore.ts';
import { LISTINGS_PATH, buildDay } from '../src/infrastructure/config.ts';

const today = buildDay();
const json = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const kit = json('data/kit.json') as Record<string, { criteriaVerified?: { agree: boolean; items: unknown[] } }>;
const input = json('deploy/api/data/draft-input.json') as Record<string, { source?: string; criteria: { name: string; weight: number | null; pos: number }[] }>;
const all = readListings(LISTINGS_PATH).listings;
const pool = buildPool(all, json('data/prep.json'), today, readLending(all));   // 화면과 같은 빌려 주는 공고 칸(12/26)
// 웹 화면은 빌드 때 kitFor로 줄여 공고별 상세 JSON(raw.kit)에 실은 인용을 받아 붙인다 — 그 길 그대로
const screenPool = attachKit(pool, kitFor(kit as never, pool.map((l) => l.slug)));
const screen = new Map(screenPool.map((l) => [l.slug, buildPrepFrame(l, today)]));

describe('화면 공식 여부 = 서버 공식 여부', () => {
  it('서버 입력에 있는 공고 전부 — 공식 여부와 평가항목 이름·배점·원문 순서가 화면 틀과 같다', () => {
    const diff: string[] = [];
    let checked = 0;
    for (const [slug, e] of Object.entries(input)) {
      if (!e.source) continue;   // 금지 공고(aiUse만) — 틀을 만들지 않는다
      const f = screen.get(slug);
      if (!f) continue;
      checked++;
      const a = [...f.criteria].sort((x, y) => (x.pos ?? 0) - (y.pos ?? 0)).map((c) => `${c.name}|${c.weight}`).join(',');
      const b = [...e.criteria].sort((x, y) => x.pos - y.pos).map((c) => `${c.name}|${c.weight}`).join(',');
      if (f.source !== e.source || a !== b) diff.push(`${slug}: 화면 ${f.source}[${a}] ≠ 서버 ${e.source}[${b}]`);
    }
    expect(checked).toBe(pool.filter((l) => input[l.slug]?.source).length);
    expect(checked).toBeGreaterThan(0);
    expect(diff).toEqual([]);
  });
  it('BearHacks 꼴(원문 재판독 58건) — 화면과 서버가 같은 공고마다 같은 목차', () => {
    const bear = [...screen.values()].find((f) => /bearhacks/i.test(f.title));
    if (!bear) return; // 2027/4/25 마감 뒤에는 추천 자료에서 빠진다 — 위 시험이 남은 공고를 전부 본다
    expect(input[bear!.slug].source).toBe(bear!.source);
  });
  it('「공식」인 틀은 전부 교차 확인(agree=true)을 거쳤다 — 확인 없이 규칙만으로 공식이 되는 길은 없다', () => {
    const unverified = [...screen.values()].filter((f) => f.source === '공식' && kit[f.slug]?.criteriaVerified?.agree !== true).map((f) => f.slug);
    expect(unverified).toEqual([]);
  });
});
