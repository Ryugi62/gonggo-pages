// 찾기 목록 위치 복원 판정 — 순수(DOM을 모른다). 상세에서 뒤로 왔을 때 떠난 자리(±24px)로 닿을 때까지 다시 맞춘다(웹 10회차 r1: 1200 → 693).
/** want = 저장한 위치, got = 지금 위치. ±24 안이면 끝, 아니면 want로 다시 */
export function restoreSteps(want: number, got: number): { done: boolean; to: number | null } {
  if (want <= 0 || Math.abs(want - got) <= 24) return { done: true, to: null };
  return { done: false, to: want };
}
