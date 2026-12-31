import { isMenuElig } from '../src/domain/bodyElig.ts';
import { OPPORTUNITIES } from '../src/portfolio/content.ts';
import { describe, it, expect } from 'vitest';
import { bodyHost, bodyLines, whoSaid } from '../src/domain/bodyExtract.ts';
import { youthBodies, youthFields } from '../scripts/youth-fields.ts';
import { readBodies } from '../src/adapters/bodyStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { whoLineOf } from '../src/application/detailBody.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';
import { lostHand, openBody, savedBodies } from './_openBody.ts';
// SPEC §115 — 내용이 비던 세 곳(K-Startup, 캠퍼스픽, 온통청년)의 글을 옮긴다
const KS = 'https://www.k-startup.go.kr/web/contents/bizpbanc-ongoing.do?schM=view&pbancSn=1', CP = 'https://www.campuspick.com/activity/view?id=1';
const li = (tit: string, txt = '') => `<li class="dot_list"><div class="table_inner"><p class="tit">${tit}</p>${txt && `<p class="txt">${txt}</p>`}</div></li>`;
const note = '<li class="dot_list bl"><p class="tit">신청 시 요청하는 정보는 사업운영기관에서 관리되오니 유의하여 주시기 바랍니다.</p></li>';
const list = (title: string, inner: string) => `<div class="information_list"><p class="title">${title}</p><ul class="dot_list-wrap">${inner}${note}</ul></div>`;
const ks = (o: { need?: string; give?: string } = {}) => `<nav>메뉴 글</nav><div class="information_box-wrap"><li class="dot_list bl02"><p class="tit">연락처</p><p class="txt">043-710-5933</p></li>
<div class="box"><div class="box_inner"><p class="tit_bl">창업교육</p><p class="txt">지역 자원을 활용한 창업 아이디어를 구체화하는 교육을 다음과 같이 운영합니다.</p><p class="date">2026년 12월 01일<br/>대학교</div></div></div>
${list('신청방법 및 대상', `<li class="dot_list"><p class="tit">신청기간</p><p class="txt" id="aplyPeriod">2026.12.01 ~ 2027.01.05</p></li><!-- ${li('신청대상', '옛 글')} -->${li('신청대상', '대전 소재 대학 재학생<br/>창업에 관심 있는 일반인')}${li('제외대상', '-')}`)}
${list('제출서류', li(o.need ?? '참가신청서 1부'))}${list('선정절차 및 평가방법', li('-'))}${list('지원내용', li(o.give ?? '교육비 전액 무료'))}${list('문의처', li('담당자 홍길동'))}<div class="guide_wrap">안내 글</div>`;
describe('K-Startup', () => {
  it('소개, 신청 대상, 지원 내용, 제출 서류만 이름표와 함께 옮긴다', () => {
    expect(bodyLines(KS, '창업교육', ks())).toEqual(['지역 자원을 활용한 창업 아이디어를 구체화하는 교육을 다음과 같이 운영합니다.', '## 신청 대상', '대전 소재 대학 재학생', '창업에 관심 있는 일반인', '## 지원 내용', '교육비 전액 무료', '## 제출 서류', '참가신청서 1부']);
  });
  it('자격은 신청 대상 칸에서 읽는다', () => expect(whoSaid(KS, ks())).toEqual(['대전 소재 대학 재학생', '창업에 관심 있는 일반인']));
  it('공고문을 보라는 말뿐인 칸은 이름표도 싣지 않는다', () => {
    const b = bodyLines(KS, 'x', ks({ need: '세부 내용은 첨부 공고문 참조', give: '◦ 교육비 무료<br/>⁃ 교재 제공' }))!;
    expect(b).not.toContain('## 제출 서류'); expect(b.slice(-3)).toEqual(['## 지원 내용', '교육비 무료', '교재 제공']);
  });
  it('기관이 이름을 붙인 칸은 묶음마다 이름표를 단다(우송대 교육 일정)', () => {
    const b = bodyLines(KS, 'x', ks().replace('<div class="guide_wrap">', list('교육안내', '<li class="dot_list"><p class="tit">교육 일정</p><div><p class="list">- 1회차: 2027. 01. 08.(금)<br/>- 2회차: 2027. 01. 09.(토)</p></div></li>') + '<div class="guide_wrap">'))!;
    expect(b.join('|')).toContain('## 교육 일정|1회차: 2027. 01. 08.(금)|2회차: 2027. 01. 09.(토)');
  });
  it('닫혀서 빈 껍데기만 오면 싣지 않는다', () => expect(bodyLines(KS, 'x', '<div id="result_url" data-url="/web/contents/bizpbanc-deadline.do"></div>')).toBeNull());
});
describe('캠퍼스픽', () => {
  const page = (description: unknown) => `<div id="app"></div><script id="__INITIAL_STATE__" type="application/json">${JSON.stringify({ activity: { description } })}</script>`;
  it('자료 속 소개 글을 줄대로 옮기고 연락처는 뺀다', () => {
    expect(bodyLines(CP, 'x', page('청소년과 함께 보드게임과 문화활동을 하며 아지트를 운영할 대학생 자원봉사자를 모집합니다.\n\n■ 활동혜택\n- 봉사활동 시간 <인정> & 수료증\n문의: 02-123-4567'))).toEqual(['청소년과 함께 보드게임과 문화활동을 하며 아지트를 운영할 대학생 자원봉사자를 모집합니다.', '## 활동혜택', '봉사활동 시간 <인정> & 수료증']);
  });
  it('글이 없거나 깨졌으면 싣지 않는다', () => { expect(bodyLines(CP, 'x', page(null))).toBeNull(); expect(bodyLines(CP, 'x', '<script id="__INITIAL_STATE__">{</script>')).toBeNull(); });
});
describe('온통청년', () => {
  const p = { DOCID: '7', PLCY_NM: '자립수당', PLCY_EXPLN_CN: '○ 매월 50만원 지급', PLCY_SPRT_CN: '- 매월 50만원 지급\n- 최대 5년' };
  it('이미 실린 빈 정책을 정책 번호로 찾아 채운다', () => {
    const u = 'https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/7';
    expect([...youthBodies([u, 'https://www.youthcenter.go.kr'], [p], (x) => /(\d+)$/.exec(x)?.[1] ?? null)]).toEqual([[u, ['## 지원 내용', '매월 50만원 지급', '최대 5년']]]);
  });
  it('설명과 지원 내용이 다르면 둘 다 둔다', () => expect(youthFields({ ...p, PLCY_EXPLN_CN: '자립을 돕는다' }).lines[0]).toBe('자립을 돕는다'));
});
describe('실린 자료', () => {
  it('세 곳은 매일 회차가 읽는 곳이다', () => { expect(bodyHost(KS)).toBeTruthy(); expect(bodyHost(CP)).toBeTruthy(); });
  it('사람이 옮긴 글은 공고가 열려 있는 동안 표시째 그대로 있다', () => {
    expect(lostHand(savedBodies(), readBodies(), readListings(LISTINGS_PATH).listings)).toEqual([]);
  });
  it('열린 공고의 글이 사라지거나 바뀌면 잡고, 마감된 공고는 넘어간다', () => {
    const l = (url: string, deadline: string) => ({ url, deadline, rolling: false }) as never, r = (url: string, line = '글') => ({ url, lines: [line], at: '2026-12-23', hand: true as const });
    const ls = [l('gone', '2027-01-05'), l('edit', '2027-01-05'), l('same', '2027-01-05'), l('closed', '2026-12-30')];
    expect(lostHand([r('gone'), r('edit'), r('same'), r('closed')], new Map([['edit', r('edit', '딴 글')], ['same', r('same')]]), ls, '2026-12-31')).toEqual(['gone', 'edit']);
  });
  it('우송대 창업교육에 대상과 교육 날짜가 있다', () => {
    const o = openBody('2026-ai-local-30f100b7'); if (!o) return;
    const b = o.body.lines.join('\n');
    expect(b).toMatch(/## 신청 대상/); expect(b).toContain('3회차: 2027. 01. 09.(토)'); expect(whoLineOf(o.body.lines)).toBe('## 신청 대상');
  });
});
describe('자격과 정리한 내용', () => {
  it('모음 사이트 메뉴 글자는 자격이 아니다(AC-115-6)', () => {
    expect(isMenuElig('응모대상 전체 누구나 참여')).toBe(true); expect(isMenuElig('응모대상 전체')).toBe(true); expect(isMenuElig('국민 누구나')).toBe(false);
    const l = readListings(LISTINGS_PATH).listings.find((x) => x.slug === '12-ai-d1c8321c');
    if (l) { expect(l.eligibilityQuote).toContain('초·중·고등학생'); expect(l.tags).not.toContain('누구나'); }
  });
  it('원문에서 정리한 내용에 권하는 말을 섞지 않는다(AC-115-7)', () => {
    for (const o of Object.values(OPPORTUNITIES).flat()) expect(`${o.audience} ${o.work} ${o.check}`).not.toMatch(/팀플|수업에서 다룬|출발점|연습을|팀 자료/);
  });
});
