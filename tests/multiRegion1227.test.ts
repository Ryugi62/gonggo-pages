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
  it('검수 막힘 1: ㆍ·/로 이은 것, 지역 거주자·지역 중기업, 통합특별시, 꼬리표 묶음, 권 이름', () => {
    expect(parseConstraints('대구ㆍ경북ㆍ전북 지역 중기업, 소기업, 소상공인', '').regions).toEqual(['대구', '전북', '경북']);
    expect(parseConstraints('만 19~29세 서울/경기 청년 누구나', '').regions).toEqual(['서울', '경기']);
    expect(parseConstraints('광주ㆍ전남통합특별시 소재 중소기업', '').regions).toEqual(['광주', '전남']);
    expect(parseConstraints('(충청권) 충남, 충북, 대전, 세종 + 상시근로자 20인 이상인 중소기업', '[충남ㆍ충북ㆍ대전ㆍ세종] 2026년 중소기업 AI훈련확산센터').regions).toEqual(['대전', '세종', '충북', '충남']);
    expect(parseConstraints('대상: 부산·경남 지역 거주자 및 지역 대학생', '').regions).toEqual(['부산', '경남']);
    expect(parseConstraints('서울·경기 지역 거주자 2002년생~ 2008년생', '').regions).toEqual(['서울', '경기']);
    expect(parseConstraints('-30세 미만 수도권 거주 청년', '').regions).toEqual(['서울', '인천', '경기']);
  });
  it('읽지 않는 것: 우대 사항, 비수도권, 청년 기본 조례, 활동 지역, 고등학교 출신', () => {
    const none = (q: string) => { const c = parseConstraints(q, ''); return [c.region, c.regions ?? null]; };
    expect(none('외국인 우대 사항 : 대구·경북 지역 거주자(외국인 유학생 포함) / 타 지역 거주자')).toEqual([null, null]);
    expect(none('별도 참가 자격 제한 없음 청년, 비수도권 거주자에게 가점')).toEqual([null, null]);
    expect(none('서울특별시 청년 기본 조례에 따른 청년 (만 19세 ~ 39세)')).toEqual([null, null]);
    expect(none('인천, 경기 지역에서 10개월간 지속적인 활동이 가능한 대학(원) 재학생')).toEqual([null, null]);
    expect(none('부산·울산·경남지역에 소재한 고등학교 출신')).toEqual([null, null]);
  });
  it('실린 자료의 막힘 1 여섯 쪽: 제주 사람은 안 맞음', async () => {
    const { listings } = JSON.parse((await import('node:fs')).readFileSync('data/listings.json', 'utf8'));
    for (const s of ['2026-47977238', 'g-1b2ddde0', '2026-11adce25', '2026-ai-1397c860', 'g-8f143a8b', '2027-re-sso-3f993794']) {
      const l = listings.find((x: { slug: string }) => x.slug === s);
      expect(l.constraints.regions?.length, s).toBeGreaterThan(1);
      expect(matchListing(l.constraints, who('제주')), s).toBe('안 맞음');
      expect(matchListing({ ...l.constraints, unsure: false }, { ...who(l.constraints.regions[0]), age: 25 }), s).not.toBe('안 맞음');
    }
  });
  it('태어난 해로만 적힌 나이는 접수 해 기준 나이로(RE:SSO, bornAge1227)', () => {
    const c = parseConstraints('서울·경기 지역 거주자 2002년생~ 2008년생', '', 2027);
    expect([c.minAge, c.maxAge, c.unsure]).toEqual([18, 25, undefined]);
    expect(matchListing(c, who('서울'))).toBe('안 맞음');
    expect(matchListing(c, { ...who('서울'), age: 22 })).toBe('맞음');
    expect(matchListing(c, { ...who('제주'), age: 22 })).toBe('안 맞음');
  });
});
