// 곧 열릴 쪽(정한모양-곧열릴공고-2026-12-27): 잇기 규칙 §4, 꼬리표 §3, 거르기 §5, 줄 HTML, 입구 §1
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { linkOf, monthTag, soonRows, soonFilter, waitingCount, budgetText, moneyText, typeShort, type Upcoming } from '../src/application/upcoming.ts';
import { keepParts } from '../src/domain/format.ts';
import { rowHtml, listHtml, monthChips, subLine, gwa, tagText, moreHtml, line3 } from '../src/application/soonView.ts';

const U = (o: Partial<Upcoming>): Upcoming => ({ id: 's27-x', month: '2027-01', when: '’27.1월', reg: '전국', type: '사업화', title: '', biz: '', summary: '', support: [], target: '', budget: '', gov: '', org: '', note: '', section: '', scope: '중앙', ...o });
const data = JSON.parse(readFileSync(new URL('../data/upcoming.json', import.meta.url), 'utf8')).items as Upcoming[];

describe('실제 공고 잇기 — 이름만으로 켜지 않는다(§4)', () => {
  const u = U({ title: '모두의 창업프로젝트 모집공고', biz: '모두의 창업프로젝트', org: '창업진흥원 (모두의 창업실)' });
  it('2027년 공고 ∧ 수행기관 같음 ∧ 기관 모집 아님이면 공고 떴어요', () => {
    expect(linkOf(u, [{ slug: 'a', name: '2027년 모두의 창업프로젝트 모집공고', organizer: '창업진흥원', deadline: '2027-03-01' }], '2027-02-01')?.kind).toBe('live');
  });
  it('연도가 없거나 기관이 다르면 잇지 않는다', () => {
    expect(linkOf(u, [{ slug: 'a', name: '모두의 창업프로젝트 모집공고', organizer: '창업진흥원' }], '2027-02-01')).toBeNull();
    expect(linkOf(u, [{ slug: 'a', name: '2027년 모두의 창업프로젝트 모집공고', organizer: '서울시' }], '2027-02-01')).toBeNull();
  });
  it('멘토기관·운영사 모집은 관련 공고로만, 2026년 판은 아예 안 잇는다', () => {
    expect(linkOf(u, [{ slug: 'm', name: '2027년 모두의 창업프로젝트 멘토기관 모집', organizer: '창업진흥원' }], '2027-01-05')?.kind).toBe('rel');
    expect(linkOf(u, [{ slug: 'm', name: '2026년 모두의 창업프로젝트 멘토기관 모집', organizer: '창업진흥원' }], '2027-01-05')).toBeNull();
  });
  it('마감 지난 공고는 안 본다', () => {
    expect(linkOf(u, [{ slug: 'a', name: '2027년 모두의 창업프로젝트 모집공고', organizer: '창업진흥원', deadline: '2027-01-01' }], '2027-02-01')).toBeNull();
  });
});

describe('줄 글', () => {
  it('꼬리표: 두 달이면 2~3월, (미정)(예정)은 뺀다', () => {
    expect(monthTag({ month: '2027-02', when: '’27.2월 또는 3월' })).toBe('2~3월');
    expect(monthTag({ month: '2027-03', when: '’27.3~ 4월' })).toBe('3~4월');
    expect(monthTag({ month: '2027-01', when: '’27.1월(미정)' })).toBe('1월');
    expect(monthTag({ month: '2027-02', when: '’27.2월,7월' })).toBe('2월');
  });
  it('예산과 갈래 줄임', () => {
    expect(budgetText('4,221')).toBe('4,221억 원'); expect(budgetText('-')).toBe('');
    expect([moneyText('4,221', '4,411'), moneyText('5', '5'), moneyText('0', '1.8'), moneyText('', '165'), moneyText('0', ''), moneyText('', '비예산')])
      .toEqual(['새로 모집 4,221억 원\n사업 전체 4,411억 원', '5억 원', '사업 전체 1.8억 원', '사업 전체 165억 원', '', '']);
    expect([budgetText('0'), budgetText('0.0'), budgetText('0.006')]).toEqual(['', '', '0.006억 원']);
    expect(typeShort('멘토링 컨설팅 교육')).toBe('멘토링·교육'); expect(typeShort('기술개발 (R&D)')).toBe('기술개발(R&D)');
  });
  it('와/과', () => { expect(gwa('경남')).toBe('과'); expect(gwa('경기')).toBe('와'); expect(subLine(10, { reg: '제주' })).toBe('제주와 전국 사업 10건'); });
});

describe('실제 자료(12/27)', () => {
  const rows = soonRows(data, [], '2026-12-27');
  it('389줄, 달 칩 수가 디자이너 대조표와 같다', () => {
    expect(rows.length).toBe(389);
    expect(monthChips(rows).map((c) => `${c.label}${c.n}`).join(',')).toBe('1월82,2월104,3월120,4월39,5월17,6월10,7월 이후17');
    expect(waitingCount(rows, '2026-12-27')).toBe(389);
  });
  it('경남은 전국과 같이 124, 모두의 창업 2, 웹툰 0, 지역·갈래 어느 짝도 0이 아니다', () => {
    expect(soonFilter(rows, { reg: '경남' }).length).toBe(124);
    expect(soonFilter(rows, { reg: '경남' }).filter((r) => r.m === '2027-01').length).toBe(35);
    expect(soonFilter(rows, { q: '모두의 창업' }).map((r) => r.biz)).toEqual(['모두의 창업프로젝트', '충북형 모두의 창업 미식리그']);
    expect(soonFilter(rows, { q: '웹툰' }).length).toBe(0);
    for (const reg of ['서울', '세종', '제주']) for (const type of ['사업화', '인력']) expect(soonFilter(rows, { reg, type }).length).toBeGreaterThan(0);
  });
  it('한 달 안은 전국 → 예산 큰 순', () => {
    expect(rows[0].biz).toBe('초격차 스타트업 프로젝트');
    const jan = rows.filter((r) => r.m === '2027-01'); const nat = jan.findIndex((r) => r.reg !== '전국');
    expect(jan.slice(nat).every((r) => r.reg !== '전국')).toBe(true);
  });
  it('예정 달 다음 달 말까지 지남으로 보이고 그 뒤로 숨는다', () => {
    const feb = soonRows(data, [], '2027-02-10');
    expect(feb.filter((r) => r.m === '2027-01').every((r) => r.over)).toBe(true);
    expect(tagText(feb.find((r) => r.over)!)).toBe('1월 예정 지남');
    expect(soonRows(data, [], '2027-03-01').some((r) => r.m === '2027-01')).toBe(false);
  });
});

describe('줄 HTML — 서버와 스크립트가 같은 함수', () => {
  const r = soonRows([U({ id: 's27-a', biz: '<b>사업</b>', org: '창업진흥원', budget: '5', total: '7', when: '’27.1월' })], [], '2026-12-27')[0];
  it('보통 줄은 눌러 펼치는 단추, 저장·신청 단추 없음, 글자는 이스케이프', () => {
    const h = rowHtml(r, '2026-12-27');
    expect(h).toContain('<button type="button" class="row up" aria-expanded="false" aria-controls="up-x-s27-a">');
    expect(h).toContain('&lt;b&gt;사업&lt;/b&gt;'); expect(h).toContain('1월 예정'); expect(h).not.toMatch(/data-mark|신청하기|초안/);
    expect(listHtml([r], '2026-12-27')).toContain('<h2 class="up-mh" id="m-2027-01">2027년 1월<small>1건</small></h2>');
  });
  it('공고가 뜬 줄은 그 공고로 가는 링크와 진짜 D-숫자', () => {
    const live = { ...r, l: { kind: 'live' as const, slug: 'abc', name: 'x', deadline: '2027-01-08', rolling: false } };
    const h = rowHtml(live, '2026-12-27');
    expect(h).toContain('href="/g/abc/"'); expect(h).toContain('공고 떴어요'); expect(h).toMatch(/D-12/);
  });
  it('맡은 곳이 빈 줄은 셋째 줄에 부처를 원문 그대로(정한 글 셋째 줄, 12/27)', () => {
    const g = soonRows([U({ id: 's27-g', biz: '넥스트로컬', gov: '서울특별시(대외협력과)', org: '' })], [], '2026-12-27')[0];
    expect(line3(g)).toBe('서울특별시(대외협력과)');
    expect(rowHtml(g, '2026-12-27')).toMatch(/<span class="cmp">.*서울특별시.*<\/span><\/span>/);
    expect(line3(r)).toBe('창업진흥원');
  });
  it('펼친 곳에 원문 링크와 바뀔 수 있다는 글', () => {
    const h = moreHtml(r, '2026-12-27', 'https://www.k-startup.go.kr/x');
    expect(h).toContain('예정 달은 바뀔 수 있어요'); expect(h).toContain('href="https://www.k-startup.go.kr/x" target="_blank"'); expect(h.replace(/<\/?nobr>/g, '')).toContain('<dt>예산</dt><dd>새로 모집 5억 원<br>사업 전체 7억 원</dd>');
  });
  it('펼친 본문 모든 칸이 줄 글과 같은 괄호·수 묶음을 거친다(12/27 검수 고침 2 — 사파리가 여는 괄호 뒤에서 줄을 바꿈)', () => {
    const g = soonRows([U({ id: 's27-k', biz: '팁스', gov: '기후에너지환경부(탈탄소녹색산업혁신과)', org: '중소벤처기업부(신산업기술창업과)', target: '초기청년창업자(만19세~39세)', summary: '창업기업(3년 이내) 지원', support: ['사업화 자금(최대 1억 원)'], budget: '156320', when: '’27.1월' })], [], '2026-12-27')[0];
    const h = moreHtml(g, '2026-12-27', 'https://www.k-startup.go.kr/x');
    for (const t of ['<wbr><nobr>(탈</nobr>', '<wbr><nobr>(신</nobr>', '<wbr><nobr>(만</nobr>', '<wbr><nobr>(3</nobr>', '<wbr><nobr>(최</nobr>']) expect(h).toContain(t);
    expect(h).not.toMatch(/[가-힣]\((?!<)/);   // 묶이지 않은 여는 괄호 0
    expect(moreHtml(soonRows([U({ id: 's27-c', biz: '팁스', target: '예비창업자(기술분야), 청년' })], [], '2026-12-27')[0], '2026-12-27', 'x')).toContain('<nobr>),</nobr> 청년');   // 닫는 괄호+쉼표 한 덩어리(곧 열릴 쪽만 켬)
    expect(keepParts('예비창업자(기술분야), 청년').some((p) => p.text === '),')).toBe(false);   // 상세 쪽 기본값은 그대로
    const b = soonRows([U({ id: 's27-n', biz: '팁스', budget: '1,563.2' })], [], '2026-12-27')[0];
    expect(rowHtml(b, '2026-12-27')).toContain('<nobr>1,563.2억</nobr>'); expect(moreHtml(b, '2026-12-27', 'x')).toContain('<nobr>1,563.2억</nobr>');   // 소수점까지 한 덩어리
  });
});

describe('입구와 금지(§1·§7)', () => {
  it('첫 화면 넷째 칩, 찾기 줄 둘, 상세 쪽에는 아무것도 안 넣는다', () => {
    expect(readFileSync('src/components/HomeQuick.astro', 'utf8')).toContain('href="/soon/"');
    const f = readFileSync('src/components/FindScreen.astro', 'utf8');
    expect(f).toContain('id="up-sup"'); expect(f).toContain('id="up-find"');
    expect(readFileSync('src/pages/g/[slug].astro', 'utf8')).not.toMatch(/soon\.json|up-sup|곧 열릴/);
  });
  it('곧 열릴 쪽 CSS에 음수 여백 없음', () => {
    expect(readFileSync('src/pages/soon/index.astro', 'utf8')).not.toMatch(/(?:margin|padding|gap)[a-z-]*\s*:\s*[^;}]*-\d/i);
  });
});
