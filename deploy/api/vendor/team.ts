// 팀 모집·후보 — 모집자가 필요 분야를 고르고, 그 분야 수상(증빙 > 자기기재)·분야 일치로 후보 순위.
// 빈칸 2(12/02 오민성 02:31~04:25): 대면/온라인·활동 광역 지역·학년·팀 성비 선호는 **전부 선택 칸**이고,
// 수상 순위를 바꾸지 않는다 — 같은 점수 안에서만 앞당긴다. 본인 성별은 동의(genderPublic)했을 때만 저장·표시.
// 정확한 학교·연락처는 칸이 없다(기획안 v5 「지키는 선」). 채팅은 수락 뒤에만(화면 단계).
import { REGIONS } from './conditions.ts';
import { daysLeft } from './listing.ts';

export const MEET_MODES = ['대면', '온라인', '둘 다'] as const;
export const MIX_PREFS = ['상관없음', '같은 성별', '섞어서'] as const;
export const GRADES = ['1학년', '2학년', '3학년', '4학년', '졸업'] as const;
export const GENDERS = ['여', '남'] as const;
export type MeetMode = (typeof MEET_MODES)[number];
export type MixPref = (typeof MIX_PREFS)[number];
export type Grade = (typeof GRADES)[number];
export type Gender = (typeof GENDERS)[number];

/** 성별 공개 동의 문구 — 기본 비공개, 켜야만 저장 */
export const GENDER_CONSENT = '성별은 선택이에요. 켜면 팀 성비 선호를 고른 상대에게만 보이고, 끄면 바로 지워요.';
/** 선택 칸 안내 */
export const PREFS_NOTE = '모두 선택이에요. 고르면 같은 수상 경력 안에서 조건이 맞는 사람을 먼저 보여 줘요.';

export interface MatchPrefs {
  meet: MeetMode | null;
  /** 활동 광역 지역(시·도 17개) */
  region: string | null;
  grade: Grade | null;
  mix: MixPref | null;
  /** 본인 성별 — genderPublic이 true일 때만 값이 있다 */
  gender: Gender | null;
  genderPublic: boolean;
}

export interface TeamRecruit {
  needFields: string[];
  /** 모집자 조건(선택) */
  prefs?: MatchPrefs;
  /** 「이 공모전에 낼 내 아이디어 한 줄」(선택, 빈칸 3) */
  ideaLine?: string | null;
}
export interface Award {
  field: string;
  title: string;
  /** 증빙 확인됨 = true, 자기기재 = false */
  verified: boolean;
}
export interface TeamCandidate {
  id: string;
  fields: string[];
  awards: Award[];
  prefs?: MatchPrefs;
}
export interface RankedCandidate {
  candidate: TeamCandidate;
  score: number;
  why: string[];
}

const pick = <T extends string>(xs: readonly T[], v: unknown): T | null => (xs.includes(v as T) ? (v as T) : null);

/** 저장소·입력에서 읽은 조건 — 어긋난 값은 null, 성별은 동의 없으면 버린다 */
export function parseMatchPrefs(v: unknown): MatchPrefs {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const genderPublic = o.genderPublic === true;
  return {
    meet: pick(MEET_MODES, o.meet),
    region: typeof o.region === 'string' && REGIONS.includes(o.region) ? o.region : null,
    grade: pick(GRADES, o.grade),
    mix: pick(MIX_PREFS, o.mix),
    gender: genderPublic ? pick(GENDERS, o.gender) : null,
    genderPublic: genderPublic && pick(GENDERS, o.gender) !== null,
  };
}

/** 카드에 보일 조건 칩 — 비공개 성별은 나오지 않는다 */
export function publicPrefs(p: MatchPrefs | undefined): string[] {
  if (!p) return [];
  const out: string[] = [];
  if (p.meet) out.push(p.meet);
  if (p.region) out.push(p.region);
  if (p.grade) out.push(p.grade);
  if (p.mix && p.mix !== '상관없음') out.push(`성비 ${p.mix}`);
  if (p.genderPublic && p.gender) out.push(p.gender);
  return out;
}

/** 조건 맞음(같은 수상 점수 안에서만 쓰는 보조 점수)과 그 이유 */
function prefFit(me: MatchPrefs | undefined, them: MatchPrefs | undefined): { fit: number; why: string[] } {
  if (!me || !them) return { fit: 0, why: [] };
  let fit = 0;
  const why: string[] = [];
  if (me.meet && them.meet && (me.meet === them.meet || me.meet === '둘 다' || them.meet === '둘 다')) { fit++; why.push(`${them.meet === '둘 다' ? me.meet : them.meet} 가능`); }
  if (me.region && them.region === me.region) { fit++; why.push(`같은 지역(${me.region})`); }
  if (me.grade && them.grade === me.grade) { fit++; why.push(`같은 학년(${me.grade})`); }
  if (me.mix && me.mix !== '상관없음' && me.genderPublic && me.gender && them.genderPublic && them.gender) {
    const same = me.gender === them.gender;
    if ((me.mix === '같은 성별' && same) || (me.mix === '섞어서' && !same)) { fit++; why.push('성비 선호에 맞음'); }
  }
  return { fit, why };
}

export function rankCandidates(r: TeamRecruit, cands: TeamCandidate[]): RankedCandidate[] {
  const out: (RankedCandidate & { fit: number })[] = [];
  for (const c of cands) {
    const fieldHit = c.fields.filter((f) => r.needFields.includes(f));
    if (!fieldHit.length) continue;
    const verified = c.awards.filter((a) => a.verified && r.needFields.includes(a.field));
    const self = c.awards.filter((a) => !a.verified && r.needFields.includes(a.field));
    const why = [`필요 분야 일치: ${fieldHit.join('·')}`];
    if (verified.length) why.push(`증빙된 수상 ${verified.length}건`);
    if (self.length) why.push(`자기기재 수상 ${self.length}건`);
    const p = prefFit(r.prefs, c.prefs);
    why.push(...p.why);
    out.push({ candidate: c, score: verified.length * 10 + self.length * 3 + fieldHit.length, why, fit: p.fit });
  }
  return out
    .sort((a, b) => b.score - a.score || b.fit - a.fit || (a.candidate.id < b.candidate.id ? -1 : 1))
    .map(({ fit: _f, ...x }) => x);
}

export const IDEA_LINE_MAX = 60;
/** 아이디어 한 줄 질문 문구 */
export const IDEA_LINE_LABEL = '이 공모전에 낼 내 아이디어 한 줄 (선택)';
/** 아이디어 한 줄 — 비워도 된다. 문제 있으면 문장, 없으면 null */
export function ideaLineProblem(v: string): string | null {
  return [...v.trim()].length > IDEA_LINE_MAX ? `아이디어 한 줄은 ${IDEA_LINE_MAX}자까지 쓸 수 있어요` : null;
}

export interface TeamCardInput {
  listingName: string;
  listingUrl: string;
  deadline: string | null;
  today: string;
  frameUrl: string;
  ideaLine?: string | null;
  roles: { nickname: string; fields: string[] }[];
}

/** 수락 뒤 「지금까지 정한 것 정리」 — 복사·공유용 팀 카드(빈칸 4). 연락처는 넣지 않는다. */
export function toTeamCard(i: TeamCardInput): string {
  const d = i.deadline ? daysLeft({ rolling: false, deadline: i.deadline }, i.today) : null;
  return [
    `[공고콕 팀 카드] ${i.listingName}`,
    `마감: ${i.deadline ? `${i.deadline}${d !== null ? ` (${d === 0 ? 'D-day' : `D-${d}`})` : ''}` : '상시 — 원문에서 확인'}`,
    ...(i.ideaLine?.trim() ? [`아이디어: ${i.ideaLine.trim()}`] : []),
    '역할:',
    ...i.roles.map((r) => `- ${r.nickname} — ${r.fields.join('·') || '역할 정하기'}`),
    `공고 원문: ${i.listingUrl}`,
    `준비 틀: ${i.frameUrl}`,
  ].join('\n');
}
