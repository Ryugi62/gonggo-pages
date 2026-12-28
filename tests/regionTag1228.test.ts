import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { fixRegionTag } from '../src/domain/regionTag.ts';
import { healRegionTag, mergeListings } from '../src/application/mergeListings.ts';
import { exportPublicListings } from '../src/application/exportPublicListings.ts';
import type { PublicListing } from '../src/domain/listing.ts';

const all = (JSON.parse(readFileSync('data/listings.json', 'utf8')) as { listings: PublicListing[] }).listings;

test('시도가 틀린 꼬리표는 바로 뒤 시군구의 시도로', () => {
  expect(fixRegionTag('[대구] 유성구 2026년 하반기 디지털 골목상점')).toBe('[대전] 유성구 2026년 하반기 디지털 골목상점');
  expect(fixRegionTag('[경남] 경산시 2026년 여성친화기업')).toBe('[경북] 경산시 2026년 여성친화기업');
  expect(fixRegionTag('[경북] 군위군 2026년')).toBe('[대구] 군위군 2026년');
});
test('맞는 것, 여러 시도에 있는 이름, 묶음, 시군구가 아닌 낱말은 그대로', () => {
  for (const n of ['[대전] 유성구 2026년', '[대구] 군위군 2026년', '[대전] 서구 2026년', '[울산] 동구 2026년', '[경남] 고성군 2026년', '[강원] 고성군 2026년', '[경기] 광주시 2026년', '[부산] 강서구 2026년',
    '[전남광주] 담양군 2026년', '[대구ㆍ경북] 경산시 2026년', '[경기] 남양주시 2027년 서울국제식품산업대전', '[광주] 2026년 하남산업단지', '[대구] 2026년 유성구 이전기업', '[대구] 유성구청장배 대회'])
    expect(fixRegionTag(n)).toBe(n);
});
test('새 공고와 이미 실린 쪽 모두 지역까지 고치고 주소는 그대로', () => {
  const url = 'https://www.bizinfo.go.kr/sii/siia/selectSIIA200Detail.do?pblancId=PBLN_000000000124890', name = '[대구] 유성구 2026년 하반기 디지털 골목상점 참여업소 모집 공고';
  const fresh = exportPublicListings([{ state: '후보', kind: '지원사업', name, url, due_date: null, due: '상시', note: '' }] as never, '2026-12-28').listings[0]!;
  expect([fresh.name.slice(0, 4), fresh.constraints.region]).toEqual(['[대전]', '대전']);
  const old = { ...fresh, slug: '2026-c63847b3', name, constraints: { ...fresh.constraints, region: '대구' as const } };
  const [m] = mergeListings([old], [fresh], [], { keepPrev: true });
  expect([m!.slug, m!.name.slice(0, 4), m!.constraints.region]).toEqual(['2026-c63847b3', '[대전]', '대전']);
});
test('실린 자료에 어긋난 꼬리표 0, 유성구 공고는 대전', () => {
  expect(all.filter((l) => healRegionTag(l) !== l).map((l) => l.slug)).toEqual([]);
  expect(all.find((l) => l.slug === '2026-c63847b3')?.constraints.region).toBe('대전');
});
