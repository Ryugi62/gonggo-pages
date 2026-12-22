// 잘린 평가 인용(kit.criteriaQuote가 …로 끝) → 이미 가진 원문(.cache/orig, 저장소 밖 수집물)에서 같은 절을 길게 다시 읽는다.
// 런타임·새 수집 없음 — 원문 파일이 없으면 그대로 둔다. measure-criteria·export-draft-input이 같은 함수를 쓴다(한 입구).
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { extendCriteriaQuote } from '@gonggokok/core';
import { pageText } from './export-kit-lib.ts';
import { sanitizeQuote } from '../src/domain/extract.ts';
import { findForbidden } from '../src/domain/privacy.ts';

type WithKit = { url: string; kit?: { criteriaQuote: string | null } | null };

/** url → 원문 파일 글자(없으면 null) */
export function readOriginal(url: string, dir = '.cache/orig'): string | null {
  const f = join(dir, `${createHash('sha1').update(url).digest('hex')}.html`);
  return existsSync(f) ? readFileSync(f, 'utf8') : null;
}

export function extendKitFromOriginals<T extends WithKit>(listings: T[], read: (url: string) => string | null = readOriginal): { listings: T[]; count: number; slugs: string[] } {
  let count = 0;
  const slugs: string[] = [];
  const out = listings.map((l) => {
    const q = l.kit?.criteriaQuote;
    if (!q || !/…\s*$/.test(q)) return l;
    const raw = read(l.url);
    if (!raw) return l;
    const longer = extendCriteriaQuote(pageText(raw), q);
    // sanitizeQuote는 300자로 자르므로 「쓸 수 있는 글인가」 검사에만 쓰고, 값은 전문 그대로(서버 입력 전용 — kit.json은 건드리지 않는다)
    const clean = longer && sanitizeQuote(longer) && !findForbidden(longer).length ? longer : null;
    if (!clean) return l;
    count++;
    slugs.push((l as { slug?: string }).slug ?? l.url);
    return { ...l, kit: { ...l.kit!, criteriaQuote: clean } };
  });
  return { listings: out, count, slugs };
}

/** 원문 파일이 없는 곳(매일 회차)에서도 전에 길게 읽어 둔 평가 인용을 쓴다 — 잘린 앞부분이 그대로 이어질 때만(§66) */
export function keepLongerQuotes<T extends WithKit & { slug?: string }>(listings: T[], prev: Record<string, string | null | undefined>): T[] {
  return listings.map((l) => {
    const q = l.kit?.criteriaQuote, old = prev[l.slug ?? ''];
    if (!q || !old || !/…\s*$/.test(q) || !old.startsWith(q.replace(/…\s*$/, '').trimEnd())) return l;
    return { ...l, kit: { ...l.kit!, criteriaQuote: old } };
  });
}
