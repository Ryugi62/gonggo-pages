// 12/27 — 옛 사파리 26.4 폭 320에서 쉼표·마침표만 줄 첫머리로 떨어진 글(9:16⏎, 만생종)⏎, creativity”⏎,). 앞 낱말과 한 덩어리여야 한다
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { keepParts, withStop } from '../src/domain/format.ts';
const held = (s: string) => withStop(keepParts(s)).filter((p) => p.keep).map((p) => p.text);
describe('쉼표와 마침표는 앞 낱말과 한 덩어리', () => {
  for (const [s, want] of [
    ['세로 9:16, 15초 내외로', '9:16,'],
    ['식용(조생종, 중생종, 만생종), 연맥', '만생종),'],
    ['결과물(웹·앱), 대면 발표', '앱),'],
    ['본선 진출(최대 3회 제공), 최대 두 팀', '제공),'],
    ['제출물(기획서, 별동영상). 상장', '별동영상).'],
    ['about “human creativity”, we ask', 'creativity”,'],
  ] as const) it(s, () => {
    expect(held(s)).toContain(want);
    expect(withStop(keepParts(s)).map((p) => p.text).join('')).toBe(s);
  });
  it('크롬이 줄을 바꾸는 자리(· / ~ - _ 뒤, + 앞)를 묶음이 삼키지 않는다', () => {
    for (const [s, want] of [['프로젝트(웹·앱·자동화), AI로', '자동화),'], ['사진(전신/상반신/클로즈업), 영상', '클로즈업),'], ['정왕동(정왕본동~정왕4동), 거북섬동', '정왕4동),'], ['the co-pilot/spotter).', 'spotter).'], ['이내(시설+운영자금), 농어업', '+운영자금),']] as const) {
      expect(held(s)).toContain(want);
      expect(withStop(keepParts(s)).map((p) => p.text).join('')).toBe(s);
    }
  });
  it('수의 쉼표, 영어 낱말 하나짜리 괄호, 쉼표 없는 닫는 괄호는 그대로', () => {
    expect(held('(IIIT), Bhagalpur')).toEqual(['(IIIT']);
    expect(held('공고 원문(지원사업 안내) 보기')).toEqual(['(지']);
  });
  it('서버 글과 화면이 그리는 글 모두 withStop을 거친다', () => {
    for (const f of ['src/components/Keep.astro', 'src/application/keepText.ts']) expect(readFileSync(f, 'utf8')).toContain('withStop(keepParts(');
  });
});
