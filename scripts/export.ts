// composition root — UC-1 공개 내보내기. 원천 jsonl은 저장소 밖(운영자 로컬)에만 있다.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { exportPublicListings } from '../src/application/exportPublicListings.ts';
import { readSourceRows } from '../src/adapters/jsonlSourceReader.ts';
import { writeListings, readListings } from '../src/adapters/listingWriter.ts';
import { publishedDates } from '../src/application/publishedDates.ts';
import { applyDeadlineFix, dropFilledTime, dropForeignTitle } from '../src/application/deadlineFix.ts';
import { readDeadlineFixes } from '../src/adapters/deadlineFixStore.ts';
import { applyFill } from '../src/application/applyFill.ts';
import { mergeListings } from '../src/application/mergeListings.ts';
import { newOpenSlugs, mergeNewSlugs } from '../src/application/appData.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { readFill } from '../src/adapters/fillStore.ts';
import { refineListing } from '../src/domain/listingQuality.ts';
import { mergeAndRemember } from '../src/adapters/movedFile.ts';
import { LISTINGS_PATH, todayKst } from '../src/infrastructure/config.ts';
import { dropShutNew } from './open-list.ts';
import { dropNoApply, SEEN, youthLines } from './youth-apply.ts';
import { readBodies, writeBodies } from '../src/adapters/bodyStore.ts';

const source = process.env.OPPS_PATH ?? join(homedir(), 'jarvis/_system/data/opportunities.jsonl');
const today = process.env.TODAY ?? todayKst();
const rows = readSourceRows(source);
const fill = readFill('data/fill.jsonl');
const { listings: found, stats } = exportPublicListings(rows, today, fill);
// SPEC §80 — 이미 실린 쪽은 어느 길로 뽑든 옛 값 그대로(원문에서 확인한 고침만 들어온다). 12/25: 맥에서 뽑으면 1,215쪽이 장부의 날것으로 덮였다.
// SPEC §31 병합 — 이미 공개한 /g/ URL(옛 목록)은 하나도 없애지 않고(9617fee), 지금 열린 공고를 더한다. MERGE=0이면 옛 방식(덮어쓰기).
const prev = process.env.MERGE === '0' ? [] : readListings(LISTINGS_PATH).listings;
// SPEC §85 AC-85-10, §105 — 온통청년 새 정책은 신청 근거가 있을 때만
const fresh = await dropNoApply(found, prev, rows, today, undefined, SEEN);
// SPEC §47 AC-220 — 분류·제목 마감 정합은 데이터 파일에 쓰기 전 한 곳에서(화면·피드·시험이 같은 값을 본다)
// SPEC §56 — 게시 종료 목록(요청받은 공고)은 옛 목록 보존 규칙보다 먼저 뺀다
// SPEC §65 — 원 사이트 마감 칸의 연도 오기는 원문에서 확인한 날로(옛 목록·새 목록 둘 다)
const fixes = readDeadlineFixes('data/deadline-fix.jsonl');
const TAKEDOWN = 'data/takedown.json';
const takedown = existsSync(TAKEDOWN) ? JSON.parse(readFileSync(TAKEDOWN, 'utf8')) : [];
const all = dropFilledTime(mergeListings(applyDeadlineFix(applyFill(dropForeignTitle(prev), fill), fixes), applyDeadlineFix(applyFill(dropForeignTitle(dropShutNew(fresh, prev, fixes)), fill), fixes), takedown, { keepPrev: true, verified: new Map([...fixes].map(([u, f]) => [u, f.deadline])) }).map(refineListing), fixes);
// SPEC §69 — 같은 공고는 한 쪽. 매일 회차(KEEP_PREV)는 새 사본만 버리고, 이미 나간 쪽을 합치는 것은 맥에서만
const listings = mergeAndRemember(all, new Set(prev.map((l) => l.slug)), process.env.KEEP_PREV !== '1');
// SPEC §38 — 전 정리 기준일의 날짜 주소(/digest/ 등)를 잃지 않게 기억한다(MERGE=0이어도)
const DATES = 'data/digest-dates.json';
const kept: string[] = existsSync(DATES) ? JSON.parse(readFileSync(DATES, 'utf8')) : [];
writeFileSync(DATES, JSON.stringify(publishedDates(kept, existsSync(LISTINGS_PATH) ? readListings(LISTINGS_PATH).generatedAt : null, today)) + '\n');
writeListings(LISTINGS_PATH, today, listings);
// SPEC §105 — 온통청년 상세는 글을 나중에 그려서 공고 내용 단계가 못 읽는다. 목록에서 받은 글을 여기서 넣는다
if (youthLines.size) {
  const bodies = readBodies(), at = new Set(listings.map((l) => l.url));
  for (const [url, lines] of youthLines) if (at.has(url) && lines.length) bodies.set(url, { url, lines, at: today });
  writeBodies(bodies.values());
}
// SPEC §60 — 이번 회차에 새로 생긴 열린 slug를 기억(.cache, 커밋 안 함) → 빌드가 status.json.newSlugs로 낸다. 같은 날 재실행에도 앞 회차 몫을 합친다.
const NEW = '.cache/new-slugs.json';
mkdirSync('.cache', { recursive: true });
const oldNew = existsSync(NEW) ? JSON.parse(readFileSync(NEW, 'utf8')) : null;
writeFileSync(NEW, JSON.stringify(mergeNewSlugs(oldNew, newOpenSlugs(prev, listings, today), today)) + '\n');
console.log(`병합: 옛 ${prev.length} + 새 열린 ${fresh.length} → 상세 ${listings.length} · 열림 ${listings.filter((l) => isOpen(l, today)).length} · 마감 ${listings.filter((l) => !isOpen(l, today)).length}`);

const by = (k: (l: (typeof listings)[number]) => string) =>
  Object.entries(listings.reduce<Record<string, number>>((a, l) => ((a[k(l)] = (a[k(l)] ?? 0) + 1), a), {}));
console.log(`export ${today}: 원천 ${stats.total} → 공개 ${stats.kept}`);
console.log('제외 사유', stats.dropped);
console.log('분류', Object.fromEntries(by((l) => l.category)));
console.log('자격 인용 있음', listings.filter((l) => l.eligibilityQuote).length,
  '· 주최 있음', listings.filter((l) => l.organizer).length,
  '· 상금 문구 있음', listings.filter((l) => l.prize).length,
  '· 상시', listings.filter((l) => l.rolling).length);
