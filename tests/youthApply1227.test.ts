// SPEC §85 AC-85-10 — 온통청년에서 처음 들어오는 상시 정책은 신청 근거가 있을 때만 싣는다
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { judgeApply, readConfirmed, readMethod, readPage, type YouthPolicy } from '../scripts/youth-apply-lib.ts';
import { dropNoApply, type YouthReader } from '../scripts/youth-apply.ts';
import { mergeListings } from '../src/application/mergeListings.ts';
import { readListings } from '../src/adapters/listingWriter.ts';
import { isOpen } from '../src/domain/freshness.ts';
import type { PublicListing } from '../src/domain/listing.ts';

type Row = { open: boolean; said: string; kind: string; row: YouthPolicy; pages: Record<string, string> };
const table: Row[] = JSON.parse(readFileSync('tests/fixtures/youthApply1227.json', 'utf8'));
const DAY = '2026-12-27';
const sure = readConfirmed(readFileSync('data/youth-apply.jsonl', 'utf8'), DAY);
const judge = (r: Row) => judgeApply(r.row, Object.values(r.pages), DAY).kind;

describe('12/27 사람이 가른 73개와 규칙', () => {
  it('뺀 35개는 규칙만으로도 하나도 안 실린다', () => {
    expect(table.length).toBe(73);
    expect(table.filter((r) => !r.open).length).toBe(35);
    expect(table.filter((r) => !r.open && judge(r) === 'open').map((r) => r.row.PLCY_NM)).toEqual([]);
  });
  it('둔 38개 가운데 32개는 규칙이 신청 근거를 찾고, 6개는 걸린 주소에 근거가 없어 사람이 확인한 줄로 둔다', () => {
    const miss = table.filter((r) => r.open && judge(r) !== 'open').map((r) => r.row.DOCID!);
    expect(miss.length).toBe(6);
    expect(miss.filter((id) => !sure.has(id))).toEqual([]);
  });
});

describe('신청 방법 글 읽기', () => {
  it.each([
    ['읍면동 행정복지센터 신청접수', 'open'], ['(온라인) 정부24 (방 문) 읍·면·동 주민센터', 'open'], ['지원대학 4곳 대상(개인 신청 불가)', 'org'],
    ['도내 대학이 충청북도 RISE 사업계획서 작성‧응모', 'org'], ['※ 신청 및 일정 추후 공지', 'unknown'], ['27년 이후 사업 추진 예정', 'unknown'],
  ])('%s → %s', (t, kind) => expect(readMethod(t)?.kind).toBe(kind));
  it.each(['해당없음', '-', '별도 문의', '홈페이지 참고(각 프로그램별 상이)'])('%s 는 근거가 아니다', (t) => expect(readMethod(t)).toBeNull());
  it('쪽의 빈 신청방법 칸과 메뉴 글은 근거가 아니다', () => {
    expect(readPage('신청기간 - 신청방법 - 운영기관명 시 연고구단(FN세종) 신청사이트 - 담당자 세종시청')).toBeNull();
    expect(readPage('지방세 환급 신청방법 취득세 신고 및 주택 취득 안내 취득세 신고 납부 안내')).toBeNull();
    expect(readPage('신청방법 1. 온라인 신청(복지로 www.bokjiro.go.kr)')?.kind).toBe('open');
  });
});

describe('새 정책이 들어올 때', () => {
  const base = readListings('data/listings.json').listings.find((l) => l.name.includes('금왕산단'))!;
  const mk = (n: number, name: string): PublicListing => ({ ...base, slug: `t-${n}`, name, rolling: true, deadline: null, url: `https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/2027010100540099900${n}` });
  const hall = mk(1, '새솔동 청년문화센터 건립사업'), rent = mk(2, '새솔동 청년 이사비 지원'), stats = mk(3, '새솔시 청년 네트워크 지원');
  const P = (l: PublicListing, more: Partial<YouthPolicy> = {}): YouthPolicy => ({ DOCID: /(\d+)$/.exec(l.url)![1], PLCY_NM: l.name, APLY_PRD_SE_CD: '상시', ...more });
  const reader: YouthReader = { policies: async () => [P(hall), P(rent, { PLCY_APLY_MTHD_CN: '주민센터 방문 신청', REF_URL_ADDR1: 'https://city.example/move?id=2' }), P(stats, { REF_URL_ADDR1: 'https://city.example/youth?id=1' })], page: async (u) => (u.includes('move') ? `청년 이사비 지원 안내 ${'글 '.repeat(150)}` : '청년 네트워크 소개') };
  vi.spyOn(console, 'log').mockImplementation(() => {});

  it('신청할 것이 없는 새 정책은 열린 목록에서 빠지고, 신청 방법이 있는 것은 실린다', async () => {
    // 고치기 전에는 셋 다 상시 모집으로 실렸다
    expect(mergeListings([], [hall, rent, stats]).filter((l) => isOpen(l, DAY)).length).toBe(3);
    const got = mergeListings([], await dropNoApply([hall, rent, stats], [], [], DAY, reader));
    expect(got.filter((l) => isOpen(l, DAY)).map((l) => l.name)).toEqual([rent.name]);
  });
  it('이미 실린 쪽과 다른 곳의 공고는 묻지도 빼지도 않는다', async () => {
    const other = { ...hall, slug: 'o', url: 'https://example.org/hall' }, ask = vi.fn(reader.policies);
    expect(await dropNoApply([hall, other], [hall], [], DAY, { ...reader, policies: ask })).toEqual([hall, other]);
    expect(await dropNoApply([{ ...hall, url: `${hall.url}?isNew=N` }], [hall], [], DAY, { ...reader, policies: ask })).toHaveLength(1);
    expect(ask).not.toHaveBeenCalled();
  });
  it('주관 기관 주소로 들어온 온통청년 정책도 이름으로 찾아 본다', async () => {
    const l = { ...hall, url: 'https://city.example/' };
    expect(await dropNoApply([l], [], [{ name: l.name, kind: '지원사업', due: '상시', due_date: null, url: l.url, state: '후보', source: 'youthcenter.go.kr curl' }], DAY, reader)).toEqual([]);
  });
  it('목록을 못 읽으면 새 정책은 다음 회차로 미룬다', async () => {
    expect(await dropNoApply([rent], [], [], DAY, { ...reader, policies: async () => { throw new Error('끊김'); } })).toEqual([]);
  });
  it('사람이 확인한 줄은 until이 지나면 근거가 아니다', () => {
    expect(sure.has('20261004005400113867')).toBe(true);
    expect(readConfirmed(readFileSync('data/youth-apply.jsonl', 'utf8'), '2027-01-06').has('20261004005400113867')).toBe(false);
  });
});
