// 12/26 — 40KB 덜기: 글과 묶음을 덜기 전에 똑같이 박힌 스크립트부터 파일로. 같은 판의 자격 읽는 규칙(§84)
import { describe, expect, it } from 'vitest';
import { hoistScript, hoistStyle } from '../src/application/detailBody.ts';
import { keepParts, withStop } from '../src/domain/format.ts';
import { parseConstraints } from '../src/domain/eligibility.ts';

describe('hoistScript', () => {
  const js = `(function(){${'x();'.repeat(400)}})();`;
  const page = `<main><p class="sub">피아노<wbr><nobr>(스</nobr>타인웨이)</p><script>short()</script><script>${js}</script></main>`;
  it('넘친 쪽은 가장 긴 스크립트만 같은 자리에서 파일로 부른다. 글과 묶음은 그대로', () => {
    let saved = '';
    expect(hoistScript(page, (s) => { saved = s; return '/_astro/page.1.js'; }, 200)).toBe(page.replace(`<script>${js}</script>`, '<script src="/_astro/page.1.js"></script>'));
    expect(saved).toBe(js);
  });
  it('안 넘친 쪽과 긴 스크립트가 없는 쪽은 한 글자도 안 바뀐다', () => {
    const no = () => { throw new Error('저장하면 안 됨'); };
    expect(hoistScript(page, no)).toBe(page);
    expect(hoistScript('<script>a()</script>', no, 5)).toBe('<script>a()</script>');
  });
});

describe('hoistStyle(§110 AC-110-7)', () => {
  const css = '.a{color:red}'.repeat(100), page = `<style>.b{}</style><style>${css}</style><p>공고 내용</p>`;
  it('넘친 쪽은 가장 긴 스타일만 같은 자리에서 파일로 부르고 글은 그대로다', () => {
    expect(hoistStyle(page, () => '/_astro/page.1.css', 200)).toBe('<style>.b{}</style><link rel="stylesheet" href="/_astro/page.1.css"><p>공고 내용</p>');
    expect(hoistStyle(page, () => { throw new Error('저장하면 안 됨'); })).toBe(page);
  });
});

describe('자격 읽기(§84 AC-84-3)', () => {
  const region = (q: string) => parseConstraints(q, '참여기업 모집').region;
  it('여러 시도를 묶으면 지역 하나로 좁히지 않는다', () => {
    for (const q of ['중소기업(서울, 인천, 경기, 강원 소재)', '대구·경북 거주 청년', '대전ㆍ세종 소재 기업', '대구, 경북소재 기업', '부산 소재 기업 또는 울산 소재 기업']) expect(region(q)).toBeNull();
  });
  it('하나면 그 지역, 못 내는 지역은 조건이 아니다', () => {
    expect(region('경상북도 소재 기업')).toBe('경북');
    expect(region('경남 지역에 소재한 중소기업')).toBe('경남');
    expect(region('옛 전라남도 지역에 소재할 것 ※ 옛 광주광역시 소재 기업은 신청 제외대상임')).toBe('전남');
  });
  it('업종제한 없음은 누구나가 아니다', () => {
    expect(parseConstraints('광주 지역 5인~49인 중소기업(업종제한 없음)', '')).toMatchObject({ open: false, business: ['사업자'] });
    expect(parseConstraints('참가 자격 제한 없음', '').open).toBe(true);
  });
});

describe('이모지 앞 괄호', () => {
  it('이모지를 반으로 가르지 않는다', () => {
    for (const t of ['CineSynth (🎬 AI Film)', '[𝐃𝐄𝐋𝐇𝐈 대회]', '모집 (🎨)']) {
      const parts = keepParts(t).map((p) => p.text);
      expect(parts.join('')).toBe(t);
      for (const p of parts) expect(p.isWellFormed()).toBe(true);
    }
  });
});

describe('덩어리 뒤 마침표', () => {
  it('마침표까지 한 덩어리, 글자는 그대로', () => {
    const t = '이 공고의 마감은 2027년 4월 16일(금)이에요.', parts = withStop(keepParts(t));
    expect(parts.map((p) => p.text).join('')).toBe(t);
    expect(parts.at(-1)!.text.endsWith('이에요.')).toBe(true);
    expect(parts.at(-1)!.keep).toBe(true);
  });
});
