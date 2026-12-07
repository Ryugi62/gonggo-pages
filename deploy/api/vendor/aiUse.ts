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
export const AI_DETAIL_UNSTATED = 'AI 규정 없음 · 원문에서 확인';
export const aiBadgeAll = (raw: string, detail = false): { label: string; color: 'green' | 'red' | 'elephant' } => {
  const v = badgeOf(raw).verdict;
  return { label: v === 'UNSTATED' && detail ? AI_DETAIL_UNSTATED : AI_LABEL[v], color: v === 'ALLOWED' ? 'green' : v === 'FORBIDDEN' ? 'red' : 'elephant' };
};

/** 초안은 AI 사용이 금지된 공고에서만 막는다 — 허용·규정 없음은 만든다(규정 없음에서 막으면 거의 모든 공고가 막힌다). */
export const draftAllowed = (l: Pick<Listing, 'aiUse'>): boolean => badgeOf(l.aiUse).verdict !== 'FORBIDDEN';
