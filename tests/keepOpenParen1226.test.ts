// 12/26 — 사파리 26.4가 폭 320에서 「국제수산박람회(」 다음 줄 「보스턴ㆍ…」로 가른다. 여는 괄호를 다음 한 글자와 묶되, 칸이 아니라 글로(inline) 감싼다
import { describe, it, expect } from 'vitest';
import { keepParts } from '../src/domain/format.ts';

const open = (s: string) => keepParts(s).filter((p) => p.inline).map((p) => p.text);
describe('여는 괄호는 다음 글자와 한 줄', () => {
  it('제목 속 괄호, 겹친 괄호, 영어, 대괄호', () => {
    expect(open('2027 국제수산박람회(보스턴ㆍ바르셀로나) 참가기업 모집')).toEqual(['(보']);
    expect(open('참여기업 모집 공고(전북해외통상거점센터(베트남))')).toEqual(['(전', '(베트남))']);   // 12/26 겹친 닫는 괄호는 괄호 통째로
    expect(open('모집 수정 공고(FOODEX JAPAN)')).toEqual(['(FOODEX']);
    expect(open('[공고] 「백년나이트 : WICKED」')).toEqual(['[공', '「백']);
  });
  it('이미 한 덩어리인 낱말 속 괄호와 날짜는 그 덩어리로 둔다', () => {
    expect(open('대학(원)생 접수 1월 3일(일) 17:00')).toEqual([]);
  });
  it('괄호 뒤 띄어쓰기는 다음 글자까지 묶고(해당자 ▶ ( 15세), 빈 괄호는 안 묶는다', () => {
    expect(open('해당자 ▶ ( 15세~39세 이하 청년 )')).toEqual(['( 15', '청년 )']);   // 닫는 괄호 앞 띄어쓰기도 묶음(12/26 디자이너)
    expect(open('빈 괄호()')).toEqual([]);
  });
  it('글자는 하나도 안 바뀐다', () => {
    for (const s of ['국제수산박람회(보스턴ㆍ바르셀로나)', '공고(전북(베트남))']) expect(keepParts(s).map((p) => p.text).join('')).toBe(s);
  });
});

import { trimPage } from '../src/application/detailBody.ts';
describe('40KB 덜기는 여는 괄호 묶음도 글보다 먼저 던다', () => {
  it('<nobr>를 벗겨 글은 남긴다', () => {
    const page = '<main><h1>국제수산박람회<wbr><nobr>(보</nobr>스턴)</h1><h2 id="body-h">공고 내용</h2><p class="sub">본문 줄</p><p class="small body-src">원문</p></main>';
    const out = trimPage(page, new TextEncoder().encode(page).length - 5);
    expect(out).not.toContain('<nobr>');
    expect(out).not.toContain('<wbr>');
    expect(out).toContain('국제수산박람회(보스턴)');
    expect(out).toContain('본문 줄');
  });
});
describe('접은 공고 내용의 묶음은 끝에서부터 하나씩 던다', () => {
  it('넘친 만큼만 벗기고 앞 묶음은 남긴다', () => {
    const body = Array.from({ length: 6 }, (_, i) => `<p class="sub">줄${i} <span class="nb">1월 ${i + 1}일(월)</span></p>`).join('');
    const page = `<main><h2 id="body-h">공고 내용</h2><details class="fold body-more" id="body-more">${body}</details><p class="small body-src">원문</p></main>`;
    const out = trimPage(page, new TextEncoder().encode(page).length - 30);
    expect(out).toContain('<span class="nb">1월 1일(월)</span>');
    expect(out).not.toContain('<span class="nb">1월 6일(월)</span>');
    expect(out).toContain('1월 6일(월)');
  });
});
describe('덜 때 괄호 묶음을 날짜 묶음보다 먼저 던다', () => {
  it('괄호 묶음만 벗겨 맞으면 날짜 묶음은 남는다', () => {
    const page = `<main><h2 id="body-h">공고 내용</h2><details class="fold body-more" id="body-more"><p class="sub">장소<wbr><nobr>(서</nobr>울) <span class="nb">1월 2일(월)</span></p></details><p class="small body-src">원문</p></main>`;
    const out = trimPage(page, new TextEncoder().encode(page).length - 5);
    expect(out).not.toContain('<nobr>');
    expect(out).toContain('<span class="nb">1월 2일(월)</span>');
  });
});
describe('괄호 뒤 덩어리는 괄호까지 한 덩어리', () => {
  const kept = (s: string) => keepParts(s).filter((p) => p.keep).map((p) => [p.text, !!p.inline]);
  it('수·날짜·낱말 속 괄호가 이어지면 그 덩어리(칸)로', () => {
    expect(kept('주 최대 14시간(144,480원), 월')).toEqual([['(144,480원)', false]]);
    expect(kept('공고(대학(원)생)')).toEqual([['(대학(원)생)', false]]);
    expect(kept('2027년 2월 1일(월) (온라인)')).toEqual([['2월 1일(월)', false], ['(온', true]]);
  });
});
describe('괄호 뒤 영어 낱말은 가르지 않는다', () => {
  it('(NGO 통째로, 12자 넘는 낱말은 첫 글자만', () => {
    expect(open('비영리단체(NGO) 모집')).toEqual(['(NGO)']);   // 12/26 덩어리에 붙은 닫는 괄호도 함께
    expect(open('(Photography Competition)')).toEqual(['(Photography']);
    expect(open('(Internationalization)')).toEqual(['(I']);
  });
});
describe('띄어쓰기 없는 긴 괄호 속 ㆍ 목록은 ㆍ 뒤에서 줄을 바꿀 수 있다', () => {
  const show = (s: string) => keepParts(s).map((p) => (p.brk && !p.inline && !p.soft ? '|' : p.text)).join('');   // 좁은 화면 전용 긴 이름 이음매(soft)는 keepLongWord1226에서 본다
  it('괄호부터 띄어쓰기까지 긴 덩어리만 가르고 짧은 것은 그대로', () => {
    expect(show('육성자금(제조업ㆍ지식산업ㆍ정보통신산업) 지원계획')).toBe('육성자금(제조업ㆍ|지식산업ㆍ|정보통신산업) 지원계획');
    expect(show('기업(가ㆍ나) 모집')).toBe('기업(가ㆍ나) 모집');
    expect(show('공고 (서울ㆍ부산 지역 기업 모집)')).toBe('공고 (서울ㆍ부산 지역 기업 모집)');
    expect(show('공고(시군구연고산업육성사업ㆍ스마트 기술 컨설팅)')).toBe('공고(시군구연고산업육성사업ㆍ|스마트 기술 컨설팅)');
  });
  it('겹친 여는 괄호도 다음 글자와 묶는다', () => {
    expect(open('금 500만 원(〈개인〉 포함)')).toEqual(['(〈개']);
  });
});
describe('괄호 앞 줄바꿈 자리는 한글 뒤에만', () => {
  const brk = (s: string) => keepParts(s).filter((p) => p.inline).map((p) => !!p.brk);
  it('한글 뒤는 주고, 숫자·영어·띄어쓰기 뒤는 안 준다', () => {
    expect(brk('국제수산박람회(보스턴ㆍ바르셀로나)')).toEqual([true]);
    expect(brk('1920×1080(가로)')).toEqual([false]);
    expect(brk('네트워크 1939(일구삼구)')).toEqual([false]);
    expect(brk('공고 (서울)')).toEqual([false]);
  });
});
describe('긴 ㆍ 목록 괄호를 닫는 괄호 뒤 한글은 닫는 괄호와 한 줄', () => {
  it('「등)에」는 묶고, 짧은 괄호 뒤는 그대로', () => {
    expect(open('메뉴판(국제운송ㆍ디자인ㆍ인증ㆍ전시회ㆍ특허ㆍ지재권 등)에 맞게')).toEqual(['(국', ')에']);
    expect(open('기업(가ㆍ나)에')).toEqual(['(가']);
    expect(keepParts('메뉴판(국제운송ㆍ디자인ㆍ인증ㆍ전시회ㆍ특허ㆍ지재권 등)에 맞게').map((p) => p.text).join('')).toBe('메뉴판(국제운송ㆍ디자인ㆍ인증ㆍ전시회ㆍ특허ㆍ지재권 등)에 맞게');
  });
});
describe('40KB 덜기는 비슷한 공고 끝 줄(셋 남김)을 괄호 묶음보다 먼저 던다(12/26 디자이너 순서)', () => {
  const li = (n: number) => `<li data-row-deadline="2027-01-0${n}"><a class="row">비슷한 공고 ${n} 이름이 꽤 길어요 이름이 꽤 길어요</a></li>`;
  const head = '<main><h1>국제수산박람회<wbr><nobr>(보</nobr>스턴)</h1><h2 id="body-h">공고 내용</h2><p class="sub">장소<wbr><nobr>(서</nobr>울) <span class="nb">1월 2일(월)</span></p><p class="small body-src">원문</p>';
  it('넷 이상이면 끝 줄을 먼저 덜고 괄호·날짜 묶음은 남긴다', () => {
    const page = `${head}<ul class="rel rows" data-rows="rel">${[1, 2, 3, 4, 5].map(li).join('')}</ul></main>`;
    const out = trimPage(page, new TextEncoder().encode(page).length - 10);
    expect(out).toContain('<nobr>(보</nobr>');
    expect(out).toContain('<nobr>(서</nobr>');
    expect(out).toContain('<span class="nb">1월 2일(월)</span>');
    expect(out).toContain('비슷한 공고 4');
    expect(out).not.toContain('비슷한 공고 5');
  });
  it('셋까지만 덜고, 그래도 넘치면 괄호 묶음을 벗긴다(글은 남김)', () => {
    const page = `${head}<ul class="rel rows" data-rows="rel">${[1, 2, 3, 4, 5].map(li).join('')}</ul></main>`;
    const out = trimPage(page, new TextEncoder().encode(page).length - 2 * new TextEncoder().encode(li(5)).length - 5);
    expect((out.match(/<li /g) ?? []).length).toBe(3);
    expect(out).toContain('장소');
    expect(out).toContain('<span class="nb">1월 2일(월)</span>');
    expect(out.match(/<nobr>/g)?.length ?? 0).toBeLessThan(2);
  });
  it('셋 이하면 줄은 그대로 두고 괄호부터', () => {
    const page = `${head}<ul class="rel rows" data-rows="rel">${[1, 2, 3].map(li).join('')}</ul></main>`;
    const out = trimPage(page, new TextEncoder().encode(page).length - 5);
    expect((out.match(/<li /g) ?? []).length).toBe(3);
    expect(out).toContain('<span class="nb">1월 2일(월)</span>');
  });
});
