// SPEC §78 — PC 캘린더 창 자리, 닫은 뒤 테두리, 준비 상자의 복사 실패 한 줄
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { sheetSpot } from '../src/application/calendarSheet.ts';
import { copyFailShort } from '../src/application/toast.ts';
const B = { left: 178, right: 293, top: 270, bottom: 314 }, H = 242;

describe('AC-78-1 캘린더 창 자리', () => {
  it('아래로 16이 남으면 단추 밑 4', () => {
    expect(sheetSpot(B, H, 800)).toEqual({ left: 178, top: 318 });
    expect(sheetSpot(B, H, 318 + H + 16)).toEqual({ left: 178, top: 318 });
  });
  it('1이라도 모자라면 단추 오른쪽 16, 창 아래에서 16 위', () => {
    expect(sheetSpot(B, H, 318 + H + 15)).toEqual({ left: 309, top: 317 });
    expect(sheetSpot(B, H, 420)).toEqual({ left: 309, top: 162 });
  });
  it('창 높이로 가르지 않는다 — 높아도 단추가 아래쪽이면 옆', () => expect(sheetSpot({ ...B, top: 690, bottom: 734 }, H, 800)).toEqual({ left: 309, top: 542 }));
  it('상자가 꽉 차면 위로도 16', () => expect(sheetSpot(B, 228, 260)).toEqual({ left: 309, top: 16 }));
});
describe('AC-78-3 복사 실패 한 줄', () => {
  it('마우스와 손가락', () => {
    expect(copyFailShort(true)).toBe('복사하지 못했어요. 글을 끌어서 복사해 주세요');
    expect(copyFailShort(false)).toBe('복사하지 못했어요. 길게 눌러 복사해 주세요');
    expect(readFileSync('src/components/StartFrame.astro', 'utf8')).toContain('copyFailShort()');
  });
});
