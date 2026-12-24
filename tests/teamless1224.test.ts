// SPEC §75 — 팀이 필요 없는 공고에서는 팀원 찾기를 뺀다. 확실할 때만, 애매하면 둔다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { teamlessKind } from '../src/domain/teamless.ts';
import { actionRows } from '../src/application/listingActions.ts';

const kind = (name: string, category: string, text = '', o: { official?: boolean; notWriting?: boolean } = {}) =>
  teamlessKind({ name, category } as never, { text: `${name}\n${text}`, official: false, notWriting: false, ...o });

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
