// SPEC §75 — 팀이 필요 없는 공고에서는 팀원 찾기를 뺀다. 확실할 때만, 애매하면 둔다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { teamlessKind } from '../src/domain/teamless.ts';
import { actionRows } from '../src/application/listingActions.ts';
import { notWritingSupport } from '@gonggokok/core';

// 화면과 같이 notWriting은 core 판정에서 받는다(12/25부터 임신·출산·돌봄 복지와 분류가 잘못 든 축하금은 core가 잡는다)
const kind = (name: string, category: string, text = '', o: { official?: boolean; notWriting?: boolean } = {}) =>
  teamlessKind({ name, category } as never, { text: `${name}\n${text}`, official: false, notWriting: notWritingSupport({ name, category, judging: text } as never, !!o.official), ...o });

describe('AC-75-1 종류 가르기', () => {
  it('장학은 늘', () => expect(kind('국가장학금 1차', '장학')).toBe('scholarship'));
  it('서류로만 받는 지원금: core 판정 그대로, 이름으로 보탠 것', () => {
    expect(kind('생계지원금', '지원사업', '', { notWriting: true })).toBe('paper');
    for (const n of ['[경남] 산청군 2027년 유기농업자재 지원사업', '대학생 천원의 아침밥 지원 사업', '충북행복결혼공제', '난임 부부 지원', '[대전] 대덕구 착한가격업소 신규 모집', '2027년 친환경 냉매사용기기 교체 지원사업']) expect(kind(n, '지원사업'), n).toBe('paper');
  });
  it('심사하는 지원은 이름이 같아도 둔다', () => {
    expect(kind('농기계 지원사업', '지원사업', '사업계획서를 평가합니다')).toBeNull();
    expect(kind('농기계 지원사업', '지원사업', '', { official: true })).toBeNull();
    expect(kind('초기창업패키지', '지원사업')).toBeNull();
  });
  it('오디션: 창업 오디션과 팀 지원을 받는 오디션은 둔다', () => {
    expect(kind('이담엔터테인먼트 오디션', '공모전')).toBe('audition');
    expect(kind('2027 BATCH 공개 오디션 예비 창업자 모집', '공모전')).toBeNull();
    expect(kind('2026 KMOONFND 오디션', '공모전', '개인 또는 팀 지원 가능')).toBeNull();
  });
  it('오디션: 단체, 듀엣, 밴드도 받으면 두고, 그룹을 뽑거나 듀엣이 안 되면 뺀다', () => {
    for (const t of ['단체 오디션: 보컬, 랩, 밴드, 댄스 크루 / 동아리 등의 대표자가 지원', '## 모집부문\n솔로, 듀엣, 그룹 (보컬, 싱어송라이터)', '오디션 통과뒤 공연은, 솔로는 대체로 수요일, 밴드는 목요일에 공연하게 됩니다.']) expect(kind('어떤 오디션', '공모전', t), t).toBeNull();
    for (const t of ['걸그룹 (Girl Group)', '팀이나 듀엣 지원 불가 (개인별 참여)', '타악기: 팀파니, 하프']) expect(kind('어떤 오디션', '공모전', t), t).toBe('audition');
  });
  it('서류 지원금: 공모전이나 대외활동으로 들어온 것도 이름이 분명하면', () => {
    for (const n of ['2026년 건설노동자 새가족(출산) 축하지원금', '결혼·출산가정 대출이자 지원', '청년층 학자금 대출자 상환부담 완화']) expect(kind(n, '대외활동'), n).toBe('paper');
    for (const n of ['근로·자녀장려금 숏폼 영상 공모전', '학자금 대출 수기 공모전', '청년 창업부트캠프 2기 · 지원금 100만원']) expect(kind(n, '공모전'), n).toBeNull();
  });
  it('개인만: 해외 대회가 적는 꼴', () => {
    for (const t of ['Participation: Individual (Solo)', 'The players must be solo', 'Team Size : Individual Participation', 'Team Size: individual (one Participant per Registration)', 'Team Size: Individual (1 vs 1)', 'Team Size: Solo', 'Team Size: 1\nSo, Gear Up', 'Team Size :1', 'Team Size: Single-person participation', 'This is a solo event, open to students', 'This is a solo-only hackathon.', 'It’s an individual competition featuring 45 questions', 'This will be an offline event (Solo Participation).', 'the flagship solo product-building challenge by EduLinkUp', 'Participation Format: Individual participation (solo entry).', 'All participants will compete individually on the Codeforces platform.']) expect(kind('Some Contest', '해커톤', t), t).toBe('solo');
    for (const t of ['Team Size: Individual or teams of up to 2 members', 'Team Size: individual participation or teams of up to 2 members', 'Team size: 1 member. Inter-college teams are permitted', 'Team size: 1–4 members', 'Team size: 1 to 4 members. Solo participation allowed', 'Team Size:1 - 4 members', 'Participants will compete individually or in teams', 'Solo participation is allowed', 'Contestants can work solo or in teams', 'no solo entries', 'Individual participation', 'Solo participation — no teammate required']) expect(kind('Some Contest', '해커톤', t), t).toBeNull();
  });
  it('개인만: 원문에 적혀 있을 때', () => {
    for (const t of ['개인 지원만 가능하며, 팀 단위 지원은 불가', '팀 단위 지원 불가', '개인 참가만 가능 (단체 신청 불가)', '공동 창작 작품은 받지 않습니다', '단독 집필: 공동창작 불가', 'Individual participation only.', 'Participation is individual; team entries are not permitted', 'Individual participation (no teams)', 'Participation: Individual only', 'Individual (Solo Participation only)']) expect(kind('어떤 공모전', '공모전', t), t).toBe('solo');
  });
  it('팀도 된다는 말이 같이 있거나, 말이 없거나, 다른 뜻이면 둔다', () => {
    for (const t of ['', '사진: 개인 참가만 가능\n영상: 개인 또는 팀', '개인 참가 불가, 팀으로만', 'Teams of 2 allowed. Specialization teams are not allowed', '두 개 이상의 팀에 소속되어 참가할 수 없습니다. 팀원 자격', '상금은 팀 기준', 'inter-specialization teams are not allowed', 'inter-college teams are not allowed', '타 대학 연합팀 불가', 'Individual participation']) expect(kind('어떤 공모전', '공모전', t), t).toBeNull();
  });
});

describe('AC-75-2 할 일 줄', () => {
  const kinds = (o: object) => actionRows({ slug: 'a', team: true, gate: null, teamless: false, ...o }).map((r) => r.kind);
  it('맞지 않는 공고는 팀원과 후보 줄을 빼고 요건 검토는 그대로', () => {
    expect(kinds({})).toEqual(['board', 'team']);
    expect(kinds({ teamless: true })).toEqual([]);
    expect(kinds({ teamless: true, gate: 'not_writing' })).toEqual(['review']);
  });
  it('심사 4가지는 서류로만 받는 지원금에서만 뺀다', () => {
    expect(readFileSync('src/pages/g/[slug].astro', 'utf8')).toContain("readCard && teamless !== 'paper'");
  });
});
