// SPEC §82 — 원문이 일찍 닫힌 공고. 순수.
/** 기업마당 상세의 「조기마감 사유」 칸 → 근거 문장. 칸이 없으면 null(열린 글에는 칸 자체가 없다). 글 속의 「조기마감될 수 있음」은 읽지 않는다 */
export function closedEarly(url: string, html: string): string | null {
  if (!/^https?:\/\/www\.bizinfo\.go\.kr\//.test(url)) return null;
  const m = /<span class="s_title">\s*조기마감 사유\s*<\/span>\s*<div class="txt">([^<]*)/.exec(html);
  return m ? `조기마감 사유: ${m[1]!.replace(/\s+/g, ' ').trim() || '적힌 것 없음'}` : null;
}
/** 기업마당 목록 한 쪽에 실린 공고 번호 */
export const noticeIds = (html: string): string[] => [...new Set([...html.matchAll(/pblancId=(PBLN_\d+)" title="/g)].map((m) => m[1]!))];
