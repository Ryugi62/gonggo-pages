// SPEC §72 공유 · 캘린더 자리 · 앞줄 접기 · 분야 묶음
import { cardMeta } from '../src/application/picksNav.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calendarDays, calendarChoice, calendarPath, listingCalendar } from '../src/domain/ics.ts';
import { actionRows } from '../src/application/listingActions.ts';
import { shareUrl } from '../src/application/share.ts';
import { foldRows, canFold, isSoon } from '../src/application/soonFold.ts';
import { BUNDLES, bundleItems, sameNotice } from '../src/domain/bundle.ts';
import { countLandings } from '../src/application/visitCount.ts';
const src = (f: string) => readFileSync(f, 'utf8');
const L = (o: object) => ({ slug: 's', name: '가나다 공모전', category: '공모전', deadline: '2026-12-31', deadlineTime: null, rolling: false, organizer: '가기관', prize: null, tags: [], url: 'https://a.kr/1', clauses: [], ...o }) as any;
const T = '2026-12-23';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36';
const countPageLandings = (rows: string[][]) => countLandings(rows.map(([ip, uri, ref], i) => JSON.stringify({ ts: 1798000000 + i, status: 200, request: { client_ip: ip, method: 'GET', host: 'gonggo.oaksoo.com', uri, headers: { 'User-Agent': [UA], 'Accept-Language': ['ko-KR'], 'Sec-Fetch-Mode': ['navigate'], 'Sec-Fetch-Dest': ['document'], 'Sec-Fetch-Site': ['none'], ...(ref ? { Referer: [ref] } : {}) } } })).join('\n'), { since: '2026-12-01', selfIps: [], operators: [], host: 'gonggo.oaksoo.com' } as any);
const triggers = (s: string) => [...s.matchAll(/TRIGGER:(\S+)/g)].length;

describe('AC-72-1 캘린더에 담기', () => {
  it('할 일 묶음에는 캘린더 줄이 없고 마감 줄 밑에 단추가 있다', () => {
    expect(actionRows({ slug: 'a', team: true, gate: null, teamless: false }).map((r) => r.kind)).toEqual(['board', 'team']);
    const f = src('src/pages/g/[slug].astro'); expect(f).toContain('id="cal-add"'); expect(src('src/components/DetailActs.astro')).not.toContain("'ics'");
  });
  it('여는 날마다 창의 글 = 받는 파일의 알림', () => {
    for (const d of ['2026-12-24', '2026-12-25', '2026-12-26', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-02-01']) {
      const l = L({ deadline: d }), days = calendarDays(l, T);
      for (const open of ['2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26']) {
        if (open > d) continue;
        const c = calendarChoice(l, days, open)!;
        const file = listingCalendar(l, 'https://x', c.fileDay, T);
        const n = c.fileNote.includes('7일 전과 하루 전') ? 2 : c.fileNote.includes('하루 전') ? 1 : 0;
        expect(n, `${d} ${open}`).toBe(triggers(file));
        const left = (Date.parse(d) - Date.parse(open)) / 864e5; expect(n, `${d} ${open}`).toBe(left > 7 ? 2 : left > 1 ? 1 : 0);
      }
    }
  });
  it('글과 주소', () => {
    const c = calendarChoice(L({ deadline: '2026-12-28', deadlineTime: '18:00' }), ['2026-12-23'], T)!;
    expect(c.when).toBe('12월 28일(월) 18:00 마감을 담아요.'); expect(c.fileNote).toBe('일정 파일을 열면 담겨요. 하루 전 아침 9시에 알려 줘요');
    expect(c.google).toContain('20261228%2F20261229'); expect(calendarPath('s', ['2026-12-23'], T)).toBe('/cal/g/s.ics');
    expect(calendarPath('s', ['2026-12-23', '2026-12-25'], '2026-12-26')).toBe('/cal/g/s.20261225.ics');
    expect(calendarChoice(L({ deadline: '2026-12-22' }), [T], T)).toBeNull();
  });
  it('부문마다 알림이 다르면 부문 이름과 함께', () => {
    const tracks = [{ label: '고등부', deadline: '2026-12-28' }, { label: '중등부', deadline: '2027-01-24' }];
    const c = calendarChoice(L({ tracks }), [T], T)!;
    expect(c.when).toBe('고등부 12월 28일(월), 중등부 2027년 1월 24일(일) 마감을 담아요.');
    expect(c.fileNote).toBe('일정 파일을 열면 담겨요. 고등부는 하루 전, 중등부는 7일 전과 하루 전 아침 9시에 알려 줘요');
    expect(c.googleNote).toBe('고등부 마감만 담겨요. 알림은 구글 캘린더 설정을 따라요');
    expect(calendarChoice(L({ tracks }), [T], '2026-12-29')!.when).toBe('중등부 2027년 1월 24일(일) 마감을 담아요.');
  });
});
describe('AC-72-2 공유', () => {
  it('주소 끝에 from=share, 검색용 주소는 그대로', () => { expect(shareUrl('https://gonggo.oaksoo.com', 'a-1')).toBe('https://gonggo.oaksoo.com/g/a-1/?from=share'); });
  it('공유로 들어온 사람이 따로 세진다', () => {
    const r = countPageLandings([['1.1.1.1', '/g/a/?from=share', ''], ['1.1.1.2', '/g/a/?from=share', 'https://www.google.com/'], ['1.1.1.3', '/g/a/', ''], ['1.1.1.4', '/g/a/?from=cal', '']]);
    expect(r.bySource.share).toBe(2); expect(r.bySource.direct).toBe(2);
  });
});
describe('AC-72-3 앞줄 접기', () => {
  const rows = ['2026-12-23', '2026-12-25', '2026-12-26', '2026-12-27', '2026-12-28', '2026-12-29', null].map((deadline, i) => ({ i, deadline }));
  it('오늘·내일·모레만 접는다. 상시는 접지 않는다', () => {
    const f = foldRows(rows, T); expect(f.soon.map((r) => r.i)).toEqual([0, 1]); expect(f.rest.map((r) => r.i)).toEqual([2, 3, 4, 5, 6]); expect(isSoon({ deadline: null }, T)).toBe(false);
  });
  it('나머지가 5건보다 적으면(묶음 쪽) 접지 않는다', () => { expect(foldRows(rows.slice(0, 5), T, 5).soon).toEqual([]); expect(foldRows(rows.slice(0, 5), T, 5).rest).toHaveLength(5); });
  it('첫 모습과 분류 알약에서만', () => {
    const q = { text: '', chip: 'all', sort: 'prep', due: 'all' } as any;
    expect(canFold(q)).toBe(true); expect(canFold({ ...q, chip: 'contest' })).toBe(true);
    for (const o of [{ text: '영상' }, { sort: 'late' }, { sort: 'soon' }, { due: 'week' }, { topic: '영상' }, { audience: '대학생' }]) expect(canFold({ ...q, ...o })).toBe(false);
  });
});
describe('AC-72-4 분야 묶음', () => {
  const pick = (slug: string, rows: any[]) => bundleItems(rows, BUNDLES.find((b) => b.slug === slug)!, () => 0).map((l) => l.name);
  it('여덟 쪽, 캘린더 주소에는 contest가 붙는다', () => { expect(BUNDLES.filter((b) => b.cat === 'contest').map((b) => b.slug)).toEqual(['student', 'photo', 'video', 'design', 'idea', 'writing', 'ai', 'music']); });
  it('같은 기관과 마감의 음악 부문은 각각 유지하고 지난 백일장은 제외',()=>{
    const names=['제7회 ISAC 국제 팝 음악 작곡 콩쿠르','제3회 ISAC 국제 주니어 음악 콩쿠르','제7회 이세시마 국제 작곡 콩쿠르'];
    expect(pick('music',names.map(name=>L({name,organizer:'Ise-Shima Art Company'})))).toEqual(names);
    expect(pick('writing',[L({name:'제 2회 더블하트 백일장',url:'https://www.all-con.co.kr/view/contest/532604'})])).toEqual([]);
  });
  it.each([
    ['writing','창작 스토리 공모전','갤러리 사계 전시 공모','학산문화사 웹툰 공모전'],
    ['ai','한국문화AI영상대전','AI 교정 서비스 광고','Brain Challenge','AI 연구캠프 참가자 모집'],
    ['music','국제 성악 콩쿠르','제주 국제무용콩쿠르','슈퍼스타K 노래 공개 모집','음악 봉사자 모집'],
  ])('%s 주제와 관계없는 이름을 제외', (slug, yes, ...no) => {
    expect(pick(slug,[yes,...no].map((name,i)=>L({name, deadline:`2027-01-0${i+1}`})))).toEqual([yes]);
  });
  it('오디션과 공모전 아닌 것은 뺀다', () => { expect(pick('video', [L({ name: '영상 공모전' }), L({ name: '영상 오디션 가수' }), L({ name: '영상 지원', category: '지원사업' })])).toEqual(['영상 공모전']); });
  it('디자인: 캐릭터 시나리오와 이름 공모는 빼고, 디자인이 적혔으면 남긴다', () => {
    expect(pick('design', ['캐릭터챗 시나리오 공모전', '캐릭터 이름 공모전', '캐릭터 디자인 시나리오 공모전', '웹툰 캐릭터 & 네이밍 공모전'].map((name, i) => L({ name, deadline: `2027-01-0${i + 1}` })))).toEqual(['캐릭터 디자인 시나리오 공모전', '웹툰 캐릭터 & 네이밍 공모전']);
  });
  it('아이디어: 논문과 주제 제안은 빼고, 아이디어나 창안이 있으면 남긴다', () => {
    expect(pick('idea', ['청년 학술 논문 공모전 주제 제안', '논문 아이디어 공모전', '정책 제안 공모', '국민 창안 대회'].map((name, i) => L({ name, deadline: `2027-01-0${i + 1}` })))).toEqual(['논문 아이디어 공모전', '정책 제안 공모', '국민 창안 대회']);
  });
  it('다른 대회는 합치지 않는다', () => {
    expect(sameNotice(L({ name: '2027 AI 역사 콘텐츠 공모전', organizer: '이오고대사연구소' }), L({ name: '2027 AI 콘텐츠 공모전 멜로이', organizer: '네오사피엔스' }))).toBe(false);
    expect(sameNotice(L({ name: 'YCU 숏폼 공모전' }), L({ name: '제2회 YCU 숏폼 공모전' }))).toBe(true);
    expect(sameNotice(L({}), L({ deadline: '2027-01-01' }))).toBe(false);
  });
  it('합칠 때 주최 주소, 그다음 내용이 많은 줄. 같으면 먼저 나온 줄', () => {
    const a = L({ slug: 'a', url: 'https://linkareer.com/1' }), b = L({ slug: 'b', url: 'https://host.kr/1' }), c = L({ slug: 'c', url: 'https://www.wevity.com/1' });
    const run = (rows: any[], n: (l: any) => number) => bundleItems(rows.map((l) => ({ ...l, name: '영상 공모전' })), BUNDLES[2]!, n).map((l) => l.slug);
    expect(run([a, b], () => 0)).toEqual(['b']); expect(run([a, c], (l) => (l.slug === 'c' ? 9 : 1))).toEqual(['c']); expect(run([a, c], () => 1)).toEqual(['a']);
  });
});

it('마감 시각이 지난 부문은 맞는 대회 카드와 후기 고르기에서도 건너뛴다', () => {
  const l = { deadline: '2027-01-04', organizer: 'YG', tracks: [{ label: '대구', deadline: '2027-01-04', time: '12:00' }, { label: '서울', deadline: '2027-01-18' }] } as never;
  expect(cardMeta(l, '2027-01-04', '11:00')).toContain('대구'); expect(cardMeta(l, '2027-01-04', '13:00')).not.toContain('대구'); expect(cardMeta(l, '2027-01-04', '13:00')).toContain('서울');
});
