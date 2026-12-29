import { withTrack } from '../../domain/tracks.ts';
import { readDeadlineTracks } from '../deadlineFixStore.ts';
import { TRACKS, portfolioPath } from '../../portfolio/content.ts';

// 어댑터: 커밋된 공개 파일(data/listings.json) → 화면용 색인. 원천 jsonl은 읽지 않는다.
import file from '../../../data/listings.json';
import keptDates from '../../../data/digest-dates.json';
import { publishedDates } from '../../application/publishedDates.ts';
import { buildSiteIndex } from '../../application/buildSiteIndex.ts';
import { founderWeek } from '../../application/founderWeek.ts';
import { weeklyDigest } from '../../application/weeklyDigest.ts';
import { aiOkList } from '../../application/aiOkList.ts';
import { soloList, SOLO_MIN } from '../../application/soloList.ts';
import { buildCalendarFeeds } from '../../application/calendarFeeds.ts';
import { FEED_ORIGIN, SITE_URL, buildDay, buildTime } from '../../infrastructure/config.ts';
import { CATEGORIES, TAGS } from '../../domain/category.ts';
import { BUNDLES, bundleItems, bundleFeed, bundlePath, bundleTitle } from '../../domain/bundle.ts';
import { deadlineWeek } from '../../application/buildSiteIndex.ts';
import { clauseCollections, withBodyAi, COLLECTION_PATHS } from '../../domain/clausePreview.ts';
import type { PublicListing } from '../../domain/listing.ts';
import { isOpen } from '../../domain/freshness.ts';
import { dedupeSameTitle } from '../../domain/topic.ts';
import { listRows, applyAiBan, buildPrepFrame, notWritingSupport } from '@gonggokok/core';
import { attachKit } from '../../application/frameBoard.ts';
import { toCoreListing } from '../../application/startFlow.ts';
import { eligibilityText } from '../../domain/displayText.ts';
import { teamlessKind, type Teamless } from '../../domain/teamless.ts';
import kitFile from '../../../data/kit.json';
import prepFile from '../../../data/prep.json';
import { withCriteriaLines } from '../criteriaLinesFile.ts';
import { withoutCell } from '../../domain/eligConfirm.ts';
import { clauseLines, shownBodies, withoutUnfound } from '../bodyStore.ts';
import { readLending } from '../lendingStore.ts';
import { readCash } from '../cashStore.ts';
import { readWho } from '../whoStore.ts';
import { isGoogleIndexableListing } from '../../domain/googleIndex.ts';
import { withoutAnyoneForYouth, withoutDdayTag } from '../../application/listClean.ts';
import { withKidsUnsure } from '../../application/kidsOnly.ts';
import { withWelcome } from '../../application/welcomed.ts';
import { withFreshmanTag } from '../../domain/eligibility.ts';

/** 정리 기준일(글자·/digest/ /ai-ok/ /solo/ 경로) — 열림·D-n 판정은 today(빌드 날, SPEC §34 AC-131) */
export const generatedAt: string = file.generatedAt;
/** 날짜 경로 = 새 정리 기준일 + 이미 공개한 날짜(SPEC §38, canonical은 새 날짜) */
export const datedPaths: string[] = [file.generatedAt, ...publishedDates(keptDates, null, file.generatedAt)];
export const today: string = buildDay();
/** 오늘 마감인 공고의 시각 판정(SPEC §35 AC-142) */
export const nowHM: string = buildTime();
const tracks = readDeadlineTracks();
const bodies = shownBodies(), linesOf = clauseLines(bodies);
/** 지금까지 공개한 모든 공고 — /g/<slug>/ 상세 URL은 마감 뒤에도 소멸 0(SPEC §31) */
export const allListings = applyAiBan((file.listings as unknown as PublicListing[]).map(withoutDdayTag), kitFile as never).map((l) => withBodyAi(l, linesOf(l.url))).map(withoutCell).map(withoutAnyoneForYouth).map((l) => withKidsUnsure(l, bodies.get(l.url)?.lines ?? [])).map(withFreshmanTag).map((l) => withTrack(l, tracks.get(l.url), today, nowHM)).map((l) => (isOpen(l, today, nowHM) ? withWelcome(l, bodies.get(l.url)?.lines ?? []) : l)); // §70 부문마다 마감이 다르면 안 지난 가장 이른 마감 · // 12/08 검수 막힘: 원문 AI 금지 38건이 「규정 없음」 → core applyAiBan 한 곳   // 웹 검수3 r1: 초·중·고 누구나 공고에 「누구나」 칩 0(core youthOnly)
/** 열린 공고(상시 또는 마감일 ≥ 정리 기준일) — 목록·색인·피드·비슷한 공고는 열린 것만 */
/** 공개 목록 = 열린 공고에서 제목·마감이 같은 것을 한 줄로 합친 것 — 홈 총수·분류·목록·자격 찾기·색인이 모두 이것 하나를 쓴다(SPEC §37 AC-159). 상세 주소(allListings)는 전부 남는다 */
export const listings = listRows(dedupeSameTitle(allListings.filter((l) => isOpen(l, today, nowHM))), today); // 웹 검수3 r1: core listRows 한 곳(비공고·시험·먼 글 제외 + 같은 대회 하나)
export const index = buildSiteIndex(listings);
export const categories = CATEGORIES.filter((c) => index.byCategory.get(c.name)?.length);
export const tags = TAGS.filter((t) => index.byTag.get(t.name)?.length);
export const weeks = [...index.byWeek.keys()];
/** 지금은 비어도 주소는 남긴다(사이트맵 소멸 0) — 모든 공고가 가진 주·태그·분류 */
export const allWeeks = [...new Set(allListings.filter((l) => l.deadline).map((l) => deadlineWeek(l.deadline!)))].sort();
export const allTags = TAGS.filter((t) => allListings.some((l) => l.tags.includes(t.name)));
export const allCategories = CATEGORIES.filter((c) => allListings.some((l) => l.category === c.name));
export const week = founderWeek(listings, today);
export const digest = weeklyDigest(listings, today);
export const aiOk = aiOkList(listings, today);
const soloAll = soloList(listings.map(withoutUnfound()), today, linesOf);
export const solo = soloAll.length >= SOLO_MIN ? soloAll : []; // 3건 미만이면 게시하지 않는다(SPEC §23)
export const collections = clauseCollections(listings, { ban: (slug) => (kitFile as Record<string, SiteKit>)[slug]?.aiBanQuote, body: linesOf }); // §128
/** SPEC §59 — 준비 틀(심사 기준·제출물) 데이터가 존재하는 공고 슬러그 집합 */
export const prepSlugs: ReadonlySet<string> = new Set(Object.keys((prepFile as { items?: Record<string, unknown> }).items ?? prepFile));

/** SPEC §72 — 공모전 분야 묶음 다섯 쪽, §106 지원사업 주제 묶음 네 쪽. 비어도 쪽은 남긴다 */
export const bundles = BUNDLES.map((b) => ({ b, items: bundleItems(index.sorted, b, (l) => (bodies.get(l.url)?.lines.join('').length ?? 0) + [l.organizer, l.prize, l.eligibilityQuote, l.deadlineTime].filter(Boolean).length) }));
import { categoryFilterRows } from '../../domain/indexWindow.ts';
const studentRepresentatives = new Set(bundles.find(({ b }) => b.cat === 'contest' && b.slug === 'student')!.items.map(l => l.slug));
export const categoryRows = (name: PublicListing['category']) => categoryFilterRows(index.byCategory.get(name) ?? [], studentRepresentatives);
export const calendarFeeds = buildCalendarFeeds(listings, today, { site: SITE_URL.replace(/\/$/, ''), extra: bundles.map(({ b, items }) => ({ slug: bundleFeed(b), name: `공고콕 — ${bundleTitle(b)} 마감`, items })) });
export const feedUrl = (slug: string) => `${FEED_ORIGIN.replace(/\/$/, '')}/cal/${slug}.ics`;
export const feedOf = (slug: string) => calendarFeeds.find((f) => f.slug === slug)!;
export const hasFeed = (slug: string) => calendarFeeds.some((f) => f.slug === slug);
export const bodyUrls: ReadonlySet<string> = new Set([...bodies.values()].filter((b) => b.lines.length).map((b) => b.url));
export function sitePaths(): string[] {
  return [
    '/',
    '/check/',
    '/find/', // 세 문 통일 U2 — 첫 화면에서 옮겨 온 대회 찾기(마감 임박 목록·분류)
    '/start/', // SPEC v1.0 — 맞춤 추천 입구(추천·준비 틀 화면은 noindex)
    '/team/', // SPEC §51 — 팀원 찾기(내 프로필 /team/me/ 는 noindex)
    portfolioPath(),
    ...TRACKS.map(portfolioPath),
    '/about/',
    '/week/',
    '/soon/', // 곧 열릴 지원사업(2027 창업지원사업 통합공고 달별)
    `/digest/${generatedAt}/`,
    `/ai-ok/${generatedAt}/`,
    `/solo/${generatedAt}/`,
    ...COLLECTION_PATHS,
    ...categories.map((c) => `/c/${c.slug}/`),
    ...bundles.filter((x) => x.items.length).map((x) => bundlePath(x.b)),
    ...tags.map((t) => `/t/${t.slug}/`),
    ...weeks.map((w) => `/w/${w}/`), // SPEC §59 AC-59-2 0건 빈 주간(/w/) 제외(Soft 404 방지)
    ...(index.rolling.length ? ['/rolling/'] : []),
    ...allListings.filter((l) => isGoogleIndexableListing(l, today, nowHM, prepSlugs, bodyUrls)).map((l) => `/g/${l.slug}/`), // SPEC §53·§59 마감·빈약 상세는 sitemap 밖(파일·네이버 유지)
  ];
}

/** SPEC §64 — 상세 고유 본문 블록 재료(kit·prep 인용 칸). 자료에 없으면 undefined */
type SiteKit = { purposeQuote?: string | null; criteriaQuote?: string | null; judgesQuote?: string | null; aiBanQuote?: string | null; source?: string; criteriaLines?: readonly string[] };
export const kitOf = (slug: string) => withCriteriaLines((kitFile as Record<string, SiteKit>)[slug]); // §116 심사 기준은 원문 줄대로
export const prepOf = (slug: string) => ((prepFile as { items?: Record<string, unknown> }).items ?? prepFile as Record<string, unknown>)[slug] as { judging?: string | null; deliverable?: string | null } | undefined;

/** SPEC §66 — 원문에서 옮긴 공고 내용(data/body.jsonl) */
export const bodyOf = (url: string): string[] => bodies.get(url)?.lines ?? [];
/** 원문에 빌려 주는 말이 있는 공고(12/26) — 상세 주 버튼·할 일 줄·추천 자료가 같은 집합으로 core Listing.lending을 채운다 */
export const lendSet: ReadonlySet<string> = readLending(allListings, bodies);
/** 원문에서 읽은 상금(§127) — 추천 자료 21칸. 화면의 상금 칸(prize)은 그대로다 */
export const cashMap = readCash(allListings, bodies);
/** 기업마당 사업수행기관·등록일(SPEC §89) — 목록 둘째 줄 누가와 같은 이름 줄 등록일, 추천 자료 19칸이 같은 표를 쓴다 */
export const whoRows = readWho(allListings);

/** SPEC §75 — 팀원 찾기가 맞지 않는 종류(null = 지금처럼 둔다). 상세의 할 일 줄과 첫 화면 미리보기가 같이 본다 */
const teamless = new Map<string, Teamless | null>();
export function teamlessOf(l: PublicListing): Teamless | null {
  if (!teamless.has(l.slug)) {
    const p = prepOf(l.slug), full = attachKit([toCoreListing(l, p as never, lendSet.has(l.slug))], { [l.slug]: kitOf(l.slug) })[0]!;
    const official = buildPrepFrame(full, today).source === '공식';
    const text = [l.name, ...bodyOf(l.url), eligibilityText(l), ...l.clauses.map((c) => c.quote), p?.judging, p?.deliverable].filter(Boolean).join('\n');
    teamless.set(l.slug, teamlessKind(l, { text, official, notWriting: notWritingSupport(full, official) }));
  }
  return teamless.get(l.slug)!;
}
