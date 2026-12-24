import { describe, it, expect } from 'vitest';
import { whoLineOf, detailBodyBlocks, splitBody, trimPage, bodyRows, LEAD_ROWS, isEnglishBody, englishIntro } from '../src/application/detailBody.ts';

// SPEC §64 연결 — 상세 한 건의 자료(kit·prep)에서 고유 본문 블록을 만든다. 원문 부분 문자열만.
const quote = '창업 초기 청년 수산업 경영인의 안정적인 어촌 정착을 지원하는 사업입니다. 심사: 사업성 30점, 지속가능성 70점';
describe('detailBodyBlocks', () => {
  it('kit 요약·심사 기준·prep 제출물이 있으면 블록이 요약→심사→준비물 순서로 나온다', () => {
    const b = detailBodyBlocks({ quote: '지원 자격: 청년 수산업 경영인', kit: { purposeQuote: '창업 초기 청년 수산업 경영인의 안정적인 어촌 정착을 지원하는 사업입니다.', criteriaQuote: '사업성 30점, 지속가능성 70점', judgesQuote: null }, prep: { judging: null, deliverable: null } });
    expect(b.map((x) => x.kind)).toEqual(['summary', 'criteria']);
  });
  it('자료가 없으면 빈 배열(블록 0)', () => {
    expect(detailBodyBlocks({ quote, kit: undefined, prep: undefined })).toEqual([]);
  });
  it('자격 인용으로 이미 보이는 문장은 다시 싣지 않는다(중복 본문은 고유 본문이 아니다)', () => {
    const b = detailBodyBlocks({ quote, kit: { purposeQuote: '창업 초기 청년 수산업 경영인의 안정적인 어촌 정착을 지원하는 사업입니다. 심사: 사업성 30점, 지속가능성 70점', criteriaQuote: null, judgesQuote: null }, prep: undefined });
    expect(b).toEqual([]);
  });
  it('준비물 칸(제출물)은 prep.deliverable에서 나온다', () => {
    const b = detailBodyBlocks({ quote: null, kit: undefined, prep: { judging: null, deliverable: '온라인 신청 폼(구글폼)에 참가 서류' } });
    expect(b).toEqual([{ kind: 'prep', lines: ['온라인 신청 폼(구글폼)에 참가 서류'] }]);
  });
});

describe('splitBody (SPEC §66)', () => {
  const l = (i: number) => `${i}번째 줄은 이 공고에만 있는 내용을 담고 있어서 화면에서 두 줄 높이로 보여요`; // 두 줄 높이
  const isHead = (x: string) => x.startsWith('## ');
  it('보이는 높이로 접는다 — 여섯 줄 안팎, 두 줄만 남으면 접지 않는다', () => {
    const r = splitBody([1, 2, 3, 4, 5, 6].map(l), null);
    expect(r.lead).toEqual([1, 2, 3].map(l)); expect(r.rest).toEqual([4, 5, 6].map(l));
    expect(bodyRows(r.lead)).toBeLessThanOrEqual(LEAD_ROWS);
    expect(splitBody([1, 2, 3, 4].map(l), null).rest).toEqual([]);
  });
  it('미리보기는 이름표로 끝나지 않는다', () => {
    const r = splitBody([l(1), l(2), '짧은 소개 한 줄이에요', '## 시상 내역', l(3), l(4), l(5)], null);
    expect(isHead(r.lead.at(-1)!)).toBe(false); expect(r.rest[0]).toBe('## 시상 내역');
  });
  it('무슨 공고인지(주제) → 혜택 → 자격 순서로 절을 옮기고, 절 안의 순서는 그대로', () => {
    const r = splitBody(['## 참가 자격', l(1), '## 시상 내역', '대상 300만원', '## 공모 주제', l(2)], null);
    expect([...r.lead, ...r.rest]).toEqual(['## 공모 주제', l(2), '## 시상 내역', '대상 300만원', '## 참가 자격', l(1)]);
  });
  it('영어 공고도 무슨 대회인지(The Challenge)가 상금보다 먼저', () => {
    const r = splitBody(['## The Prize', l(1), '## The Challenge', l(2)], null);
    expect(r.lead[0]).toBe('## The Challenge');
  });
  it('법 조항·자격 줄보다 지원 내용과 금액이 먼저', () => {
    const law = '「물산업 진흥에 관한 법률」 제2조제2호에 따른 물산업을 영위하는 기업', pay = '인증 소요 비용 지원', max = '기업 당 최대 6백만 원';
    const r = splitBody([l(1), law, pay, max], null);
    expect([...r.lead, ...r.rest]).toEqual([l(1), max, pay, law]);
    expect(r.lead).toContain(max);
  });
  it('첫 문단이 길면 문장이 끝난 자리에서 나누고 글은 잃지 않는다', () => {
    const s = Array.from({ length: 8 }, (_, i) => `${i}번째 문장은 서른 글자쯤 되는 길이로 적은 설명입니다.`).join(' ');
    const r = splitBody([s], null);
    expect(bodyRows(r.lead)).toBeLessThanOrEqual(LEAD_ROWS); expect([...r.lead, ...r.rest].join(' ')).toBe(s);
  });
  it('자격 칸에 이미 있는 줄은 되풀이하지 않고, 비게 된 이름표도 뺀다', () => {
    expect(splitBody([l(1), l(2)], `지원 자격: ${l(1)}`).lead).toEqual([l(2)]);
    expect(splitBody(['## 참가 자격', l(1), '## 공모 주제', l(2)], l(1)).lead).toEqual(['## 공모 주제', l(2)]);
  });
  it('자격 칸과 일부만 겹치는 자격 묶음은 통째로 「누가 낼 수 있나요?」에 넘긴다 — 첫 답만 빠지지 않는다(유스스타 · ADOR)', () => {
    const r = splitBody(['## 참가 자격', l(1), '성별 : 남자', '## 공모 주제', l(2)], l(1));
    expect(r.who).toEqual([l(1), '성별 : 남자']); expect([...r.lead, ...r.rest]).toEqual(['## 공모 주제', l(2)]);
    expect(splitBody(['## 참가 자격', l(1), '4인 이내', '## 공모 주제', l(2)], `${l(1)} 4인 이내`).who).toBeNull();
  });
  it('되도록 이름표 묶음이 끝나는 곳에서 접는다', () => {
    const r = splitBody(['## 공모 주제', l(1), '## 시상 내역', '대상 300만원', '우수상 100만원', '장려상 50만원', '특별상 10만원', '## 유의 사항', l(2), l(3)], null);
    expect(r.lead).toEqual(['## 공모 주제', l(1)]); expect(r.rest[0]).toBe('## 시상 내역');
  });
  it('「:」로 끝나는 줄에서 접지 않는다', () => {
    const r = splitBody([l(1), l(2), '제출할 것:', l(3), l(4), l(5)], null);
    expect(r.lead.at(-1)).not.toBe('제출할 것:');
  });
  it('한글이 없는 글을 가린다', () => { expect(isEnglishBody(['Teams of 3'])).toBe(true); expect(isEnglishBody(['Teams', '팀'])).toBe(false); expect(isEnglishBody([])).toBe(false); });
});
describe('깨진 인용 (12/22 r1·r3)', () => {
  const one = (criteriaQuote: string) => detailBodyBlocks({ quote: null, kit: { criteriaQuote } });
  it('문장 중간에서 시작하거나 괄호가 깨졌거나 포털 글이 섞인 인용은 싣지 않는다', () => {
    expect(one('에 미달할 경우 수상작이 없을 수 있음')).toEqual([]);
    expect(one('포트폴리오 가치 극대화에 없음)')).toEqual([]);
    expect(one('창의성 30점 본 게시물은 [콘테스트코리아 출처 표기] 시')).toEqual([]);
    expect(one('1) 창의성 30점 2) 완성도(실현 가능성) 70점')).toHaveLength(1);
  });
});

describe('trimPage (SPEC §66)', () => {
  it('보이는 공고 내용을 덜기 전에 비슷한 대회 끝 줄부터(셋은 남김, 12/24 r1)', () => {
    const li = (n: number) => `<li data-row-deadline="2027-01-0${n}"><a class="row">대회 ${n} 이름이 꽤 길어요</a></li>`;
    const page = `<h2 id="body-h">어떤</h2><p class="sub">첫 줄</p><h3>일정</h3><p class="sub">1월 23일 성결대학교</p><p class="small body-src">일부</p><ul class="rel rows" data-rows="rel">${[1, 2, 3, 4, 5].map(li).join('')}</ul>`;
    const out = trimPage(page, new TextEncoder().encode(page).length - 10);
    expect(out).toContain('1월 23일 성결대학교');
    expect(out).toContain('대회 4');
    expect(out).not.toContain('대회 5');
    const tight = trimPage(page, new TextEncoder().encode(page).length - 3 * li(5).length);
    expect((tight.match(/<li /g) ?? []).length).toBe(3);
  });
  it('글을 덜기 전에 접은 칸의 한 줄 묶음부터 푼다(12/24 r1)', () => {
    const fold = `<details class="fold body-more"><summary>더</summary><p class="sub">접수 <span class="nb">1월 10일까지</span> 받아요</p><button>접기</button></details>`;
    const page = `<h2 id="body-h">어떤</h2><p class="sub">첫 줄</p>${fold}<p class="small body-src">일부</p>`;
    const out = trimPage(page, new TextEncoder().encode(page).length - 10);
    expect(out).toContain('접수 1월 10일까지 받아요');
    expect(out).not.toContain('class="nb"');
  });
  const page = `<main><details class="fold body-more" data-x><summary>더 보기</summary><p class="sub">하나</p><p class="sub">둘</p></details><p>끝</p></main>`;
  it('한도 안이면 그대로, 넘치면 접은 칸의 뒤 줄부터, 다 덜면 칸째', () => {
    expect(trimPage(page, 1000)).toBe(page);
    const n = new TextEncoder().encode(page).length;
    expect(trimPage(page, n - 1)).toBe(page.replace('<p class="sub">둘</p>', ''));
    expect(trimPage(page, 30)).toBe('<main><p>끝</p></main>');
  });
  it('이름표 묶음은 통째로 덜고, 끝의 접기 단추는 남긴다', () => {
    const p = `<details class="fold body-more"><summary>더 보기</summary><p class="sub">하나</p><h3>유의 사항</h3><p class="sub">둘</p><p class="sub">셋</p><button>접기</button></details>`;
    expect(trimPage(p, new TextEncoder().encode(p).length - 1)).toBe(`<details class="fold body-more"><summary>더 보기</summary><p class="sub">하나</p><button>접기</button></details>`);
  });
});

describe('영어 원문 안내 (12/22 재채점 r3)', () => {
  const f = (o: Partial<Parameters<typeof englishIntro>[0]>) => englishIntro({ organizer: 'IIT', category: '공모전', lines: [], ...o });
  it('자격은 분류칸으로 넘겨짚지 않고(§67), 총상금은 있을 때만 붙인다', () => {
    expect(f({ whoBelow: true, lines: ['Prize money: ₹25,000'] })).toBe('IIT에서 여는 해외 대회예요. 낼 수 있는 사람은 아래 「누가 낼 수 있나요?」에 있어요. 상금은 원문에 「₹25,000」로 적혀 있어요. 아래는 주최 측이 쓴 영어 원문이에요.');
    expect(f({ organizer: null, category: '해커톤' })).toBe('해외 해커톤이에요. 낼 수 있는 사람은 공고 원문에서 확인해 주세요. 아래는 주최 측이 쓴 영어 원문이에요.');
    expect(f({ lines: ['1st place: ₹10,000'] })).not.toContain('상금');
  });
});

describe('용량·되풀이 (12/22)', () => {
  it('부문마다 대상이 다른 묶음은 한 부문만 빼지 않고 통째로 자격 칸에(고용패널, 12/23)', () => {
    const r = splitBody(['논문을 공모합니다', '## 공모 부문', '전문가 부문 : 대학 교원', '학생 부문 : 대학교, 대학원 재학생 및 휴학생', '학생 신분만 지원 가능'], '학생 부문 : 대학교, 대학원 재학생 및 휴학생');
    expect(r.who).toEqual(['전문가 부문 : 대학 교원', '학생 부문 : 대학교, 대학원 재학생 및 휴학생', '학생 신분만 지원 가능']);
    expect(r.lead).toEqual(['논문을 공모합니다']);
  });
  it('영어 글 가운데의 자격 문장은 「누가 낼 수 있나요?」에서 한 번만 보인다(12/23)', () => {
    const r = splitBody(['A coding round for everyone who loves puzzles. Open to all college students across India. Bring a laptop.', '## Guidelines', 'Open to all college students across India.', 'Be on time.'], 'Open to all college students across India.');
    expect([...r.lead, ...r.rest]).toEqual(['A coding round for everyone who loves puzzles. Bring a laptop.', '## Guidelines', 'Be on time.']);
  });
  it('접은 칸이 없어도 넘치면 보이는 몫의 마지막 줄을 덜고, 한 줄은 남긴다', () => {
    const p = '<h2 id="body-h">어떤 공고인가요?</h2><p class="sub">하나</p><p class="sub">둘</p><p class="small body-src">안내</p>';
    expect(trimPage(p, new TextEncoder().encode(p).length - 1)).toBe(p.replace('<p class="sub">둘</p>', ''));
    expect(trimPage(p, 10)).toContain('하나');
  });
  it('첫 줄이 길고 「:」로 끝나도 답까지 보인다', () => {
    const r = splitBody([`${'가'.repeat(150)}:`, '나'.repeat(80), '다'.repeat(90), '라'.repeat(90)], null);
    expect(r.lead.at(-1)).toBe('나'.repeat(80));
  });
});

describe('12/22 세 번째 채점', () => {
  const f = (line: string) => englishIntro({ organizer: null, category: '해커톤', lines: [line] });
  it('상금의 +·K·lakhs까지 옮기고, 끝의 쉼표는 뗀다', () => {
    expect(f('Prize pool of ₹20+K.')).toContain('「₹20+K」');
    expect(f('it has prizes worth INR 10+ lakhs at stake')).toContain('「INR 10+ lakhs」');
    expect(f('total prize pool of ₹2,50,000, and goodies')).toContain('「₹2,50,000」');
    expect(f('total prize pool of $5K+ this year')).toContain('「$5K+」');
  });
  it('금액이 끊겨 있으면 문장을 만들지 않는다', () => expect(f('total prize pool of ₹25, 000')).not.toContain('상금'));
  it('용량을 덜 때 앞에서 이어진 이름표 묶음의 가운데를 자르지 않는다(사랑의열매 5개 분야)', () => {
    const p = '<section><h2 id="body-h">어떤 공고인가요?</h2><h3>소개</h3><p class="sub">가</p><h3>분야</h3><p class="sub">하나</p><details class="fold body-more"><summary>더</summary><p class="sub">둘</p><p class="sub">셋</p><button>접기</button></details><p class="small body-src">안내</p></section>';
    const t = trimPage(p, new TextEncoder().encode(p).length - 1);
    expect(t).not.toContain('분야'); expect(t).not.toContain('하나'); expect(t).toContain('<p class="sub">가</p>'); expect(t).not.toContain('<details');
  });
  it('자격이 아닌 묶음은 한 줄이 자격 칸과 겹쳐도 통째로 빠지지 않는다', () => {
    const r = splitBody(['## 기술 분야', '맥주·홈브루잉', '맞춤형 화장품(수분크림, 스킨)'], '창업 희망자 - 맞춤형 화장품(수분크림, 스킨) 제작 실습');
    expect(r.lead).toEqual(['## 기술 분야', '맥주·홈브루잉', '맞춤형 화장품(수분크림, 스킨)']);
  });
});

describe('영어 안내가 원문보다 넓지 않다 (12/23 채점)', () => {
  const f = (abroad: string | null, line = '') => englishIntro({ organizer: null, category: '공모전', lines: [line], abroad });
  it('다른 나라만 받으면 그 나라를 말하고, 모르면 넘겨짚지 않는다', () => {
    expect(f('인도에 있는 학교 학생만')).toContain('인도에 있는 학교 학생만 낼 수 있어요.');
    expect(f(null)).not.toMatch(/누구나|대학생이/);
  });
  it('「up to」는 최대', () => expect(f(null, 'with a prize pool of up to ₹50,000 in total')).toContain('「최대 ₹50,000」'));
});

it('자격 칸과 같은 글에 이름표만 붙은 줄은 되풀이하지 않는다(12/23)', () => {
  const q = '만 19세 ~ 34세 대한민국 청년 (피해 경험 관계없이 응모 가능)';
  expect(splitBody(['전세사기 예방 수기를 모집합니다', `공모대상 : ${q}`], q).lead).toEqual(['전세사기 예방 수기를 모집합니다']);
  expect(splitBody(['기자단을 모집합니다', '모집대상 : 만 19세 이상 34세 이하 청년'], '만 19세 이상 34세 이하 청년 전공과 무관하게 지원 가능').lead).toEqual(['기자단을 모집합니다']);
});

describe('자격 줄이 데려갈 자리 (12/23)', () => {
  const q = '장애인복지법 제32조 규정에 의한 지적장애인 또는 자폐성장애인';
  it('자격 이름표나 「참가 대상: …」 줄', () => {
    expect(whoLineOf(['## 시상 대상', '1명', '## 참가 자격', '누구나'])).toBe('## 참가 자격');
    expect(whoLineOf(['참가 대상: 만 11~25세 청소년'])).toBe('참가 대상: 만 11~25세 청소년');
    expect(whoLineOf(['## 주제', '자유'])).toBeUndefined();
    expect(whoLineOf(['대상 : 150만 원 (1건)', '## 지원자격', '고등학생 이하'])).toBe('## 지원자격'); // 상 이름 「대상」(12/23 채점)
    expect(whoLineOf(['## 시상 내역', '대상 : 1명, 아이폰'])).toBeUndefined();
  });
  it('유의사항 속 자격 줄은 자격 칸에서 한 번만 보이고, 건너뛴 번호는 뗀다', () => {
    const r = splitBody(['## 유의사항', `① ${q}`, '② 작품의 소유권은 신청자 본인에게 있어야 합니다'], `① ${q}`);
    expect([...r.lead, ...r.rest]).toEqual(['## 유의사항', '작품의 소유권은 신청자 본인에게 있어야 합니다']);
  });
});
