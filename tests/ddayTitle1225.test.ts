import { describe, it, expect } from 'vitest';
import { withoutDdayTag } from '../src/application/listClean.ts';
import { searchTitle } from '../src/domain/searchLanding.ts';
import file from '../data/listings.json';

// 12/25 팀장: 끝난 공고 d-1-11-c3f4bfcc의 브라우저·검색·공유 제목, 쪽 위치 줄에 [D-1]이 남음 — 이름 자체에서 한 번 뗀다(모든 제목이 같은 이름을 쓴다)
const DD = /[\[(（【<〈]\s*D\s*[-‐‑–—−]\s*(?:\d{1,3}|day)\s*[\])）】>〉]|^\s*D\s*[-‐‑–—−]\s*(?:\d{1,3}|day)(?![A-Za-z0-9])|(?<![A-Za-z0-9])D\s*[-‐‑–—−]\s*(?:\d{1,3}|day)\s*$/i;

describe('마감까지 남은 날 꼬리표', () => {
  it('공고 이름에서 뗀다 — 화면 위 모든 제목이 이 이름을 쓴다', () => {
    const all = (file as { listings: { name: string; slug: string }[] }).listings.map((l) => withoutDdayTag(l as never) as { name: string; slug: string });
    expect(all.filter((l) => DD.test(l.name)).map((l) => l.slug)).toEqual([]);
    const l = all.find((x) => x.slug === 'd-1-11-c3f4bfcc')!;
    expect(l.name).toBe('아직도 내 직무를 모르겠다면? 기획·마케팅·영업 11주 도전!');
  });
  it('검색 제목에도 없다', () => {
    const raw = (file as { listings: Record<string, unknown>[] }).listings.find((x) => x.slug === 'd-1-11-c3f4bfcc')!;
    expect(searchTitle(withoutDdayTag(raw as never))).not.toMatch(/D-1/);
  });
  it('꼬리표가 없는 이름은 같은 물건 그대로', () => {
    const l = { name: '[D3] 그래픽 아트 워크', slug: 'x' };
    expect(withoutDdayTag(l as never)).toBe(l);
  });
});
