import { supplyFloor } from './_supplyFloor.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { findForbidden } from '../src/domain/privacy.ts';
import { OPTIONAL_KEYS, PUBLIC_KEYS } from '../src/application/exportPublicListings.ts';

// AC-9: 저장소에 커밋되는 실제 공개 내보내기 파일 검사
const path = 'data/listings.json';
describe.runIf(existsSync(path))('AC-9 실제 내보내기 파일', () => {
  const raw = () => readFileSync(path, 'utf8');
  const data = () => JSON.parse(raw());
  it('금지 토큰 0', () => {
    expect(findForbidden(raw())).toEqual([]);
  }, 120_000); // 병합 뒤 3,000건+ — 금지 토큰 검사 13초
  it('허용 키만, 400건 이상', () => {
    expect(data().listings.length).toBeGreaterThanOrEqual(400);
    for (const l of data().listings) expect(Object.keys(l).filter((k) => !(OPTIONAL_KEYS as readonly string[]).includes(k)).sort()).toEqual([...PUBLIC_KEYS].sort());
    expect(Object.keys(data()).sort()).toEqual(['generatedAt', 'listings']);
  });
  it('Pro §2-1·2 공개 ≥1,500건, 조항 또는 자격 인용 1칸 이상 ≥50% (§60: 매일 수집 행은 목록 표만 담아 얇다 — 60%에서 낮춤)', () => {
    const ls = data().listings;
    expect(ls.length).toBeGreaterThanOrEqual(1500); // 쪽은 지워지지 않아 줄지 않는 수
    const filled = ls.filter((l: any) => l.clauses.length > 0 || l.eligibilityQuote).length;
    supplyFloor('조항 또는 자격 인용이 있는 공고 비율', filled / ls.length, 0.5);
  });
  it('원문 URL은 http(s)만', () => {
    for (const l of data().listings) expect(l.url).toMatch(/^https?:\/\//);
  });
});
