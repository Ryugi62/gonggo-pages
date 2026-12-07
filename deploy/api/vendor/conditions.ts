// 조건 — 이용자가 넣은 값. 기기 밖으로 보내지 않는다.
export type Status = '대학생' | '졸업·취준' | '예비창업' | '기창업';
export type Field = '인문·사회' | '상경' | '이공' | '예체능' | '무관';
export type Goal = '상금' | '경력' | '창업 자금' | '해외';
export type Mode = '온라인만' | '대면 가능';

export interface Conditions {
  status: Status;
  /** 만 나이, 모르면 null */
  age: number | null;
  field: Field;
  goals: Goal[];
  /** 주당 쓸 수 있는 시간 */
  hoursPerWeek: number;
  /** 시도(서울·경남…), 모르면 null */
  region: string | null;
  mode: Mode;
  /** 직장인(재직 중) — status는 「졸업·취준」으로 두고 이 표시로 갈린다. 「미취업자 전용」 공고는 안 맞고 「재직자 전용」은 맞는다. 없으면 재직 중이 아님 */
  employed?: true;
}

export const STATUSES: Status[] = ['대학생', '졸업·취준', '예비창업', '기창업'];
export const FIELDS: Field[] = ['인문·사회', '상경', '이공', '예체능', '무관'];
export const GOALS: Goal[] = ['상금', '경력', '창업 자금', '해외'];
export const HOURS: { label: string; value: number }[] = [
  { label: '주 3시간 이하', value: 3 },
  { label: '주 4~10시간', value: 8 },
  { label: '주 10시간 넘게', value: 15 },
];
export const MODES: Mode[] = ['온라인만', '대면 가능'];
export const REGIONS = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];

/** 저장소에서 읽은 값을 조건으로 — 모양이 어긋나면 null(다시 묻는다) */
export function parseConditions(v: unknown): Conditions | null {
  if (!v || typeof v !== 'object') return null;
  const o = v as Record<string, unknown>;
  if (!STATUSES.includes(o.status as Status) || !FIELDS.includes(o.field as Field) || !MODES.includes(o.mode as Mode)) return null;
  if (!Array.isArray(o.goals) || !o.goals.length || !o.goals.every((g) => GOALS.includes(g as Goal))) return null;
  if (typeof o.hoursPerWeek !== 'number' || o.hoursPerWeek <= 0) return null;
  const age = typeof o.age === 'number' && o.age > 0 && o.age < 100 ? o.age : null;
  const region = typeof o.region === 'string' && REGIONS.includes(o.region) ? o.region : null;
  return { status: o.status as Status, age, field: o.field as Field, goals: o.goals as Goal[], hoursPerWeek: o.hoursPerWeek, region, mode: o.mode as Mode, ...(o.employed === true && o.status === '졸업·취준' ? { employed: true as const } : {}) };
}
