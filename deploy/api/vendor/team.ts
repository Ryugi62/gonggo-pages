// 팀 모집·후보 — 모집자가 필요 분야를 고르고, 그 분야 수상(증빙 > 자기기재)·분야 일치로 후보 순위.
// 성별·정확한 학교·연락처는 칸이 없다(기획안 v5 「지키는 선」). 채팅은 수락 뒤에만(화면 단계).
export interface TeamRecruit {
  needFields: string[];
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
}
export interface RankedCandidate {
  candidate: TeamCandidate;
  score: number;
  why: string[];
}

export function rankCandidates(r: TeamRecruit, cands: TeamCandidate[]): RankedCandidate[] {
  const out: RankedCandidate[] = [];
  for (const c of cands) {
    const fieldHit = c.fields.filter((f) => r.needFields.includes(f));
    if (!fieldHit.length) continue;
    const verified = c.awards.filter((a) => a.verified && r.needFields.includes(a.field));
    const self = c.awards.filter((a) => !a.verified && r.needFields.includes(a.field));
    const why = [`필요 분야 일치: ${fieldHit.join('·')}`];
    if (verified.length) why.push(`증빙된 수상 ${verified.length}건`);
    if (self.length) why.push(`자기기재 수상 ${self.length}건`);
    out.push({ candidate: c, score: verified.length * 10 + self.length * 3 + fieldHit.length, why });
  }
  return out.sort((a, b) => b.score - a.score || (a.candidate.id < b.candidate.id ? -1 : 1));
}
