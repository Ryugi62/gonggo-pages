// 12/08 웹 4회차 검수 r1(72점) 감점 반영 — 글자는 전부 core 키, 문 쪽 새 글자 0.
// 순수 판정은 시험이, 화면 배선은 소스 검사가 잡는다.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { NO_ANSWERS } from '@gonggokok/core';
import { cleanTitle, serializeFind, parseFind, FIND_PAGE } from '../src/application/findFlow.ts';

const src = (p: string) => readFileSync(p, 'utf8');
const frame = src('src/components/StartFrame.astro');
const picks = src('src/components/StartPicks.astro');
const find = src('src/components/FindScreen.astro');
const me = src('src/components/MeScreen.astro');

describe('1 카드·목록 제목 — core cleanName', () => {
  it('꼬리표·마감 괄호·이모지를 걷는다', () => {
    expect(cleanTitle('[데이콘] 건강 AI 경진대회 (~12/21)')).toBe('건강 AI 경진대회');
    expect(cleanTitle('🥟 [한입중국어] 크루 모집 🇨🇳 ✨ (한입중국어)')).not.toMatch(/\[|🥟|✨/);
  });
  it('맞는 대회 카드는 titleNameFull(7회차 r1, 카드·상세·준비 같은 이름)·찾기 행은 cleanTitle을 쓰고 2줄에서 말줄임', () => {
    expect(picks).toContain('titleNameFull(');
    expect(picks).toMatch(/\.pick \.t \{[^}]*-webkit-line-clamp: 2/);
    expect(find).toContain('cleanTitle(');
    expect(find).toMatch(/#list-wrap \.row \.rt b \{[^}]*-webkit-line-clamp: 2/);
    expect(src('src/components/RelatedRows.astro')).toContain('cleanTitle(');
  });
  it('D 배지 칸은 고정 폭', () => {
    expect(find).toMatch(/#list-wrap \.bd \{[^}]*width: 56px/);
  });
});

describe('2 준비 화면 C·B — 한 과업', () => {
  it('순서: 제목 → 상태 줄 → 배지 → 평가항목 → 더 보기 안(목차·점검표·AI 점검 링크)', () => {
    const b = frame.slice(frame.indexOf('<article id="body"'), frame.indexOf('id="locked"'));
    const at = (s: string) => b.indexOf(s);
    expect(at('id="title"')).toBeGreaterThan(-1);
    expect(at('id="title"')).toBeLessThan(at('id="title-note"'));
    expect(at('id="title-note"')).toBeLessThan(at('id="title-forbid"'));
    expect(at('id="title-forbid"')).toBeLessThan(at('id="src-badge"'));
    expect(at('id="src-badge"')).toBeLessThan(at('id="crit"'));
    expect(at('id="crit"')).toBeLessThan(at('id="more-d"'));
    for (const id of ['outline', 'checks', 'copy-ai']) expect(at(`id="${id}"`)).toBeGreaterThan(at('id="more-d"'));
  });
  it('주 버튼 1개 · 후기 틀 행·다른 공고 행은 준비 화면에 없다', () => {
    expect(frame).not.toContain('review-link');
    expect(frame).not.toContain('수상했어요');
    expect(frame).not.toContain('다른 공고 준비 틀');
    expect((frame.match(/id="copy-md"/g) ?? []).length).toBe(1);
  });
  it('후기 틀 행은 내 정보로 — 링크 대상·글자 그대로', () => {
    expect(me).toContain('href="/start/review/"');
    expect(me).toContain('수상했어요 — 후기 틀 만들기');
  });
  it('B 금지 줄은 강조(제목 바로 아래)', () => {
    expect(frame).toMatch(/\.title-forbid \{[^}]*font-weight: 700/);
    expect(frame).toContain("'title-forbid'");
  });
});

describe('3 준비 화면 로딩 — 스켈레톤(제목 줄 + 항목 3줄)', () => {
  it('글자 한 줄 대신 스켈레톤 줄 4개', () => {
    const sk = frame.slice(frame.indexOf('id="skeleton"'), frame.indexOf('<section id="draft"'));
    expect((sk.match(/class="sk /g) ?? []).length).toBe(4);
    expect(frame).not.toContain('초안을 만들고');
  });
});

describe('4 찾기 — 복원·맨 위로', () => {
  it('상태 직렬화·복원(검색어·칩·순서·불러온 개수·위치)', () => {
    const raw = serializeFind({ text: 'AI', chip: 'contest', sort: 'late', shown: 90 }, 2392);
    expect(parseFind(raw)).toEqual({ state: { text: 'AI', chip: 'contest', sort: 'late', due: 'all', shown: 90 }, y: 2392 });   // 마감 범위(due)는 5회차에서 더해졌다
  });
  it('깨진 값·범위 밖은 안전하게', () => {
    expect(parseFind(null)).toBeNull();
    expect(parseFind('{x')).toBeNull();
    const p = parseFind(JSON.stringify({ text: 3, chip: 'zzz', sort: 'x', shown: 1, y: 'a' }))!;
    expect(p.state).toEqual({ text: '', chip: 'all', sort: 'soon', due: 'all', shown: FIND_PAGE });
    expect(p.y).toBeNull();
  });
  it('되살리기 전에는 저장하지 않는다(기본값 덮어쓰기 방지) · 브라우저 자동 복원 끔', () => {
    expect(find).toContain("scrollRestoration = 'manual'");
    expect(find).toMatch(/if \(!ready\) return;/);
  });
  it('위로 스크롤하면 맨 위로 — 입력 이벤트 없이도(스크립트 스크롤 포함)', () => {
    const l = src('src/layouts/Layout.astro');
    expect(l).not.toContain('Date.now()-u<1500');
    expect(l).toContain('aria-label="맨 위로"');
  });
});

describe('5 맞는 대회', () => {
  it('카드 이름이 상세로 가고 카드 전체가 눌린다', () => {
    expect(picks).toMatch(/\.pick \.t a::after \{[^}]*position: absolute; inset: 0/);
    expect(picks).toMatch(/\.pick \{[^}]*position: relative/);
  });
  it('옆 카드 단서 16px — 카드 폭 100% − 28px(간격 12 + 단서 16, 웹 6회차 r1 W2가 4회차 「조각 0」를 뒤집음)', () => {
    expect(picks).not.toMatch(/flex: 0 0 calc\(100% - 28px\)/);   // 8회차: 다음 카드 조각 0 — 카드는 한 장 가득
  });
  it('답 없이 들어오면 제목도 NO_ANSWERS.title', () => {
    expect(picks).toContain('NO_ANSWERS.title');
    expect(NO_ANSWERS.title).toBe('맞는 대회를 골라 드릴게요');
  });
});

describe('6 내 정보 — 해지 방법 펼침 표시', () => {
  it('summary에 오른쪽 화살표(Chevron) 없음, 아래 방향 표시 + 펼치면 위', () => {
    const s = me.slice(me.indexOf('<details class="cancel">'), me.indexOf('</details>'));
    expect(s).not.toContain('<Chevron');
    expect(me).toMatch(/details\.cancel > summary::after/);
    expect(me).toMatch(/details\.cancel\[open\] > summary::after/);
  });
});
