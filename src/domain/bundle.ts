// SPEC §72 공모전 분야 묶음 여덟 쪽, §106 지원사업 주제 묶음 네 쪽. 같은 대회를 한 줄로 합치는 규칙은 공모전 묶음과 그 캘린더에만 쓴다(다른 대회가 합쳐질 수 있어 공모전 전체에는 쓰지 않는다). 순수.
import type { PublicListing } from './listing.ts';
import type { Category } from './category.ts';
import { SUPPORT_TOPICS } from './supportTopic.ts';
import { topicsOf, isAudition, isSameContest } from './topic.ts';

export type BundleCat = 'contest' | 'support';
export interface Bundle { cat: BundleCat; slug: string; name: string; pick: (l: PublicListing) => boolean; lead?: string; intro?: string; title?: string }
export const BUNDLE_CATS: Record<BundleCat, Category> = { contest: '공모전', support: '지원사업' };
const topic = (t: string) => (l: PublicListing) => topicsOf(l).includes(t);
export const BUNDLES: readonly Bundle[] = [
  { cat: 'contest', slug: 'student', name: '대학생', pick: (l) => l.tags.includes('대학생') },
  { cat: 'contest', slug: 'photo', name: '사진', pick: topic('사진') },
  { cat: 'contest', slug: 'video', name: '영상', pick: topic('영상') },
  // 분야 규칙이 「캐릭터」를 봐서 글이나 이름을 받는 공모가 섞인다
  { cat: 'contest', slug: 'design', name: '디자인', pick: (l) => topic('디자인')(l) && (/디자인/.test(l.name) || !/시나리오|이름\s*공모/.test(l.name)) },
  { cat: 'contest', slug: 'idea', name: '아이디어', pick: (l) => /아이디어|창안/.test(l.name) || (/제안/.test(l.name) && !/논문|주제\s*제안/.test(l.name)) },
  { cat: 'contest', slug: 'writing', name: '글과 문학', intro: '시, 소설, 수필 등 글을 받는 공모전이에요.',
    // 올콘 532604는 2025년 12월 31일 종료한 2회. 3회와 구별한다.
    pick: l => l.url !== 'https://www.all-con.co.kr/view/contest/532604' && (topic('문학')(l) || /문예|시집|시인|작가상|산문|독서 *감상|편지쓰기|극본|작문|서평|수기|글쓰기|스토리 *공모/.test(l.name)) && !/전시 *공모|웹툰 *공모/.test(l.name) },
  { cat: 'contest', slug: 'ai', name: 'AI', intro: 'AI가 주제이거나 제작 도구인 대회예요. AI 사용 가능 여부는 공고마다 달라요.',
    pick: l => /(?:^|[^a-z])ai(?![a-z])|인공지능|생성형|챗GPT|ChatGPT|에이아이|artificial intelligence/i.test(l.name) && !/교정 *서비스|연구캠프|아카데미 *[0-9]+기|voice recording project|에디터 *모집|Google Quantum AI *-/i.test(l.name) },
  { cat: 'contest', slug: 'music', name: '음악과 콩쿠르', title: '음악 공모전과 콩쿠르', intro: '작곡 공모전과 연주, 성악 등 음악 콩쿠르를 모았어요.',
    pick: l => (topic('음악')(l) || /콩쿠르|콩쿨|성악|연주|피아노|국악|작사|가곡|합창|동요|CM송/i.test(l.name)) && !/무용|발레|댄스|봉사자|공개 *모집|싱어송라이터 *모집|출연자 *모집/.test(l.name) },
  ...SUPPORT_TOPICS.map((t) => ({ cat: 'support' as const, ...t })),
];
export const isBundleCat = (slug: string): slug is BundleCat => slug in BUNDLE_CATS;
export const bundlesOf = (cat: BundleCat): readonly Bundle[] => BUNDLES.filter((b) => b.cat === cat);
export const bundleTitle = (b: Pick<Bundle, 'cat' | 'name' | 'title'>): string => b.title ?? `${b.name} ${BUNDLE_CATS[b.cat]}`;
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
    // 음악은 같은 주최와 마감에도 작곡·주니어·팝 부문이 별도 대회다.
    const g = groups.find((x) => (b.slug !== 'music' || bare(x.first.name) === bare(l.name)) && sameNotice(x.first, l));
    if (!g) { groups.push({ first: l, best: l }); continue; }
    if ((fromHost(l.url) - fromHost(g.best.url) || size(l) - size(g.best)) > 0) g.best = l;
  }
  return groups.map((g) => g.best);
}
