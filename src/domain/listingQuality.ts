// SPEC §47 AC-220 — 화면에 싣기 전 데이터 정합(데이터 파일은 그대로, 읽는 곳 한 곳에서). 순수.
import type { Category, EligibilityTag } from './category.ts';
import type { PublicListing } from './listing.ts';

const ACTIVITY = /서포터즈|기자단|홍보단|홍보대사|앰배서더|엠버서더|체험단|멘티\s*모집/i;
const EVENT = /이벤트|\bEVENT\b|댓글|구독|팔로우|인증|설문/i;
const CONTEST = /공모|경진|대회|경연|어워드|챌린지|해커톤/;
// 12/22: 「○○ 모집」인데 내는 작품·오디션이 아닌 것(바로알리미·모니터단·멘토·크루·동아리·기수 모집)은 공모전이 아니다(앱 dataQuality와 같은 규칙)
const RECRUIT = /모집/;
const SUBMIT = /콩쿠르|오디션|문학상|가요제|작품|원고|작가|전시|배우|가수|싱어송|공연|신춘문예|올림피아드|퍼레이드|참가자|슈퍼스타/;
const SCHOLAR = /장학생/;
// 오디션으로 뽑아도 장학생을 모집하는 글은 장학(§109, 12/28 빛의소리와 Dream Next가 공모전으로 들어와 장학 목록에 없었다)
const SCHOLAR_PICK = /장학생\s*(?:모집|선발)/;
// 「공모사업」은 기관이 돈을 받아 하는 사업 이름이지 낼 공모가 아니다(「사랑의 열매 공모사업 … 멘토 모집」, 12/22 웹 검수 r1)
const PROGRAM = /공모\s*사업/g;
const SUPPORT = /입주기업|참여기업|사업자/;
// 12/22 검수 r2: 모임·교육 과정·포럼·참여 프로그램은 내는 공모가 없으면 대외활동(원문 대조 5건 — 낙서장·MD실무프로젝트·인사HR 대외활동·건강전략 포럼·청년 프로그램)
const GATHERING = /모임|동아리|스터디|대외활동|포럼|세미나|컨퍼런스|콘퍼런스|특강|강연|워크숍|설명회|프로그램|실무\s*프로젝트|\d+\s*주\s*(?:과정|프로젝트)/;
// 모임 글에선 「작가·전시·참가자」가 활동 이름일 뿐이라 SUBMIT보다 좁게 — 내는 것(작품·원고·출품)·상금 대회(바운티)만 공모로 둔다
const GATHER_SUBMIT = /작품|원고|출품|오디션|신춘문예|바운티/i;
// 12/22 검수 r3: 교육 과정·국비 훈련·N주 실무 활동·리빙랩(지원 프로젝트 참여자) — 원문 대조 3건(올포영 KAT 50기·K-디지털트레이닝·지역밀착형 리빙랩)
const COURSE = /과정|내일배움|국비|교육생|부트캠프|K-?디지털|훈련생|수강생|스쿨|\d+\s*주\s*만에|실무\s*경험|지원\s*프로젝트|리빙랩/i;
// 단체·학교·기관에 돈을 주는 펀드·기금(아마존 커뮤니티 펀드 … 프로젝트 지원)은 지원사업
const FUND = /펀드|기금/;

/** 공모전 분류에 섞인 대외활동(서포터즈·기자단·이벤트)을 대외활동으로 */
export function refineCategory(category: Category, name: string): Category {
  if (category !== '공모전') return category;
  if (ACTIVITY.test(name)) return '대외활동';
  if (SCHOLAR_PICK.test(name) && !CONTEST.test(name)) return '장학';
  if (EVENT.test(name) && !CONTEST.test(name)) return '대외활동';
  if (FUND.test(name) && /지원/.test(name) && !CONTEST.test(name.replace(PROGRAM, ''))) return '지원사업';
  if ((GATHERING.test(name) || COURSE.test(name)) && !CONTEST.test(name.replace(PROGRAM, '')) && !GATHER_SUBMIT.test(name)) return '대외활동';
  if (RECRUIT.test(name) && !CONTEST.test(name.replace(PROGRAM, '')) && !SUBMIT.test(name)) return SCHOLAR.test(name) ? '장학' : SUPPORT.test(name) ? '지원사업' : '대외활동';
  return category;
}

const TITLE_DUE = /\(\s*~\s*(\d{1,2})\s*\/\s*(\d{1,2})/;
const DAY = 86_400_000;

/** 제목 「(~M/D…)」가 마감일보다 1~7일 이르면 제목 날짜, 아니면 마감일 그대로 */
export function titleDeadline(name: string, deadline: string): string {
  const m = TITLE_DUE.exec(name);
  if (!m) return deadline;
  const y = Number(deadline.slice(0, 4));
  const mm = Number(m[1]), dd = Number(m[2]);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return deadline;
  const at = (yy: number) => `${yy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
  const end = Date.parse(`${deadline}T00:00:00Z`);
  for (const cand of [at(y), at(y - 1)]) {
    const gap = (end - Date.parse(`${cand}T00:00:00Z`)) / DAY;
    if (gap >= 1 && gap <= 7) return cand;
  }
  return deadline;
}

const MEMO = /미열람|미확정|확인\s*필요|열람\s*필요|판독|목록\s*미노출/;   // 목록 미노출 = 온통청년 목록에 주최가 안 나온다는 우리 메모(12/25)
const CORP = /(?:^|[\s(])(?:사|재|주|유|합|社)\)$/;
/** SPEC §47 AC-233 — 주최 값에 섞인 내부 메모·깨진 괄호를 걷는다. 걷고 남는 게 메모면 null */
export function cleanOrganizer(o: string | null | undefined): string | null {
  if (!o) return null;
  let t = o.split(/\s+[—–]\s+/)[0].trim();
  if (MEMO.test(t)) return null;
  // 짝 없는 여는 괄호(말줄임으로 잘린 꼬리)부터 끝까지 뗀다
  const opens = [...t].reduce((a, ch, i) => (ch === '(' ? [...a, i] : ch === ')' && a.length ? a.slice(0, -1) : a), [] as number[]);
  if (opens.length) t = t.slice(0, opens[0]).trim();
  // 짝 없는 닫는 괄호는 법인 약칭(사)·재)·(주))이 아니면 뗀다
  let depth = 0, out = '';
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (ch === '(') depth++;
    if (ch === ')') { if (depth) depth--; else if (!CORP.test(t.slice(0, i + 1))) continue; }
    out += ch;
  }
  t = out.replace(/…$/, '').trim();
  return t.length >= 2 ? t : null;
}

// 주최 측 참가안내서 v4 p.4 전주 신청 마감. 행사일·시상일과 구분한다.
// https://file.aichallenge4all.or.kr/attachments/ai-creative/AI_창작대회_참가안내서_v4.pdf
// 다음 회차에 주소를 재사용하거나 마감이 정정되면 기존 교정을 적용하지 않는다.
function verifiedDeadline(url:string|undefined, reported:string):string {
  if (url === 'https://aichallenge4all.or.kr/competitions/ai-creative' && reported === '2026-12-31') return '2026-08-09';
  return reported;
}

export function refineListing<T extends Pick<PublicListing, 'name' | 'category' | 'deadline'> & { organizer?: string | null; url?:string }>(l: T): T {
  const category = refineCategory(l.category, l.name);
  const deadline = l.deadline ? titleDeadline(l.name, verifiedDeadline(l.url, l.deadline)) : l.deadline;
  const organizer = 'organizer' in l ? cleanOrganizer(l.organizer) : l.organizer;
  return category === l.category && deadline === l.deadline && organizer === l.organizer ? l : { ...l, category, deadline, organizer };
}

const GENERAL: readonly EligibilityTag[] = ['대학생', '청년', '누구나'];
/** 홈 마감 임박 = 대학생·청년·누구나 중 하나라도 낼 수 있는 공고 */
export const isGeneralAudience = (l: Pick<PublicListing, 'tags'>) => l.tags.some((t) => GENERAL.includes(t));
