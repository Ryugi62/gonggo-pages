// SPEC §69 — data/moved.json 읽고 쓰기 + 공고 주소로 묶인 자료 파일 옮기기.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { borrowLines, foldMoved, mergeSame, type Decided, type Moved } from '../application/mergeSame.ts';
import type { PublicListing } from '../domain/listing.ts';
import { OPPORTUNITIES, TRACKS } from '../portfolio/content.ts';
import { BORROW_PATH, readBorrow, shownBodies } from './bodyStore.ts';

export const MOVED_PATH = 'data/moved.json';
export const readMoved = (): Moved => (existsSync(MOVED_PATH) ? (JSON.parse(readFileSync(MOVED_PATH, 'utf8')) as Moved) : {});

/** 공고 주소(slug)가 열쇠인 자료 — 합칠 때 같이 옮긴다 */
const KEYED = ['data/kit.json', 'data/prep.json', 'data/criteria-verified.json'];

/** 모음 사이트끼리 자격이 어긋날 때 주최 원문에 맞는 쪽을 남긴다 — 까닭과 함께 하나씩 적는다 */
const RIGHT = ['uniqlo-global-management-program-2027-1da7edee', // 다른 쪽은 3·4학년만이라 적음. 주최 공고에는 학년 제한이 없다(12/23)
  '2027-2-superb-ai-x-bdai-vision-ai-8ee123c3', // 다른 쪽(씽굿 113007)은 원문이 지워진 글이다(12/24). 준비 자료는 이쪽으로 옮기고 출처를 링커리어로
  'kpr-24-kpr-pr-e4e05e1e', '2027-44daca5c', '2027-7ab3dad6', // 블로그 글이 가리키는 쪽(12/24)
  'ai-6ceac3bb', // 무신사 스튜디오 — 씽굿 글만 주최 접수 쪽과 주제, 마감(1/17)이 같다. 링커리어와 위비티는 옛 주제와 1/15(12/24)
  '2027-19-aec2acfc', '2027-2-ddf6ffe8', '2027-7bf9ce2a', '2027-2d990e39', '2027-8f5979c6', '2027-602-dc2ade34']; // 장학금 — 분류가 장학이고 자격을 주최 글과 맞춘 쪽(12/24)

/** 주최 원문과 어긋나 옮기지 않는 줄 */
const WRONG = ['대학생_ 3, 4학년 재학생 및 휴학생', // 유니클로 — 위와 같은 까닭
  '대한민국, 일본에 거주하는 대학생, 대학원생']; // 롯데 — 주최 질문답은 4년제만이다

/** 사람이 원문을 열어 정한 같은 공고 묶음과 다른 공고 짝(SPEC §69 12/24) */
export const DECIDED_PATH = 'data/same-notice.json';
export const readDecided = (): Decided => (existsSync(DECIDED_PATH) ? (JSON.parse(readFileSync(DECIDED_PATH, 'utf8')) as Decided) : { same: [], apart: [] });

/** 같은 공고를 합치고 옛 주소와 준비 자료까지 저장한다. retire=false(매일 회차)면 새 사본만 버린다 */
export function mergeAndRemember(listings: PublicListing[], published: ReadonlySet<string>, retire: boolean): PublicListing[] {
  const bodies = shownBodies();
  const weight = (l: PublicListing) => (bodies.get(l.url)?.lines.join('').length ?? 0) + (l.eligibilityQuote?.length ?? 0);
  const flat = (s: string) => s.replace(/\s+/g, '');
  const says = (l: PublicListing, quote: string) => flat(bodies.get(l.url)?.lines.join('') ?? '').includes(flat(quote).replace(/…$/, ''));
  const keep = TRACKS.flatMap((t) => OPPORTUNITIES[t].map((o) => o.slug)).filter((s): s is string => !!s).concat(RIGHT);
  const r = mergeSame(listings, { moved: readMoved(), weight, says, keep, published, retire, decided: readDecided() });
  if (!retire) return r.listings;
  const linesOf = (u: string) => bodies.get(u)?.lines ?? [];
  const gone = new Map<string, string[]>();
  for (const m of Object.values(r.moved)) gone.set(m.to, [...(gone.get(m.to) ?? []), m.url]);
  const old = new Map(readBorrow().map((b) => [b.url, b])); // 앞서 합칠 때 가져온 줄은 그대로 둔다(그 글은 이제 자료에 없다)
  for (const l of r.listings) {
    const from = gone.get(l.slug), add = from && linesOf(l.url).length ? borrowLines(linesOf(l.url), from.map((u) => linesOf(u).filter((x) => !WRONG.some((w) => x.startsWith(w)))), l.prize, l.eligibilityQuote ?? '') : [];
    if (add.length) old.set(l.url, { url: l.url, lines: [...(old.get(l.url)?.lines ?? []), ...add], from: from! });
  }
  writeFileSync(BORROW_PATH, [...old.values()].map((b) => JSON.stringify(b) + '\n').join(''));
  writeFileSync(MOVED_PATH, JSON.stringify(r.moved, null, 1) + '\n');
  for (const p of KEYED) if (existsSync(p)) writeFileSync(p, JSON.stringify(foldMoved(JSON.parse(readFileSync(p, 'utf8')), r.moved)) + '\n');
  return r.listings;
}
