import { describe, it, expect } from 'vitest';
import { aiAllowQuote, aiBanSentence, duplicateQuote, soloQuote } from '../src/domain/bodyClause.ts';
import { clauseLines, readClauseQuotes } from '../src/adapters/bodyStore.ts';
import { clauseCollections, withBodyAi } from '../src/domain/clausePreview.ts';
import { aiOkList } from '../src/application/aiOkList.ts';
import { soloList } from '../src/application/soloList.ts';
import type { PublicListing } from '../src/domain/listing.ts';

// §128 — 자동 수집 공고는 조항 칸(clauses)이 비어 있다. 아래 문장은 모두 12/29에 열려 있던 공고의 원문
const L = (slug: string, o: Partial<PublicListing> = {}): PublicListing => ({
  slug, name: slug, category: '공모전', kind: '공모', deadline: '2027-01-10', deadlineTime: null, rolling: false, url: `https://e.org/${slug}`,
  organizer: null, prize: null, eligibilityQuote: null, tags: [], constraints: {} as any, clauses: [], aiUse: 'UNSTATED', ...o,
});

describe('AI 허용 문장', () => {
  it.each([
    'AI 사용 가능.', 'AI로 만든 코드와 영상도 가능합니다.', '제출 자료의 작성 및 편집 과정에서 AI 도구를 활용하셔도 됩니다.', '직접 촬영·편집 또는 AI 활용 가능', '인터넷 검색과 ChatGPT 등 AI 도구 사용 가능', '생성형 AI를 제작 과정의 일부 또는 전체에 활용 가능',
    '이미지 생성 AI와 영상 생성 및 편집 AI, 음성 합성 등 AI 활용이 가능하며, 출품 시 활용 여부와 내역을 기재합니다.',
    '생성형 AI가 직접 또는 실질적으로 생성한 캐릭터 이미지도 최종 출품작으로 제출할 수 있습니다.',
    'Generative AI tools and external public libraries are permitted.', 'Participants may use Excel, Python, Power BI, Tableau or any other suitable AI tools for dataset analysis.',
  ])('읽는다: %s', (s) => expect(aiAllowQuote(['## 유의사항', s])).toBe(s));
  it.each([
    'No external assistance, textbooks, search engines, or AI tools are permitted during the quiz.', 'No external help or AI assistance is allowed.',
    '생성형 AI로 제작한 이미지 및 영상은 출품 불가(일반 디자인·영상 편집 프로그램 사용 가능)', '영상 제작 경험 및 AI 활용 능력에 관계없이 참여 가능',
    '곰이지패스는 콘텐츠 편집, 녹화, 재생까지 한 번에 사용 가능한 AI 콘텐츠 이용권입니다.', '상업적 이용 권한이 있는 AI 유료 플랜으로 만든 곡만 가능',
    '생성형 AI를 활용한 연구방법 교육과 안동 지역 현장조사를 경험할 수 있는 연구캠프',
  ])('안 읽는다: %s', (s) => expect(aiAllowQuote([s])).toBeNull());
  it('다른 문장에서 막으면 허용으로 적지 않는다', () =>
    expect(aiAllowQuote(['생성형 AI는 창작 과정에서의 보조 수단으로 활용 가능하며', 'AI가 생성한 결과물을 그대로 사용하는 방식의 활용은 허용되지 않습니다.'])).toBeNull());
});

describe('중복 문장', () => {
  it.each([
    ['다른 장학금과 중복수혜 가능', 'ALLOW'], ['다른 음악 장학금과 중복으로 받을 수 있음', 'ALLOW'], ['기존 공모전·영화제 출품작 및 수상작도 출품 가능', 'ALLOW'],
    ['두 부문 중복 참여 및 복수 작품 출품 가능(개수 제한 없음)', 'ALLOW'],
    ['타 기관 장학금 수혜 중인 경우에도 중복 지원 및 수혜 가능 (단, 소속 대학 또는 타 장학기관의 중복 수혜 제한 기준 별도 확인 요망)', 'ALLOW'],
    ['타 공모전 수상작은 지원 불가', 'LIMIT'], ['다른 장학금과 중복해서 받을 수 없음', 'LIMIT'], ['국가장학금과 중복수혜 가능, 기업 장학금과는 불가', 'LIMIT'], ['중복 수상은 없습니다.', 'LIMIT'],
  ])('%s → %s', (s, v) => expect(duplicateQuote([s])).toMatchObject({ stance: v, quote: s }));
  it.each(['부문별 중복 수상 가능', '중복 접수 방지 및 응답 수정을 위해 구글 로그인 필요', '희망 직무 선택 및 중복 수강이 가능합니다.', '1차·2차 예선 및 본선곡 중복 불가',
    '동일 작품의 중복 제출은 허용되지 않습니다.', '다른 대회에서 수상한 작품도 참가할 수 있으나, 본', '연령, 수상 이력 등에 제한 없이 누구나 응모 가능'])('안 읽는다: %s', (s) => expect(duplicateQuote([s])).toBeNull());
});

describe('혼자 내도 되는 문장', () => {
  it.each(['개인 또는 최대 3인 이하 팀.', '개인 혹은 팀(3인 이하)로 참가 가능하며, 지역제한 없음', 'Participation Type: Individual.', 'Team size: 1–3 members.', 'Individuals or teams of 2–4 members'])('읽는다: %s', (s) => expect(soloQuote([s])).toBe(s));
  it.each(['Individual participation is not allowed.', '1인 1건 응모 가능', '개인 SNS 업로드 후 신청서 제출', 'Team Size: 3–4 members.', '개인 또는 팀 단위 시상', '(Solo entries and teams of fewer than 3 members are not eligible.)', '개인: 약 32평 규모 전시장'])('안 읽는다: %s', (s) => expect(soloQuote([s])).toBeNull());
});

describe('AC-128 조항 칸이 빈 공고도 모음에 나온다', () => {
  const body: Record<string, string[]> = { ok: ['이미지 생성 AI 등 AI 활용이 가능하며, 활용 내역을 기재합니다.'], ban2: ['ChatGPT 등 AI를 활용하지 않고 본인의 경험을 직접 작성해 주세요.'], dup: ['다른 장학금과 중복수혜 가능'], solo: ['개인 또는 팀'] };
  const lines = (u: string) => body[u.split('/').pop()!] ?? [];
  const ls = [L('ok'), L('ban', { aiUse: 'FORBIDDEN' }), L('ban2', { aiUse: 'FORBIDDEN' }), L('polish', { aiUse: 'FORBIDDEN' }), L('dup'), L('solo')].map((l) => withBodyAi(l, lines(l.url)));
  const ban: Record<string, string> = { ban: 'AI 제작 작품은 응모할 수 없습니다.', polish: '생성형 AI는 맞춤법·문장 다듬기 등 보조적 활용만 가능하며 내용 구성은 본인 직접 작성 필수' };
  it('허용·금지·중복', () => {
    const k = clauseCollections(ls, { ban: (s) => ban[s], body: lines });
    expect(k.ai.allowed.map((x) => x.listing.slug)).toEqual(['ok']);
    expect(k.ai.forbidden.map((x) => [x.listing.slug, x.quote])).toEqual([['ban', ban.ban], ['ban2', body.ban2![0]]]);
    expect(k.duplicate.allow.map((x) => x.listing.slug)).toEqual(['dup']);
  });
  it('글머리 기호는 떼고 싣는다', () =>
    expect(clauseCollections(ls, { ban: () => '&bull; Use of AI tools strictly prohibited.', body: lines }).ai.forbidden[0]!.quote).toBe('Use of AI tools strictly prohibited.'));
  it('마감 임박 허용과 혼자, 해가 바뀌어도 그 달을 읽는다', () => {
    expect(aiOkList(ls, '2027-01-01').map((x) => x.listing.slug)).toEqual(['ok']);
    expect(soloList(ls, '2027-01-01', lines).map((x) => x.listing.slug)).toEqual(['solo']);
  });
  it('이미 금지인 공고는 허용으로 바뀌지 않는다', () => expect(withBodyAi(L('x', { aiUse: 'FORBIDDEN' }), ['AI 사용 가능.']).aiUse).toBe('FORBIDDEN'));
});

describe('AC-128-6 줄여 옮긴 문장은 원래 문장으로', () => {
  it.each(readClauseQuotes())('$said', (r) => {
    const got = clauseLines(new Map([[r.url, { url: r.url, lines: ['앞줄', r.said], at: '' }]]))(r.url);
    expect(got).toEqual(r.quote ? ['앞줄', r.quote] : ['앞줄']);
    // 에몬스 주최 문장에는 ‘중복’이 없어 기존 규칙으로는 모음에서 빠진다.
    if (r.url === 'https://linkareer.com/activity/366054') {
      expect(r.quote).toBe('에몬스 장학금은 타 기관의 장학금을 수혜 중인 경우에도 지원 및 수혜가 가능합니다.');
      expect(duplicateQuote(got)).toBeNull();
      expect(clauseCollections([L('emons')], { ban: () => undefined, body: () => got }).duplicate).toEqual({allow: [], limit: []});
      return;
    }
    if (r.quote) expect(aiAllowQuote([r.quote]) ?? aiBanSentence([r.quote]) ?? duplicateQuote([r.quote])?.quote).toBe(r.quote);
  });
});
