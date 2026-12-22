// SPEC §51 — 팀 매칭 화면의 순수 규칙. 서버(deploy/api/src/validate.mjs)와 같은 한도를 쓴다(시험으로 맞춤).
// 개인정보 최소: 닉네임·분야·수상·한 줄 소개·오픈채팅 링크만. 성별·학교·연락처·실명 칸은 없다.
export const TEAM_FIELDS = ['기획', '디자인', '개발', '영상', '마케팅', '발표', '데이터', '글쓰기'] as const;
export const REPORT_REASONS = ['스팸·광고', '부적절한 말', '사칭·허위', '기타'] as const;
export const TEAM_LIMITS = { nicknameMin: 2, nicknameMax: 12, bio: 60, awards: 3, awardTitle: 40, fields: 4, needFields: 4, recruitTitle: 30, ideaLine: 60, perDay: 20 } as const;

export function chatUrlOk(v: string): boolean {
  try {
    const u = new URL(v.trim());
    return u.protocol === 'https:' && u.hostname === 'open.kakao.com' && !u.search && !u.hash && !u.username && /^\/(o|me)\/[A-Za-z0-9_-]{3,40}$/.test(u.pathname);
  } catch { return false; }
}

export interface ProfileInput { nickname: string; fields: string[]; bio: string; chatUrl: string; consent: boolean }

/** 첫 번째 문제 문장(없으면 null) — 화면은 이 한 줄을 입력 아래에 보여 준다. */
export function profileProblem(p: ProfileInput): string | null {
  const n = [...p.nickname.trim()].length;
  if (n < TEAM_LIMITS.nicknameMin || n > TEAM_LIMITS.nicknameMax) return `닉네임은 ${TEAM_LIMITS.nicknameMin}~${TEAM_LIMITS.nicknameMax}자로 적어 주세요`;
  if (!p.fields.length) return '내 분야를 하나 이상 골라 주세요';
  if (p.fields.length > TEAM_LIMITS.fields) return `내 분야는 ${TEAM_LIMITS.fields}개까지 고를 수 있어요`;
  if ([...p.bio.trim()].length > TEAM_LIMITS.bio) return `한 줄 소개는 ${TEAM_LIMITS.bio}자까지 쓸 수 있어요`;
  if (!chatUrlOk(p.chatUrl)) return '오픈채팅 링크는 https://open.kakao.com/o/… 형식으로 붙여 넣어 주세요';
  if (!p.consent) return '수집 항목과 목적에 동의해 주세요';
  return null;
}

/** 요청 상태 한 줄 — 받은 요청(in)은 내가 답할 쪽, 보낸 요청(out)은 상대가 답할 쪽 */
const STATE_LABEL: Record<'in' | 'out', Record<string, string>> = {
  in: { expired: '모집이 마감됐어요', pending: '내 답을 기다려요', accepted: '수락했어요', declined: '거절했어요' },
  out: { expired: '모집이 마감됐어요', pending: '상대 답을 기다려요', accepted: '상대가 수락했어요', declined: '상대가 거절했어요' },
};
export const stateLabel = (s: string, box: 'in' | 'out'): string => STATE_LABEL[box][s] ?? s;

/** 후보 카드에 붙는 요청 상태 한 줄(없으면 null = 요청 버튼을 보인다) */
export function requestStateOnCard(s: string | null): string | null {
  if (!s) return null;
  if (s.startsWith('incoming-')) return '상대가 먼저 요청했어요';
  return s === 'pending' ? '요청했어요' : s === 'accepted' ? '상대가 수락했어요' : '거절됐어요';
}

/** 서버 문장이 있으면 그대로(이미 해요체 원인+해결), 없으면 상태 코드로 만든다 */
export function apiMessage(status: number, server?: string): string {
  if (server) return server;
  if (status === 0) return '연결이 끊겼어요. 인터넷 연결을 확인하고 다시 해 주세요';
  if (status === 429) return '요청이 많아요. 잠시 뒤에 다시 해 주세요';
  if (status === 401) return '이 기기 확인에 실패했어요. 페이지를 새로 열어 주세요';
  return '잠시 문제가 생겼어요. 조금 뒤에 다시 해 주세요';
}
