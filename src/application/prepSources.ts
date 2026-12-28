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
const PAREN_RE = /\s*[(（](?:[^()（）]|[(（][^()（）]*[)）])*[)）]/g; // 한 겹 안쪽 괄호까지 한 덩어리로 본다
const NOTE_RE = /판독|note|ASK|못\s*읽|실측|확인함|curl|추정/i;
/** 겹친 괄호의 안쪽까지만 떼어 남은 토막 「…점수에 없음)」 — 여는 괄호가 앞에 없을 때만 */
const LEFTOVER_RE = /^((?:[^()]|\((?:[^()]|\([^()]*\))*\))*?)에 없음\)(?=\s*(?:[,.;]|$))/;

/** 우리가 원문을 읽으며 적은 말(「미독」「배점 언급 없음」「내용은 읽지 않음」) — 공고의 말이 아니다. 「본문에 이름 미기재」「미확인 시 제외」는 주최의 말이라 둔다 */
const MEMO_RE = /미독|미열람|미게시|미확인(?!\s*시)|(?:안|못)\s*(?:읽|열)|읽지\s*않|원문\s*전체\s*확인|(?:언급|기재|명시|표기)\s*없|(?:원문|본문|포스터)(?:에|상)?(?:는)?[^.。;,]{0,20}(?:없음|없고|안\s*됨)|원문[^.。;,]{0,16}(?:미기재|미공개)|본\s*칸|없음으로\s*보임|만\s*기재|요약만|제목뿐|한\s*단어|규칙\s*페이지는/;
/** SPEC §80 AC-80-6 — 메모만 떼고 원문에서 온 말은 남긴다. 남는 말이 없으면 null */
export function dropMemo(v0: string): string | null {
  const v = v0.replace(LEFTOVER_RE, '$1');
  if (!MEMO_RE.test(v) || /코치\s*글/.test(v)) return v; // 「씽굿 코치 글 기준」을 떼면 주최 기준처럼 보인다. 그 칸은 화면이 통째로 안 싣는다(detailBody broken)
  const s = v.replace(/\s*\((?:[^()]|\([^()]*\))*\)/g, (m) => (MEMO_RE.test(m) ? '' : m))
    .split(/(?<=[.。;](?=\s|$))\s*|\s+—\s+/)
    .map((x) => x.replace(/\s*,\s*[^,]*$/, (m) => (MEMO_RE.test(m) ? '' : m)))
    .filter((x) => x.trim() && !MEMO_RE.test(x)).join(' ').trim();
  return s || null;
}

function cleanCell(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const raw = v.replace(PAREN_RE, (m) => (NOTE_RE.test(m) ? '' : m)).replace(/\s+/g, ' ').trim();
  if (INTERNAL_RE.test(raw)) return null;
  const s = dropMemo(raw);
  if (!s || EMPTY_RE.test(s)) return null;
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
  const out = { ...made }, was = (v: string | null) => (v ? dropMemo(v) : null);
  for (const [slug, o] of Object.entries(old)) if (!redo.has(slug)) out[slug] = { judging: was(o.judging) ?? made[slug]?.judging ?? null, deliverable: was(o.deliverable) ?? made[slug]?.deliverable ?? null };
  return out;
}
