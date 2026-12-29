// 12/23 정한 모양 — 부문 이름을 날짜 앞에, 대회 없는 PC 준비 화면, 한도 글 가운데, 복사 알림 자리와 글 (SPEC §71)
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { nameDue, dueText, trackLine, trackData, trackRest, attachTracks, rollRows, withTrack } from '../src/domain/tracks.ts';
import { whenText } from '../src/application/findFlow.ts';
import { cardMeta, prepInfoLine } from '../src/application/picksNav.ts';
import { teamCardText } from '../src/application/teamCard.ts';
import { rollChecker } from '../src/domain/checker.ts';
import { toastSpot, copyFailLine } from '../src/application/toast.ts';
import { readDeadlineTracks } from '../src/adapters/deadlineFixStore.ts';
import { readListings } from '../src/adapters/listingWriter.ts';

const all = readListings('data/listings.json').listings, tracks = readDeadlineTracks();
const at = (slug: string, today: string, hm?: string) => { const l = all.find((x) => x.slug === slug)!; return withTrack(l, tracks.get(l.url), today, hm); };
const KOAI = 'koai-2027-0526024d', MOCHI = '1-9d9ea7f9', AEL = 'g-08d518bb', D = '2026-12-23';
const src = (p: string) => readFileSync(p, 'utf8');

describe('AC-71-1 목록 글자', () => {
  it('부문 둘 — 이름을 날짜 앞에, 둘째 날짜는 해와 시각을 뺀다', () => {
    expect(dueText(at(KOAI, D), D)).toBe('고등부 2027년 1월 8일(금), 중등부 1월 24일(일) 마감');
    expect(dueText(at(MOCHI, D), D)).toBe('부문 2 댓글 이벤트 2027년 1월 3일(일) 23:59, 부문 1 피드·릴스 1월 10일(일) 마감');
  });
  it('셋 이상이면 둘까지 적고 나머지는 외 몇 개', () => {
    expect(dueText(at(AEL, D), D)).toBe('3월 경연 2027년 3월 2일(화) 18:00, 4월 경연 4월 20일(화) 외 3개 마감');
  });
  it('하나만 남으면 그 부문만, 해가 바뀌는 둘째 날짜는 해를 적는다', () => {
    expect(dueText(at(KOAI, '2027-01-09'), '2027-01-09')).toBe('중등부 1월 24일(일) 마감');
    expect(trackLine([{ label: '필수 과제', deadline: '2026-12-25' }, { label: '제출', deadline: '2027-01-24' }], D)).toBe('필수 과제 12월 25일(금), 제출 2027년 1월 24일(일)');
  });
  it('부문이 없는 공고와 상시는 전과 같다', () => {
    expect(dueText({ deadline: '2026-12-28', deadlineTime: '18:00' }, D)).toBe('12월 28일(월) 18:00 마감');
    expect(dueText({ deadline: null }, D)).toBe('상시 모집');
  });
});

describe('AC-71-2 찾기, 저장 목록, 맞는 대회, 준비 화면이 같은 글자', () => {
  const l = at(KOAI, D);
  const roll = (today: string) => rollRows([{ deadline: '2027-01-08' as string | null, deadlineTime: null as string | null }], attachTracks([['a']], new Map([['a', l.tracks!]])), today, '09:00')[0]!;
  it('추천 재료에 이름이 실려 목록 글자가 서버와 같다', () => {
    expect(whenText(roll(D), D)).toBe(dueText(l, D));
    expect(cardMeta({ ...roll(D), organizer: '주최' }, D)).toBe(`${dueText(l, D)} · 주최`);
  });
  it('한 줄로 잘리는 정보 줄은 첫 부문만', () => expect(prepInfoLine({ ...roll(D), tags: ['공모전'] }, D)).toBe('D-16 · 고등부 2027년 1월 8일(금) 마감 · 공모전'));
  it('날이 지나면 다음 부문', () => expect(whenText(roll('2027-01-09'), '2027-01-09')).toBe('중등부 1월 24일(일) 마감'));
  it('자격 찾기 자료도 지금 부문으로', () => {
    const r = rollChecker([{ s: 'a', n: 'a', c: '공모전', d: '2027-01-08', p: null, k: {} as never, ts: l.tracks }], '2027-01-09', '09:00')[0]!;
    expect(r.d).toBe('2027-01-24');
  });
  it('팀 카드의 마감에도 부문 이름', () => {
    const t = teamCardText({ slug: 'a', listing: { name: 'KOAI', url: 'https://x.kr', deadline: '2027-01-08', track: '고등부' }, recruit: { title: '', ideaLine: '' }, me: { nickname: '나', fields: [] }, peers: [], today: D, origin: 'https://x.kr' });
    expect(t).toContain('마감: 고등부 2027-01-08 (D-16)');
  });
});

it('AC-71-2 점검표 줄에 부문 이름, 상시와 다른 줄은 그대로', () => {
  expect(nameDue('마감: 2027-01-08 (D-16) — 하루 전 제출 목표', '고등부')).toBe('마감: 고등부 2027-01-08 (D-16) — 하루 전 제출 목표');
  expect(nameDue('마감: 상시 모집', '고등부')).toBe('마감: 상시 모집'); expect(nameDue('마감: 2027-01-08')).toBe('마감: 2027-01-08');
});

describe('AC-71-3 상세 둘째 줄부터', () => {
  it('남은 부문을 모두 한 줄씩, 끝에 까지', () => {
    const plain = (t: string) => t.replace(/\u2060/g, '').replace(/\u00a0/g, ' ');
    expect(trackRest(at(KOAI, D), D).map((x) => ({ ...x, text: plain(x.text) }))).toEqual([{ i: 1, text: '중등부 1월 24일(일)까지' }]);
    expect(trackRest(at(AEL, D), D)[0]!.text).toBe('4월 경연 4월\u00a020일\u2060(화)\u00a018:00까지'); // 좁은 폰에서 날짜와 시각이 한 줄
    expect(trackRest(at(AEL, D), D).map((x) => plain(x.text))).toEqual(['4월 경연 4월 20일(화) 18:00까지', '5월 경연 5월 18일(화) 18:00까지', '6월 12일 경연 6월 8일(화) 18:00까지', '6월 26일 경연 6월 22일(화) 18:00까지']);
    expect(trackRest(at(KOAI, '2027-01-09'), '2027-01-09')).toEqual([]);
    expect(trackRest({ deadline: '2027-01-01' }, D)).toEqual([]);
  });
  it('목록 자료는 부문마다 그때 보일 글자 전부', () => {
    expect((JSON.parse(trackData(at(KOAI, D), D, false)!) as string[][]).map((x) => x[2])).toEqual(['고등부 2027년 1월 8일(금), 중등부 1월 24일(일)', '중등부 2027년 1월 24일(일)']);
  });
});

describe('AC-71-5 복사 알림', () => {
  const v = { h: 800 };
  it('누른 버튼 아래 8, 버튼과 같은 폭', () => expect(toastSpot({ left: 855, top: 200, bottom: 252, width: 290 }, 40, v.h, true)).toEqual({ left: 855, top: 260, width: 290 }));
  it('글자 버튼은 왼쪽 끝만 맞춘다', () => expect(toastSpot({ left: 110, top: 200, bottom: 244, width: 120 }, 40, v.h, false)).toEqual({ left: 110, top: 252, width: null }));
  it('아래에 자리가 없으면 버튼 위 8', () => expect(toastSpot({ left: 110, top: 740, bottom: 784, width: 120 }, 40, v.h, false)).toEqual({ left: 110, top: 692, width: null }));
  it('마우스를 쓰는 기기에는 길게 누르라고 하지 않는다', () => {
    expect(copyFailLine('화면 글을 길게 눌러 복사해 주세요.', true)).toBe('복사하지 못했어요. 글을 끌어서 고른 뒤 복사해 주세요.');
    expect(copyFailLine('화면 글을 길게 눌러 복사해 주세요.', false)).toBe('복사하지 못했어요. 화면 글을 길게 눌러 복사해 주세요.');
    for (const f of ['StartFrame', 'DraftEditor', 'StartReview']) expect(src(`src/components/${f}.astro`), f).toContain('copyFailLine(');
    expect(src('src/application/teamHub.ts')).toContain('copyFailLine(');
  });
});

describe('AC-71-4 모양 규칙', () => {
  it('보여 줄 대회가 없는 PC 준비 화면은 두 칸 틀을 쓰지 않는다', () => expect(src('src/components/StartFrame.astro')).toMatch(/const nothing = \(\) => \{ \$\('sheet'\)\.hidden = true/));
  it('꽉 찬 버튼에 붙은 한도 글은 가운데', () => {
    expect(src('public/wide.css')).not.toMatch(/\.acts \.cta-below \{[^}]*text-align: left/);
    expect(src('src/components/StartFrame.astro')).toMatch(/\.nogw \{[^}]*text-align: center/);
  });
});
