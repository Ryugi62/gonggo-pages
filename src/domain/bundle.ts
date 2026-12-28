// SPEC §72 공모전 분야 묶음 다섯 쪽, §106 지원사업 주제 묶음 네 쪽. 같은 대회를 한 줄로 합치는 규칙은 공모전 묶음과 그 캘린더에만 쓴다(다른 대회가 합쳐질 수 있어 공모전 전체에는 쓰지 않는다). 순수.
import type { PublicListing } from './listing.ts';
import type { Category } from './category.ts';
import { SUPPORT_TOPICS } from './supportTopic.ts';
import { topicsOf, isAudition, isSameContest } from './topic.ts';

export type BundleCat = 'contest' | 'support';
export interface Bundle { cat: BundleCat; slug: string; name: string; pick: (l: PublicListing) => boolean; lead?: string }
export const BUNDLE_CATS: Record<BundleCat, Category> = { contest: '공모전', support: '지원사업' };
const topic = (t: string) => (l: PublicListing) => topicsOf(l).includes(t);
export const BUNDLES: readonly Bundle[] = [
  { cat: 'contest', slug: 'student', name: '대학생', pick: (l) => l.tags.includes('대학생') },
  { cat: 'contest', slug: 'photo', name: '사진', pick: topic('사진') },
  { cat: 'contest', slug: 'video', name: '영상', pick: topic('영상') },
  // 분야 규칙이 「캐릭터」를 봐서 글이나 이름을 받는 공모가 섞인다
  { cat: 'contest', slug: 'design', name: '디자인', pick: (l) => topic('디자인')(l) && (/디자인/.test(l.name) || !/시나리오|이름\s*공모/.test(l.name)) },
  { cat: 'contest', slug: 'idea', name: '아이디어', pick: (l) => /아이디어|창안/.test(l.name) || (/제안/.test(l.name) && !/논문|주제\s*제안/.test(l.name)) },
  ...SUPPORT_TOPICS.map((t) => ({ cat: 'support' as const, ...t })),
];
export const isBundleCat = (slug: string): slug is BundleCat => slug in BUNDLE_CATS;
export const bundlesOf = (cat: BundleCat): readonly Bundle[] => BUNDLES.filter((b) => b.cat === cat);
export const bundleTitle = (b: Pick<Bundle, 'cat' | 'name'>): string => `${b.name} ${BUNDLE_CATS[b.cat]}`;
export const bundlePath = (b: Pick<Bundle, 'cat' | 'slug'>): string => `/c/${b.cat}/${b.slug}/`;
/** 캘린더 주소 — 대상 「대학생」 캘린더(student)를 이미 구독한 사람이 있어 앞에 분류를 붙인다 */
export const bundleFeed = (b: Pick<Bundle, 'cat' | 'slug'>): string => `${b.cat}-${b.slug}`;

const COMMON = new Set('공모전 공모 콘테스트 경진대회 대회 챌린지 대학생 전국 국제 청소년 콘텐츠 영상 숏폼 사진 디자인 아이디어 제안 ai quiz college engineering university institute technology of for and the 총상금 개최 모집 참가자'.split(' '));
const words = (n: string) => new Set((n.replace(/제?\s*\d+\s*(?:회|차|기|년도?)/g, ' ').match(/[가-힣A-Za-z]{2,}/g) ?? []).map((t) => t.toLowerCase()).filter((t) => !COMMON.has(t)));
const host = (s: string | null | undefined) => (s ?? '').replace(/주식회사|사단법인|재단법인|\([^)]*\)|[\s\p{P}\p{S}]/gu, '').toLowerCase();
const bare = (n: string) => n.replace(/제?\s*\d+\s*(?:회|차|기)|20\d{2}\s*(?:학년도|년도?)?/g, '').replace(/[\s\p{P}\p{S}]/gu, '').toLowerCase();
type Notice = Pick<PublicListing, 'name' | 'deadline' | 'organizer'>;
/** 확실히 같은 대회일 때만 — 다른 대회를 지우는 것이 두 줄 나오는 것보다 나쁘다 */
export function sameNotice(a: Notice, b: Notice): boolean {
  if ((a.deadline ?? '') !== (b.deadline ?? '')) return false;
  const x = host(a.organizer), y = host(b.organizer);
  if (x && y && (x.includes(y) || y.includes(x))) return isSameContest(a, b) || bare(a.name) === bare(b.name);
  if (!isSameContest(a, b)) return false;
  const p = words(a.name), q = words(b.name), both = [...p].filter((t) => q.has(t)).length;
  return both > 0 && both / Math.min(p.size, q.size) >= 0.75;
}
/** 공고를 모아 싣는 사이트 — 여기가 아니면 주최나 접수처의 주소로 본다 */
const COLLECTORS = /(^|\.)(thinkcontest\.com|linkareer\.com|contestkorea\.com|wevity\.com|all-con\.co\.kr|allforyoung\.com|campuspick\.com|thinkyou\.co\.kr|superookie\.com)$/;
const fromHost = (url: string): number => { try { return COLLECTORS.test(new URL(url).hostname) ? 0 : 1; } catch { return 0; } };
/** 한 쪽에 보일 공고 — 받은 차례 그대로. 같은 대회는 주최 주소가 있고 내용(size)이 많은 줄 하나만. 지원사업은 지역과 기관만 다른 같은 이름이 많아 합치지 않는다 */
export function bundleItems(listings: readonly PublicListing[], b: Bundle, size: (l: PublicListing) => number): PublicListing[] {
  if (b.cat === 'support') return listings.filter((l) => l.category === '지원사업' && b.pick(l));
  const groups: { first: PublicListing; best: PublicListing }[] = [];
  for (const l of listings) {
    if (l.category !== '공모전' || isAudition(l) || !b.pick(l)) continue;
    const g = groups.find((x) => sameNotice(x.first, l));
    if (!g) { groups.push({ first: l, best: l }); continue; }
    if ((fromHost(l.url) - fromHost(g.best.url) || size(l) - size(g.best)) > 0) g.best = l;
  }
  return groups.map((g) => g.best);
}
