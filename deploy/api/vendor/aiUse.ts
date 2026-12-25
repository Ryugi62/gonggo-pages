// AI 사용 3분류 표기 한 벌 — 미니앱 gonggo-appsintoss/src/domain/aiBadge.ts의 규칙을 core로 옮긴 것(같은 동작, 시험 aiDraft.test.ts).
// 세 문이 같은 글자·같은 색·같은 판정을 쓴다. 미니앱 쪽 import 교체는 순차 다음 단위. 판정 타입 AiUseVerdict는 listing.ts 것을 쓴다.
import type { AiUseVerdict, Listing } from './listing.ts';

export interface AiBadge { verdict: AiUseVerdict; label: string; }

const LABELS: Record<AiUseVerdict, string> = {
  ALLOWED: '허용',
  FORBIDDEN: '금지',
  UNSTATED: '명시 없음 — 원문 확인',
};

/** 단위 48·M3: AI 3분류 표기는 한 곳. 목록 배지·상세 히어로·정보 행·필터 칩·공유 문안이 모두 이 함수를 쓴다. */
export const AI_LABEL: Record<AiUseVerdict, string> = { ALLOWED: 'AI 사용 가능', FORBIDDEN: 'AI 사용 금지', UNSTATED: 'AI 규정 없음' };
export const aiLabel = (raw: string): string => AI_LABEL[badgeOf(raw).verdict];

/** 알 수 없는 값은 보수적으로 「명시 없음」으로 둔다(허용·금지를 지어내지 않는다). */
export function badgeOf(raw: string): AiBadge {
  const verdict: AiUseVerdict = raw === 'ALLOWED' || raw === 'FORBIDDEN' ? raw : 'UNSTATED';
  return { verdict, label: LABELS[verdict] };
}

/** 원문에서 AI 금지 문장을 찾은 공고(kit.aiBanQuote)는 aiUse를 FORBIDDEN으로 맞춘다 — 세 문 자료 입구가 이것 하나를 거친다(12/08 검수 막힘: 금지 공고에 「규정 없음」 배지). 입력은 바꾸지 않는다. */
export function applyAiBan<T extends { slug: string; aiUse: string }>(listings: T[], kit: Record<string, { aiBanQuote?: string | null } | undefined> | null | undefined): T[] {
  if (!kit) return listings;
  return listings.map((l) => (l.aiUse !== 'FORBIDDEN' && kit[l.slug]?.aiBanQuote ? { ...l, aiUse: 'FORBIDDEN' } : l));
}

/** 배지는 허용·금지일 때만 그린다(명시 없음은 거의 모든 공고라 정보가 없다). 정보 행은 대신 이 보조 글자 한 줄. */
export const AI_UNSTATED_NOTE = '공고에 AI 규정이 안 적혀 있어요';
export const aiBadgeLabel = (raw: string): string | null => { const v = badgeOf(raw).verdict; return v === 'UNSTATED' ? null : AI_LABEL[v]; };

/** 목록 행·상세 요약이 같이 쓰는 배지 규칙 — 가능·금지만 배지(글자+색), 규정 없음은 null. 색은 TDS Badge 이름. */
export const aiBadgeSpec = (raw: string): { label: string; color: 'green' | 'red' } | null => {
  const v = badgeOf(raw).verdict;
  return v === 'UNSTATED' ? null : { label: AI_LABEL[v], color: v === 'ALLOWED' ? 'green' : 'red' };
};

/** 결과 위 빠른 칩 「AI 사용 가능 N」은 건수가 이보다 적으면 칩 줄에서 뺀다(필터 페이지에는 그대로). 1건짜리 칩은 「덜 만든 기능」으로 읽혔다(미니앱 단위 106·AC-645). */
export const AI_CHIP_MIN = 10;
export const aiChipVisible = (n: number): boolean => n >= AI_CHIP_MIN;

/** 목록 행·상세가 3분류를 모두 배지로 그린다(규정 없음 = 회색). 상세 글자는 행동이 보이게 「원문에서 확인」을 붙인다. 판정은 지어내지 않는다(모르면 규정 없음). */
// 12/08 미니앱 19회차 r1·r2: 배지에 문장을 넣은 꼴·명사형이 길다 → 배지는 짧은 이름(원문 확인은 상세의 원문 행이 맡는다)
export const AI_DETAIL_UNSTATED = 'AI 규정 없음';
export const aiBadgeAll = (raw: string, detail = false): { label: string; color: 'green' | 'red' | 'elephant' } => {
  const v = badgeOf(raw).verdict;
  return { label: v === 'UNSTATED' && detail ? AI_DETAIL_UNSTATED : AI_LABEL[v], color: v === 'ALLOWED' ? 'green' : v === 'FORBIDDEN' ? 'red' : 'elephant' };
};

// ── 원문 전문의 AI 금지 문장(12/07 판정 4회차: 원문 전면 금지인데 aiUse 「규정 없음」 26건) ──
// 조항 판독은 메모 속 인용만 본다 → 원문 전문을 읽는 kit 단계가 이 함수로 금지 문장 하나를 싣는다. 부분 허용(비율·「~만으로」·완전 생성물만)은 금지로 보지 않는다.
const AI_TOKEN = /(?<![A-Za-z])AI(?![a-z])|인공\s*지능|ChatGPT|챗\s*GPT|\bLLMs?\b|생성형/i;
const BAN_VERB = /prohibited|not\s+(?:allowed|permitted|accepted)|disqualif|불가(?!피)|금지|(?:제출|접수|출품|응모|사용|활용|올릴|낼)(?:할)?\s*수\s*없|(?:심사|수상)\s*(?:대상\s*)?(?:에서\s*)?제외|허용(?:되|하)지\s*않|(?:당선|수상|입상)[을이]?\s*취소/i;
// 「그대로 사용」만 막기·「참고 용도로만」(그림을 못 쓰게 하는 말)·괄호 속 일부 부문 허용도 글 초안을 막는 말이 아니다(12/23)
// 부분 허용(비율·「~만으로」·단독·완전 생성물만)·특정 용도만(실존 인물 얼굴·목소리 합성)·조건부(미신고·과다·검토 없이)·질문 글(후기 Q&A)은 전면 금지가 아니다
const PARTIAL_MARK = /\d+\s*%|이내|만을|만으로|단순|단독|\bonly\b|\bfully\b|\bentirely\b|\bsolely\b|\babove\b|unverified|\bdumps?\b|\bunless\b|\bwithout\b|overuse|undeclared|declar|subject\s+to|우대|불이익|(?<!불)가능|\bmay\s+use\b|명시|얼굴|목소리|실존\s*인물|사실과\s*다르|하나요|인가요|\baccount\b|그대로\s*(?:사용|제출|출품)|참고\s*용도로만|[은는]\s*허용\)/i;
/** 금지 낱말과 AI 낱말 사이 최대 거리(글자) — 긴 문단 속 먼 낱말끼리 엮이지 않게 */
const NEAR = 140;
/** AI와 금지 낱말 사이에 이것이 있으면 금지는 다른 것 이야기다 — 「AI 활용 필수 … 로고 변형 불가」·「AI 문구 삽입, … 불가」·「※ 중복 제출 불가」·「Note: Plagiarism …」(12/23) */
const BREAK_AFTER_AI = /필수|삽입|※|\bNote\s*:/;
/** 금지 낱말 뒤에 오는 AI는 새 줄(※·한글 뒤 「 - 」)이면 다른 규칙이다 */
const BREAK_BEFORE_AI = /※|[가-힣]\s+[-–]\s/;

/** 공고가 스스로 보조 사용·일부 부문 사용을 허용하면 전면 금지가 아니다 — 부문별 「AI 생성 불가」와 「AI 사용 시 사용 내역 공개」가 함께 있는 공고(12/23) */
const SOME_ALLOWED = /AI[^\n.]{0,40}(?:보조|부분)[^\n.]{0,12}(?:활용|사용)(?:하는\s*것은)?\s*(?:가능|허용(?!되지|하지))|AI\s*(?:사용|활용)\s*시\s*(?:사용|활용)?\s*내역\s*(?:공개|명시|기재)/;
/** 「표절/대리 작성/인공지능에 의한 작성」처럼 부정행위 목록에 든 AI 작성 — 벌칙 낱말이 다음 줄에 있어도 금지다 */
const AI_IN_CHEATING = /(?:표절|대리)[^\n.]{0,20}(?:AI|인공지능)에\s*의한\s*작성/;

/** 「must not use …, AI tools, …」 — 쓰지 말라는 목록에 든 AI(12/23) */
const NOT_USE_LIST = /(?:must|may|can|should|do)\s*not\s+use\b[^\n.]{0,60}(?<![A-Za-z])AI(?![a-z])/i;
/** AI 작품을 받는 부문이 따로 있는 대회 — 「일반 부문에 출품할 수 없다」는 부문을 가르는 말이다(12/23) */
const AI_TRACK = /AI(?:\s*(?:생성|활용|창작))?\s*(?:이미지|영상|사진|그림|음악|콘텐츠)?\s*부문/;
const OTHER_TRACK_ONLY = /부문(?:에|에는|에서는?|으로)\s*(?:출품|제출|응모|접수)/;
/** 다듬기는 되고 대신 쓰기는 안 되는 공고 — 허용과 금지가 두 문장으로 나뉘어 있다 */
const POLISH_OK = /(?:맞춤법|다듬기|윤문)[^\n.]{0,40}AI[^\n.]{0,20}(?:허용|가능)[^\n]{0,120}?대필[^\n.]{0,20}(?:금지|불가|안\s*[되돼])/;

/** 보조로만 쓸 수 있고 글은 직접 쓰라는 공고 — 「교정·자료 조사 등 보조적인 역할만 … 초안 작성 … 금합니다」(소원문학상 요강), 「다듬기 등 보조적 활용만 … 직접 작성 필수」(에몬스 장학생) */
const ASSIST_ONLY = /[^\n.•)]{0,20}(?:(?<![A-Za-z])AI(?![a-z])|인공\s*지능)[^\n.]{0,60}(?:교정|맞춤법|다듬기|윤문)[^\n.]{0,40}보조[^\n.]{0,20}만[^\n]{0,60}(?:직접\s*작성(?:\s*필수)?|(?:초안\s*작성|문장\s*생성)[^\n]{0,110})/;
/** 금지 낱말 없이 막는 말 — 「AI를 이용하지 않은 순수 창작물」 「AI를 활용하였을 경우 … 인정되지 않습니다」 「AI 창작 … 접수를 받지 않습니다」 「disqualified if found with AI」 「AI usage … strictly avoided」(12/23) */
const PLAIN_BAN = new RegExp([
  '(?:(?<![A-Za-z])AI(?![a-z])|인공\\s*지능)(?:\\([^)]*\\))?[을를]?\\s*(?:이용|사용|활용)하지\\s*않은\\s*(?:순수\\s*)?(?:창작|작품)',
  '(?:(?<![A-Za-z])AI(?![a-z])|인공\\s*지능)(?:\\([^)]*\\))?[을를]?\\s*(?:이용|사용|활용)(?:하였|했)을\\s*경우[^\\n.]{0,60}(?:인정되지|받지)\\s*않',
  '(?:(?<![A-Za-z])AI(?![a-z])|인공\\s*지능)(?:\\([^)]*\\))?[을를]?\\s*(?:통해|활용해|이용해)[^\\n.]{0,60}창작물(?:에\\s*해당하지|로\\s*(?:보지|인정하지))\\s*않',
  '(?<![A-Za-z])AI\\s*(?:창작|생성|제작)[^\\n.]{0,40}접수를?\\s*받지\\s*않',
  'disqualified\\s+if\\s+found\\s+with\\s+AI(?![a-z])',
  '(?<![A-Za-z])AI\\s+(?:usage|use)\\b[^\\n.]{0,20}strictly\\s+avoided',
].join('|'), 'i');

/** 금지 근거가 「다듬기만 된다」는 말인가 — 초안은 똑같이 막고, 표시만 금지와 다르게 한다 */
export const aiPolishOnly = (q: string | null | undefined): boolean =>
  !!q && !/전면/.test(q) && /맞춤법|다듬기|윤문|교정/.test(q) && /허용|보조/.test(q) && /대필|본문|직접\s*작성|초안\s*작성|문장\s*생성/.test(q);
export const AI_POLISH_LABEL = 'AI는 다듬기만 돼요';
/** 준비 화면 제목 아래 한 줄 */
export const AI_POLISH_LINE = '이 대회는 AI로 문장 다듬기만 할 수 있어요';
/** 금지 공고의 표시 글자 — 다듬기만 되면 그렇게 말한다 */
export const aiBanLabel = (q: string | null | undefined): string => (aiPolishOnly(q) ? AI_POLISH_LABEL : AI_LABEL.FORBIDDEN);

/** 한 문장(또는 긴 문단의 창)이 전면 금지인가 — 「AI … 금지」 꼴: AI 낱말이 금지 낱말 앞 NEAR 안(뒤에 오는 AI는 20자 안만: 「분석 불가 … AI를 활용한 영상 제작」 오판 방지) */
function isBan(s: string): boolean {
  if (AI_IN_CHEATING.test(s) || NOT_USE_LIST.test(s) || PLAIN_BAN.test(s)) return true;
  if (PARTIAL_MARK.test(s)) return false;
  // 심사에서 빠지는 별도 참여 행사는 출품작 금지 조항이 아니다.
  // 해당 표현만 지워 같은 문장에 따로 적힌 사용 금지는 계속 판독한다.
  s = s.replace(/(?:이벤트|행사)로\s*(?:운영|진행)(?:될\s*예정으로|되므로|되어|돼|되며)\s*[,，]?\s*심사\s*(?:대상\s*)?(?:에서\s*)?제외/g, ' ');
  const ais = [...s.matchAll(new RegExp(AI_TOKEN.source, 'gi'))].map((m) => m.index ?? 0);
  return [...s.matchAll(new RegExp(BAN_VERB.source, 'gi'))].some((v) => {
    const at = v.index ?? 0;
    return ais.some((a) => (at >= a ? at - a <= NEAR && !BREAK_AFTER_AI.test(s.slice(a, at)) : a - at <= 20 && !BREAK_BEFORE_AI.test(s.slice(at, a))));
  });
}
const clip = (s: string): string => (s.length > 200 ? `${s.slice(0, 199)}…` : s);

/** 원문 글자 → AI 전면 금지 문장 하나(원문 그대로, ≤200자). 없으면 null — 지어내지 않는다. 줄바꿈·글머리표도 문장 경계다.
 *  마침표 없이 이어지는 긴 문단(본문 추출이 줄바꿈을 지운 규칙 목록)은 금지 낱말마다 앞 140자·뒤 60자 창으로 읽는다. */
export function aiBanQuote(text: string): string | null {
  const polish = text.match(POLISH_OK);
  if (polish) return clip(polish[0]);
  const assist = text.match(ASSIST_ONLY);
  if (assist) return clip(assist[0].trim());
  if (SOME_ALLOWED.test(text)) return null;
  const tracked = AI_TRACK.test(text);
  const sentences = text.split(/\n+|\s[•●▶■◆]\s|(?<=[.。!?\]])\s+/);
  for (const raw of sentences) {
    const s = raw.replace(/\s+/g, ' ').trim();
    if (!s || (tracked && OTHER_TRACK_ONLY.test(s))) continue;
    if (s.length <= 300) { if (isBan(s)) return clip(s); continue; }
    const plain = s.match(PLAIN_BAN);   // 긴 문단은 그 말 앞뒤만
    if (plain) return clip(s.slice(Math.max(0, (plain.index ?? 0) - 40), (plain.index ?? 0) + plain[0].length + 40).trim());
    for (const v of s.matchAll(new RegExp(BAN_VERB.source, 'gi'))) {
      const at = v.index ?? 0;
      const w = s.slice(Math.max(0, at - 140), at + v[0].length + 60).trim();
      if (isBan(w)) return clip(w);
    }
  }
  return null;
}

/** 같은 대회 열쇠 — 여러 사이트에 올라온 같은 대회(원문마다 금지 문장 유무가 다름)를 엮어 금지를 형제 공고에도 적용한다.
 *  주최(괄호 앞)와 이름 핵심(상금 꼬리·「공모전/공모/대회」·기호·띄어쓰기 제거)이 모두 같아야 한다. 주최가 없거나 핵심이 6자 미만이면 null(엮지 않는다). 회차 숫자는 남긴다. */
export function contestKey(name: string, organizer: string | null | undefined): string | null {
  const org = orgCore(organizer);
  const core = name.replace(/[,·|].*?(?:총\s*)?상금.*$/, '').replace(/공모전|공모|경진대회|대회|contest|competition/gi, '').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
  return org.length >= 2 && core.length >= 6 ? `${org}|${core}` : null;
}

type ContestLike = { name: string; organizer?: string | null; deadline?: string | null };
const squashName = (n: string): string => n.normalize('NFC').replace(/\([^)]*\)/g, '').toLowerCase().replace(/[^0-9a-z가-힣]/g, '');
const bigrams = (s: string): string[] => Array.from({ length: Math.max(0, s.length - 1) }, (_, i) => s.slice(i, i + 2));
const dice = (a: string, b: string): number => {
  const x = bigrams(a), y = bigrams(b);
  if (!x.length || !y.length) return 0;
  const pool = new Map<string, number>();
  for (const g of y) pool.set(g, (pool.get(g) ?? 0) + 1);
  let hit = 0;
  for (const g of x) { const n = pool.get(g) ?? 0; if (n > 0) { hit++; pool.set(g, n - 1); } }
  return (2 * hit) / (x.length + y.length);
};
/** 이름 앞 「[울산]」 — 다른 쪽 이름이나 주최 어디에도 그 지역이 없으면 지역마다 따로 뽑는 다른 공고다(12/25 청년일자리도약장려금: 울산과 충북이 서울 종로 공고에 묶여 찾기에서 사라짐) */
const REGION_TAG = /^\s*\[(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\]/;
const otherRegion = (a: ContestLike, b: ContestLike): boolean => { const r = a.name.normalize('NFC').match(REGION_TAG)?.[1]; return !!r && !`${b.name} ${b.organizer ?? ''}`.normalize('NFC').includes(r); };
/** 같은 대회인가(여러 사이트에 올라온 같은 공고) — ① 둘 다 contestKey가 있으면 그것으로 ② 아니면 같은 마감 + 주최가 정확히 한쪽만 비고(둘 다 비면 신춘문예처럼 이름만 닮은 별개 공고) + 괄호를 뗀 이름의 숫자열(회차·연도) 같고 3자리 이상 + 2글자 겹침(Dice) ≥0.6. 미니앱 단위121 판정을 세 문 한 벌로 올림. */
export function sameContest(a: ContestLike, b: ContestLike): boolean {
  const ka = contestKey(a.name, a.organizer), kb = contestKey(b.name, b.organizer);
  // 이름 앞 [머리표]와 주최 표기(해커온/HACK:ON)만 다르고 이름 본문·마감이 같으면 같은 대회(12/08 웹 10회차 r1)
  const body = (n: string) => contestKey(n.replace(/^\s*\[[^\]]*\]\s*/, ''), 'xx')!;
  const sameDay = !!a.deadline && a.deadline === b.deadline;
  if (ka && kb) return ka === kb || (sameDay && (body(a.name) === body(b.name) || nestedName(a, b) || hostWords(a, b)));
  if (!sameDay || otherRegion(a, b) || otherRegion(b, a)) return false;
  if (nestedName(a, b) || hostWords(a, b)) return true;
  if (!a.organizer === !b.organizer) return false;
  const x = squashName(a.name), y = squashName(b.name);
  // 주최를 아는 쪽 이름에 그 주최가 들어 있으면 다른 쪽 이름에도 있어야 한다 — 「누아엔터테인먼트 오디션」과 「비웨이브 엔터테인먼트 오디션」(12/24)
  // 이름 앞 [머리표]는 빼고 보고, 다른 쪽은 괄호 안까지 본다(「… (동영상·포스터, 국가유산청)」)
  const host = squashName(a.organizer || b.organizer || ''), [known, other] = a.organizer ? [a, b] : [b, a];
  if (host && squashName(known.name.replace(/^\s*\[[^\]]*\]/, '')).includes(host) && !squashName(other.name.replace(/[()]/g, ' ')).includes(host)) return false;
  const dx = x.replace(/\D/g, ''), dy = y.replace(/\D/g, '');
  return dx === dy && dx.length >= 3 && dice(x, y) >= 0.6;
}

const nameCore = (n: string): string => n.normalize('NFC').replace(/공모전|공모|경진대회|대회|contest|competition/gi, '').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
/** 주최 — 괄호 글과 안 닫힌 괄호 뒤는 뺀다. 괄호 뒤에 이어진 글자는 남긴다(「…Technology (IIT), Hyderabad」와 「…, Jodhpur」는 다른 학교. 12/24) */
const orgCore = (o: string | null | undefined): string => (o ?? '').replace(/\([^)]*\)/g, ' ').replace(/\(.*$/, '').replace(/[^\p{L}\p{N}]/gu, '').toLowerCase();
/** 같은 마감일 때만 부르는 보조 — 사이트마다 부제를 붙이거나(「(우리 삶 속의 …)」) 앞뒤에 문구를 더하거나 주최를 달리 적은 같은 대회(12/22 웹 검수 r1).
 *  숫자열(회차·연도)이 같고, 한쪽 핵심(괄호 부제를 뗀 것 포함)이 다른 쪽 핵심에 통째로 들어 있어야 한다 — 같은 주최는 6자, 다른 주최는 8자 이상.
 *  낱말 하나만 다른 별개 공고(B-Track/D-Track, 일본어/중국어 필사단)는 엮지 않는다. */
const SUBTITLE = /\([^)]*\)|「[^」]*」|『[^』]*』|<[^>]*>|\[[^\]]*\]/g;
function nestedName(a: ContestLike, b: ContestLike): boolean {
  const x = nameCore(a.name), y = nameCore(b.name);
  const oa = orgCore(a.organizer), ob = orgCore(b.organizer), sameOrg = oa.length >= 2 && oa === ob;
  // 연도가 한쪽에만 있는 건 같은 주최일 때만 봐준다(「Buildathon」↔「Ghanex … Buildathon 2026」처럼 짧은 일반 이름이 남의 대회에 엮이지 않게)
  if (sameOrg ? !digitsMatch(a.name, b.name) : x.replace(/\D/g, '') !== y.replace(/\D/g, '')) return false;
  const min = sameOrg ? 6 : 8;
  const inside = (s: string, l: string) => s.length >= min && l.includes(s);
  if (inside(x, y) || inside(y, x)) return true;
  // 부제를 괄호로 감싼 쪽: 괄호 밖 이름과 부제가 둘 다 상대 이름에 있을 때만(어순만 다름). 「[강원]」「(Bihar)」 같은 꼬리표가 다른 별개 공고는 엮지 않는다
  const reordered = (n: string, other: string) => {
    const sub = nameCore((n.match(SUBTITLE) ?? []).join(' '));
    return sub.length >= min && other.includes(sub) && inside(nameCore(n.replace(SUBTITLE, ' ')), other);
  };
  return reordered(a.name, y) || reordered(b.name, x);
}

// 12/22 웹 검수 r4 — 사이트마다 이름 앞에 연도를 붙이거나(「2026 크리스마스 캐릭터챗…」↔「캐릭터챗…」) 주최 머리표·조사만 다른 같은 대회(글링 3곳·위메이저 2곳, 원문 대조).
/** 숫자 묶음(회차·기수)이 같은가 — 연도(20xx)는 한쪽에만 있으면 없는 셈, 둘 다 있으면 같아야 한다 */
const YEAR = /^20\d\d$/;
function digitsMatch(a: string, b: string): boolean {
  const ga = a.match(/\d+/g) ?? [], gb = b.match(/\d+/g) ?? [];
  const ya = ga.filter((g) => YEAR.test(g)).join(','), yb = gb.filter((g) => YEAR.test(g)).join(',');
  if (ya && yb && ya !== yb) return false;
  return ga.filter((g) => !YEAR.test(g)).join(',') === gb.filter((g) => !YEAR.test(g)).join(',');
}
const TAIL_PAREN = /\(([^)]*)\)\s*$/;
/** 주최 — 칸이 비면 이름 끝 괄호(캠퍼스픽 「… (위메이저)」), 그다음 이름 앞 머리표(위비티 「[gling] …」) */
const hostOf = (l: ContestLike): string => {
  const n = l.name.normalize('NFC').replace(/\p{Extended_Pictographic}/gu, '').trim();
  return orgCore(l.organizer) || orgCore(n.match(TAIL_PAREN)?.[1]) || orgCore(n.match(/^\[([^\]]*)\]/)?.[1]);
};
/** 이름 낱말 — 주최와 같은 머리표·끝 괄호, 「공모전」류, 연도는 뺀다 */
function nameWords(n: string, host: string): string[] {
  let t = n.normalize('NFC').replace(/\p{Extended_Pictographic}/gu, ' ').trim();
  const head = t.match(/^\[([^\]]*)\]/), tail = t.match(TAIL_PAREN);
  if (head && orgCore(head[1]) === host) t = t.slice(head[0].length);
  if (tail && orgCore(tail[1]) === host) t = t.replace(TAIL_PAREN, '');
  return (t.toLowerCase().replace(/공모전|공모|경진대회|대회|contest|competition/g, ' ').match(/[가-힣]+|[a-z]+|\d+/g) ?? []).filter((w) => !YEAR.test(w));
}
/** 같은 주최·같은 마감(부르는 쪽이 확인)에 숫자 묶음이 같고, 한쪽 낱말(2개 이상·6자 이상)이 모두 다른 쪽에 있음 — 조사 차이(「위메이저에서」「기수를」)는 앞머리 2자 이상 일치로 본다.
 *  낱말이 바뀐 공고(사진/영상, 청소년/대학생, B/D-Track)는 엮지 않는다. */
function hostWords(a: ContestLike, b: ContestLike): boolean {
  const ha = hostOf(a), hb = hostOf(b);
  if (ha.length < 2 || ha !== hb || !digitsMatch(a.name, b.name)) return false;
  const wa = nameWords(a.name, ha), wb = nameWords(b.name, hb);
  // 앞머리 일치는 한글 낱말만(조사) — 영문은 통째로 같아야(Robo Race↔Robowars, Agentic↔Agent는 다른 대회)
  // 남는 글자가 조사만큼(3자까지)일 때만 — 「청소년」과 「청소년교육지원장학금」은 다른 낱말이다(12/24)
  const hit = (t: string, u: string) => t === u || (/^[가-힣]{2,}$/.test(t) && /^[가-힣]{2,}$/.test(u) && Math.abs(t.length - u.length) <= 3 && (u.startsWith(t) || t.startsWith(u)));
  const covered = (xs: string[], ys: string[]) => xs.length >= 2 && xs.join('').length >= 6 && xs.every((t) => ys.some((u) => hit(t, u)));
  return covered(wa, wb) || covered(wb, wa);
}

/** 초안은 AI 사용이 금지된 공고에서만 막는다 — 허용·규정 없음은 만든다(규정 없음에서 막으면 거의 모든 공고가 막힌다). 원문 전문의 금지 문장(kit.aiBanQuote)도 금지로 본다. */
export const draftAllowed = (l: Pick<Listing, 'aiUse'> & { kit?: { aiBanQuote?: string | null } | null }): boolean =>
  badgeOf(l.aiUse).verdict !== 'FORBIDDEN' && !l.kit?.aiBanQuote;
