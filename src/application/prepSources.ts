// SPEC v1.0(볼트 SPEC-v1.0-실서비스) — 준비 틀 재료: 원천 행 brief의 공식 평가 문장·제출물 문장만 공개 공고 slug에 붙인다.
// 허용 목록 두 칸(judging·deliverable)만, 금지 토큰·내부 판단 표지가 섞인 칸은 통째로 버린다.
import type { PublicListing, SourceRow } from '../domain/listing.ts';
import { findForbidden, findInternalJudgement } from '../domain/privacy.ts';

export interface PrepSource {
  judging: string | null;
  deliverable: string | null;
}

const EMPTY_RE = /^(?:언급\s*없|없음|미기재|미열람|확인\s*불가|공고문\s*미|못\s*읽|-)/;
const INTERNAL_RE = /projects\/|raw\/|curl|Jarvis|사용자|opp-\d|\bGO\b|\bGU\b|\bASK\b|tier|note|판독|못\s*읽|로그인\s*벽|미열람|첨부\s*미확인|추정|기존|실측/i;
const NOTE_PAREN_RE = /\s*[(（][^)）]*(?:판독|note|ASK|못\s*읽|실측|확인함|curl|추정)[^)）]*[)）]/gi;

function cleanCell(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const s = v.replace(NOTE_PAREN_RE, '').replace(/\s+/g, ' ').trim();
  if (!s || EMPTY_RE.test(s) || INTERNAL_RE.test(s)) return null;
  if (findForbidden(s).length || findInternalJudgement(s).length) return null;
  return s.length > max ? `${s.slice(0, max)}…` : s;
}

export function buildPrepSources(rows: SourceRow[], listings: PublicListing[]): Record<string, PrepSource> {
  const byUrl = new Map<string, Record<string, unknown>>();
  for (const r of rows) {
    const b = r.brief;
    if (b && typeof b === 'object' && typeof r.url === 'string') byUrl.set(r.url, b as Record<string, unknown>);
  }
  const out: Record<string, PrepSource> = {};
  for (const l of listings) {
    const b = byUrl.get(l.url);
    if (!b) continue;
    const judging = cleanCell(b.judging, 240);
    const deliverable = cleanCell(b.deliverable, 260);
    if (judging || deliverable) out[l.slug] = { judging, deliverable };
  }
  return out;
}

/** SPEC §80 — 이미 채워진 칸은 두고 빈 칸과 새 공고만 장부에서 채운다. redo = 장부 값으로 다시 읽을 공고(원문이 바뀐 것을 사람이 이름으로 적는다) */
export function keepPrep(old: Record<string, PrepSource>, made: Record<string, PrepSource>, redo: ReadonlySet<string> = new Set()): Record<string, PrepSource> {
  const out = { ...made };
  for (const [slug, o] of Object.entries(old)) if (!redo.has(slug)) out[slug] = { judging: o.judging ?? made[slug]?.judging ?? null, deliverable: o.deliverable ?? made[slug]?.deliverable ?? null };
  return out;
}
