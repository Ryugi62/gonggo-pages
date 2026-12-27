// SPEC §98 AC-98-14 — 맥이 그 글을 닷새 안에 읽었나. 맥은 수, 토에 읽으니 가장 긴 사이가 나흘이다.
export const macRead = (day: string | undefined, today: string): boolean => {
  const gap = day ? (Date.parse(today) - Date.parse(day)) / 86_400_000 : NaN;
  return gap >= 0 && gap <= 5;
};
