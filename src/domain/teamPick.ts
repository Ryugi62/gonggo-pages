// SPEC §125 — 팀원 찾기에서 「팀으로 나갈 수 있는 대회」를 고르고 늘어놓는 규칙. 순수.
import type { PublicListing } from './listing.ts';

/** 원문이 팀으로 낼 수 있다고 적은 말. 부서 이름(운영팀)과 심사 글의 「팀워크」는 아니다 */
const SAYS_TEAM = new RegExp([
  '개인\\s*(?:또는|혹은|이나|및|,|·|/|or)\\s*(?:\\d+\\s*(?:인|명)\\s*(?:이하|이내|내외)?\\s*(?:의\\s*)?)?(?:팀|단체|그룹)', '(?<![가-힣])(?:팀|단체|그룹)\\s*(?:또는|혹은|이나|및|,|·|/)\\s*개인',
  '(?<![가-힣])팀\\s*(?:\\(|당|별|단위|으로|구성|을\\s*(?:구성|꾸려|이뤄|이루어))', '(?<![가-힣])팀\\s*(?:참가|참여|지원|신청|접수|응모)\\s*(?:도\\s*)?(?:가능|신청|접수)?',
  '\\d\\s*(?:인|명)\\s*(?:이하|이내|까지|내외)?\\s*(?:의|으로|이|을)?\\s*(?:한\\s*|1\\s*)?팀', '(?<![가-힣])팀원', '공동\\s*(?:응모|출품|참가|작업|창작)\\s*(?:도\\s*)?(?:가능|허용)',
  'teams?\\s+of\\s+(?:up\\s+to\\s+)?(?:\\d|two|three|four|five)', '\\d\\s*(?:-|–|to)\\s*\\d+\\s*(?:members|people|participants|students)', 'individual(?:ly|s)?\\s+or\\s+(?:in\\s+|as\\s+)?(?:a\\s+)?teams?', 'team\\s+size', 'solo\\s+or\\s+(?:in\\s+|as\\s+)?(?:a\\s+)?team', 'max(?:imum)?\\s+(?:team|of\\s+\\d+\\s+members)',
].join('|'), 'i');
/** 사람을 뽑거나 가르치는 글 — 팀으로 내는 대회가 아니다(검수 12/29: 인턴, 서포터즈) */
const NOT_CONTEST = /인턴|서포터[즈스]|기자단|앰[버배]서더|홍보대사|봉사|체험단|모니터(?:링)?단|평가단|자문단|참여단|크루|멤버십|동아리|캠프|교육생|수강생|부트캠프|아카데미|장학|채용|강사|멘토|위원\s*모집|단원|회원\s*모집|오디션|콩쿠르|콩쿨|작가\s*(?:공모|모집)|신인작가|전시\s*(?:지원|작가)|초대전|기획\s*공모$|OPEN\s*CALL|마라톤|퍼레이드|문학상|말하기\s*대회|올림피아드|internship|ambassador|fellowship/i;

/** 색 칸과 목록에 올리는 대회 — 공모전과 해커톤이고 원문에 팀 말이 있다 */
export const isTeamPick = (l: Pick<PublicListing, 'name' | 'category'>, text: string): boolean =>
  (l.category === '공모전' || l.category === '해커톤') && !NOT_CONTEST.test(l.name) && SAYS_TEAM.test(text);

export interface TeamEvent { slug: string; name: string; org: string; deadline: string | null; time: string | null; topic: number; prize: string | null; pick: boolean }

const DAY = 864e5;
export const daysTo = (day: string, today: string): number => Math.round((Date.parse(day) - Date.parse(today)) / DAY);
const korean = (s: string) => /[가-힣]/.test(s);

/** 우리말 공고 먼저, 7일 넘게 남은 것부터 마감 가까운 순. 급한 것과 상시는 그 뒤 */
export function pickOrder<T extends Pick<TeamEvent, 'name' | 'deadline'>>(rows: readonly T[], today: string): T[] {
  const rank = (l: T) => (korean(l.name) ? 0 : 10) + (l.deadline === null ? 2 : daysTo(l.deadline, today) > 7 ? 0 : 1);
  return [...rows].sort((a, b) => rank(a) - rank(b) || (a.deadline ?? '9').localeCompare(b.deadline ?? '9'));
}

/** 대회의 주제(core SHELF_TOPICS 번호) — 봉사, 교육처럼 대회가 아닌 주제는 색 칸과 주제 단추에 안 쓴다 */
export const CONTEST_TOPICS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 18];
/** 색 칸 n개 — 주제가 서로 다르게. 주제가 모자라면 앞에서부터 채운다 */
export function leadPicks<T extends Pick<TeamEvent, 'slug' | 'topic'>>(ordered: readonly T[], n: number): T[] {
  const out: T[] = [];
  for (const l of ordered) if (out.length < n && CONTEST_TOPICS.includes(l.topic) && !out.some((x) => x.topic === l.topic)) out.push(l);
  for (const l of ordered) if (out.length < n && !out.includes(l)) out.push(l);
  return out;
}
