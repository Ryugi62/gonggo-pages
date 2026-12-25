// 12/26 — 띄어쓰기 없이 한 줄보다 긴 이름(인천광역시서해구시설관리공단)은 두 엔진 모두 폭 320에서 낱말 가운데를 자른다(공⏎단).
// 13자 넘는 덩어리만 이름의 이음매(광역시 뒤, 시설·공단 앞, ㆍ·-·_ 뒤, 숫자·영어와 한글 사이)에 좁은 화면 전용 줄바꿈 자리(soft)를 준다
import { describe, expect, it } from 'vitest';
import { keepParts, ROOM } from '../src/domain/format.ts';
import { trimPage } from '../src/application/detailBody.ts';

const show = (s: string, room: number = ROOM.title) => keepParts(s, room).map((p) => (p.brk && p.soft ? '|' : p.brk && !p.inline ? '¦' : p.text)).join('');

describe('긴 이름은 이음매에서만 줄을 바꿀 수 있다', () => {
  it('기관 이름', () => {
    expect(show('인천광역시서해구시설관리공단 제19회 고객 공모전')).toBe('인천광역시|서해구|시설관리|공단 제19회 고객 공모전');
    expect(show('서울특별시립청소년활동진흥센터 2027 청소년기획단')).toBe('서울특별시립|청소년활동|진흥|센터 2027 청소년기획단');
    expect(show('한국대학생제약바이오산업협회 협회원 모집')).toBe('한국|대학생제약바이오|산업|협회 협회원 모집');
    expect(show('한국해외인프라도시개발지원공사 뉴 슬로건')).toBe('한국|해외인프라도시개발|지원|공사 뉴 슬로건');
    expect(show('2027 국제청소년환경미디어콘테스트')).toBe('2027 국제|청소년환경미디어|콘테스트');
    expect(show('2026년 국가배터리순환클러스터실증화시설 사용자')).toBe('2026년 국가|배터리순환|클러스터|실증화|시설 사용자');
  });
  it('숫자·영어와 한글 사이, ㆍ·-·_ 뒤', () => {
    expect(show('2026사회적가치비즈니스모델공모전 벨류업데이')).toBe('2026|사회적가치비즈니스모델|공모전 벨류업데이');
    expect(show('한국AI융합사회복지평생교육협회 자원봉사자')).toBe('한국|AI|융합|사회복지|평생교육|협회 자원봉사자');
    expect(show('대구행복진흥사회서비스원-사회복지공동모금회')).toBe('대구행복진흥사회서비스원-|사회복지공동모금회');
    expect(show('예 : 20261228_오리지널_지원장르_홍길동_작품명.zip]')).toBe('예 : 20261228_|오리지널_|지원장르_|홍길동_|작품명.zip]');
    expect(show('국제의료기기ㆍ병원설비전시회 강원공동관')).toBe('국제의료기기ㆍ|병원설비전시회 강원공동관');
  });
  it('그 자리 한 줄에 다 드는 덩어리는 그대로(통째로 다음 줄로 가는 편이 낫다)', () => {
    expect(show('제주특별자치도관광협회에서는 제주관광', ROOM.text)).toBe('제주특별자치도관광협회에서는 제주관광');
    expect(show('2026년 제조업AI융합기반조성사업 경북AX랩', ROOM.row)).toBe('2026년 제조업AI융합기반조성사업 경북AX랩');
    expect(show('국제의료기기ㆍ병원설비전시회', ROOM.row)).toBe('국제의료기기ㆍ병원설비전시회');
    expect(show('KCC글라스와 방배ART유스센터&반포종합사회복지관이 함께하는')).toBe('KCC글라스와 방배ART유스센터&반포종합사회복지관이 함께하는');   // 한글 뒤 &에서 이미 줄을 바꾼다
    expect(show('2026년 국가배터리순환클러스터실증화시설 사용자', ROOM.row)).toBe('2026년 국가|배터리순환|클러스터|실증화|시설 사용자');
    expect(show('대구행복진흥사회서비스원-사회복지공동모금회', ROOM.text)).toBe('대구행복진흥사회서비스원-|사회복지공동모금회');
  });
  it('13자 안 되는 덩어리와 띄어 쓴 글은 그대로', () => {
    for (const s of ['서울특별시립청소년센터 모집', '한국 대학생 제약 바이오 산업 협회', '제조업AI융합기반사업', '경상국립대·스타트업베이직·시드앤파트너스', 'a concept-to-venture deep-tech hackathon', 'Kalpa2026Hackathon가나다']) expect(show(s)).toBe(s);
  });
  it('글자는 하나도 안 바뀐다', () => {
    for (const s of ['인천광역시서해구시설관리공단 제19회', '20261228_오리지널_지원장르_홍길동_작품명.zip]', '국제수산박람회(보스턴ㆍ바르셀로나) 한국대학생제약바이오산업협회'])
      expect(keepParts(s).map((p) => p.text).join('')).toBe(s);
  });
  it('괄호 속 ㆍ 목록의 줄바꿈 자리는 지금처럼 모든 폭(soft 아님)', () => {
    expect(show('육성자금(제조업ㆍ지식산업ㆍ정보통신산업) 지원계획')).toBe('육성자금(제조업ㆍ¦지식산업ㆍ¦정보통신산업) 지원계획');
  });
});

describe('40KB 덜기는 좁은 화면 줄바꿈 자리를 글보다 먼저 던다', () => {
  it('넘치면 <wbr class="w">를 벗기고 글은 남긴다', () => {
    const page = '<main><h1>인천광역시<wbr class="w">서해구</h1><h2 id="body-h">공고 내용</h2><p class="sub">한국<wbr class="w">대학생제약바이오<wbr class="w">산업<wbr class="w">협회</p><p class="small body-src">원문</p></main>';
    const out = trimPage(page, new TextEncoder().encode(page).length - 40);
    expect(out).toContain('한국대학생제약바이오산업협회');
    expect(out).toContain('<h1>인천광역시<wbr class="w">서해구</h1>');
  });
});
