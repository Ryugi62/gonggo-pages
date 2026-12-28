// SPEC §107 — 원 사이트가 제목 앞 시도를 잘못 단 것(「[대구] 유성구 …」)을 바로 뒤 시군구로 고친다. 순수.
import { CITY_SIDO, type Region } from './eligibility.ts';

/** 한 시도에만 있는 자치구. 동구·서구·중구·남구·북구·강서구, 고성군·광주시처럼 두 시도에 있는 이름은 정하지 못하니 넣지 않는다 */
const GU_SIDO: [Region, string][] = [
  ['서울', '종로 용산 성동 광진 동대문 중랑 성북 강북 도봉 노원 은평 서대문 마포 양천 구로 금천 영등포 동작 관악 서초 강남 송파 강동'],
  ['부산', '영도 부산진 동래 해운대 사하 금정 연제 수영 사상'],
  ['대구', '수성 달서'], ['인천', '미추홀 연수 남동 부평 계양'], ['광주', '광산'], ['대전', '유성 대덕'],
];
const TOWN = new Map<string, Region>([
  ...GU_SIDO.flatMap(([r, s]) => s.split(' ').map((n) => [`${n}구`, r] as [string, Region])),
  ...CITY_SIDO.flatMap(([r, s]) => s.split(' ').flatMap((n) => [`${n}시`, `${n}군`, `${n}특례시`].map((x) => [x, r] as [string, Region]))),
  ['기장군', '부산'], ['달성군', '대구'], ['강화군', '인천'], ['옹진군', '인천'], ['울주군', '울산'],
]);
const HEAD = /^(\s*\[)(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)(\]\s*)([가-힣]{2,5}(?:시|군|구))(?=[\s(ㆍ·,]|$)/;

/** 시도 하나짜리 꼬리표 바로 뒤가 다른 시도의 시군구면 꼬리표를 그 시도로. 묶음([전남광주], [대구ㆍ경북])은 그대로 */
export function fixRegionTag(name: string): string {
  const m = HEAD.exec(name), r = m && TOWN.get(m[4]!);
  return m && r && r !== m[2] ? `${m[1]}${r}${m[3]}${name.slice(m[0].length - m[4]!.length)}` : name;
}
