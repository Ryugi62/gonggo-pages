// 12/27 #462c — 여러 시도를 묶은 자격은 지역 하나로 좁히지 않되(841c045), 비우지도 않는다. 비우면 다른 지역 사람에게도 맞음이 나왔다(/g/2026-19cb801d/ 대구·경북 소재, 서울 사업자 → 맞음).
import { describe, expect, it } from 'vitest';
import { parseConstraints } from '../src/domain/eligibility.ts';
import { matchListing, type Profile } from '../src/domain/match.ts';

const who = (region: string | null): Profile => ({ age: 30, student: false, region, business: '사업자' });

describe('여러 시도 묶음 자격(#462c)', () => {
  it('묶은 지역을 모두 담는다', () => {
    expect(parseConstraints('대구·경북 소재 엔젤투자를 희망하는 7년이내 창업기업', '').regions).toEqual(['대구', '경북']);
    expect(parseConstraints('중소기업(서울, 인천, 경기, 강원 소재)', '').regions).toEqual(['서울', '인천', '경기', '강원']);
    expect(parseConstraints('대구, 경북소재 기업', '').regions).toEqual(['대구', '경북']);
    expect(parseConstraints('부산 소재 기업 또는 울산 소재 기업', '').regions).toEqual(['부산', '울산']);
    expect(parseConstraints('경상북도 소재 기업', '')).toMatchObject({ region: '경북' });
    expect(parseConstraints('경상북도 소재 기업', '').regions ?? null).toBeNull();
    expect(parseConstraints('옛 전라남도 지역에 소재할 것 ※ 옛 광주광역시 소재 기업은 신청 제외대상임', '').regions ?? null).toBeNull();
  });
  it('묶은 지역 밖 사람은 안 맞음, 안 사람은 맞음, 지역 모르면 확인 필요', () => {
    const c = parseConstraints('대구·경북 소재 엔젤투자를 희망하는 7년이내 창업기업', '');
    expect(matchListing(c, who('서울'))).toBe('안 맞음');
    expect(matchListing(c, who('대구'))).toBe('맞음');
    expect(matchListing(c, who('경북'))).toBe('맞음');
    expect(matchListing(c, who(null))).toBe('확인 필요');
  });
  it('실린 자료의 대구·경북 세 쪽도 지역을 담는다', async () => {
    const { listings } = JSON.parse((await import('node:fs')).readFileSync('data/listings.json', 'utf8'));
    for (const s of ['2026-19cb801d', '2026-452c2701', '2026-e92a376e']) {
      const l = listings.find((x: { slug: string }) => x.slug === s);
      expect(l.constraints.regions, s).toEqual(['대구', '경북']);
      expect(matchListing(l.constraints, who('서울')), s).toBe('안 맞음');
    }
  });
});
