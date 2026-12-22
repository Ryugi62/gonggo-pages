import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { MEET_MODES, MIX_PREFS, GRADES, GENDERS, REGIONS, GENDER_CONSENT, IDEA_LINE_LABEL, IDEA_LINE_MAX, rankCandidates, parseMatchPrefs, publicPrefs } from '@gonggokok/core';
import { TEAM_LIMITS } from '../src/domain/teamForm.ts';
import { LIMITS } from '../deploy/api/src/validate.mjs';
import { createTeamClient, type TeamIo } from '../src/application/teamClient.ts';
import { teamCardText, pickListingSlug } from '../src/application/teamCard.ts';

// SPEC §52 빈칸 2·3·4 — 팀 선택 조건·아이디어 한 줄·팀 카드
describe('서버·화면 한도 일치', () => {
  it('아이디어 한 줄 60자, 문구는 core와 같은 값', () => {
    expect(TEAM_LIMITS.ideaLine).toBe(LIMITS.ideaLine);
    expect(TEAM_LIMITS.ideaLine).toBe(IDEA_LINE_MAX);
    expect(IDEA_LINE_LABEL).toBe('이 공모전에 낼 내 아이디어 한 줄 (선택)');
  });
});

describe('후보 정렬 — 지금 동작 유지(수상 순위 먼저), 같은 점수 안에서만 조건', () => {
  const awards = (n: number) => Array.from({ length: n }, () => ({ field: '디자인', title: '상', verified: false }));
  it('조건이 더 맞아도 수상이 많은 후보가 앞', () => {
    const me = parseMatchPrefs({ meet: '대면', region: '경남' });
    const r = rankCandidates({ needFields: ['디자인'], prefs: me }, [
      { id: 'p1', fields: ['디자인'], awards: [], prefs: parseMatchPrefs({ meet: '대면', region: '경남' }) },
      { id: 'p2', fields: ['디자인'], awards: awards(1), prefs: parseMatchPrefs({ meet: '온라인', region: '서울' }) },
    ]);
    expect(r.map((x) => x.candidate.id)).toEqual(['p2', 'p1']);
  });
  it('수상이 같으면 조건 맞는 후보가 앞', () => {
    const me = parseMatchPrefs({ region: '경남' });
    const r = rankCandidates({ needFields: ['디자인'], prefs: me }, [
      { id: 'p1', fields: ['디자인'], awards: [], prefs: parseMatchPrefs({ region: '서울' }) },
      { id: 'p9', fields: ['디자인'], awards: [], prefs: parseMatchPrefs({ region: '경남' }) },
    ]);
    expect(r.map((x) => x.candidate.id)).toEqual(['p9', 'p1']);
    expect(r[0].why.join()).toContain('같은 지역(경남)');
  });
  it('비공개 성별은 칩에 나오지 않는다', () => {
    expect(publicPrefs(parseMatchPrefs({ meet: '온라인', gender: '여', genderPublic: false }))).toEqual(['온라인']);
    expect(publicPrefs(parseMatchPrefs({ gender: '여', genderPublic: true }))).toEqual(['여']);
  });
});

describe('팀 API 클라이언트 — 모집 아이디어 한 줄', () => {
  it('saveRecruit이 ideaLine을 함께 보낸다(없으면 빈 글)', async () => {
    const calls: { body: unknown }[] = [];
    const io: TeamIo = { fetch: async (_u, i) => { calls.push({ body: JSON.parse(String(i?.body)) }); return { status: 200, ok: true, json: async () => ({ recruit: {} }) } as Response; }, getItem: () => null, setItem: () => {}, random: (n) => new Uint8Array(n) };
    const c = createTeamClient(io);
    await c.saveRecruit(['개발'], '', '소상공인 가격 비교');
    await c.saveRecruit(['개발']);
    expect(calls[0].body).toEqual({ needFields: ['개발'], title: '', ideaLine: '소상공인 가격 비교', listingSlug: null, listingName: null });   // §64 공고 없는 모집 = 공고 두 키 null
    expect(calls[1].body).toEqual({ needFields: ['개발'], title: '', ideaLine: '', listingSlug: null, listingName: null });
  });
});

describe('팀 카드(지금까지 정한 것 정리)', () => {
  const listing = { name: 'AI 아이디어 공모전', url: 'https://ex.org/a', deadline: '2026-12-10' };
  it('공고·역할·마감·준비 틀 링크, 연락처는 없다', () => {
    const t = teamCardText({ slug: 'a-1', listing, recruit: { title: '', ideaLine: '가격 비교' }, me: { nickname: '새벽개발자', fields: ['개발'] }, peers: [{ nickname: '디자인러', fields: ['디자인'] }], today: '2026-12-02', origin: 'https://gonggo.oaksoo.com' });
    expect(t).toContain('AI 아이디어 공모전');
    expect(t).toContain('공고: AI 아이디어 공모전');
    expect(t.split('\n')[0]).toBe('[공고콕 팀 카드]');   // 공고 이름은 한 번만
    expect(t.indexOf('아이디어: 가격 비교')).toBeGreaterThan(t.indexOf('- 디자인러'));   // 역할 아래 아이디어
    expect(t).toContain('2026-12-10 (D-8)');
    expect(t).toContain('아이디어: 가격 비교');
    expect(t).toContain('- 새벽개발자 — 개발');
    expect(t).toContain('- 디자인러 — 디자인');
    expect(t).toContain('준비 틀: https://gonggo.oaksoo.com/start/frame/?g=a-1');
    expect(t).not.toContain('open.kakao.com');
  });
  it('공고를 못 고른 채 들어오면 모집 제목과 준비 틀 입구로 만든다', () => {
    const t = teamCardText({ slug: null, listing: null, recruit: { title: '해커톤 팀', ideaLine: '' }, me: { nickname: '가나', fields: ['기획'] }, peers: [], today: '2026-12-02', origin: 'https://gonggo.oaksoo.com' });
    expect(t).toContain('해커톤 팀');
    expect(t).toContain('준비 틀: https://gonggo.oaksoo.com/start/');
    expect(t).not.toContain('아이디어:');
  });
  it('공고 slug는 주소 > 저장값 > 최근에 연 틀 순으로 고른다', () => {
    expect(pickListingSlug('?g=a', 'b', ['c'])).toBe('a');
    expect(pickListingSlug('', 'b', ['c'])).toBe('b');
    expect(pickListingSlug('', null, ['c', 'd'])).toBe('d');
    expect(pickListingSlug('', null, [])).toBeNull();
    expect(pickListingSlug(`?g=${'x'.repeat(300)}`, null, [])).toBeNull();
  });
});

describe('화면 소스 — 프로필 선택 조건', () => {
  const s = readFileSync('src/components/TeamProfile.astro', 'utf8');
  it('대면/온라인·광역 지역(17)·학년·성비 선호, 모두 선택', () => {
    for (const m of MEET_MODES) expect(s).toContain('MEET_MODES');
    expect(s).toContain('REGIONS');
    expect(REGIONS).toHaveLength(17);
    expect(s).toContain('GRADES');
    expect(s).toContain('MIX_PREFS');
    expect(s).toContain('PREFS_NOTE');
    expect(MIX_PREFS).toEqual(['상관없음', '같은 성별', '섞어서']);
    expect(GRADES).toHaveLength(5);
    expect(GENDERS).toEqual(['여', '남']);
  });
  it('성별은 기본 꺼짐 토글 + 동의 문구, 켤 때만 저장', () => {
    expect(s).toContain('GENDER_CONSENT');
    expect(GENDER_CONSENT).toContain('끄면 바로 지워요');
    expect(s).toMatch(/id="gender-on" type="checkbox" role="switch"(?![^>]*checked)/);
    expect(s).toMatch(/genderPublic: on/);
  });
  it('정확한 학교·연락처 칸은 추가하지 않는다', () => {
    expect(s).not.toMatch(/type="(tel|email)"|id="(school|phone)"/);
  });
});

describe('화면 소스 — 허브(아이디어 한 줄·조건 칩·팀 카드)', () => {
  const s = readFileSync('src/components/TeamHub.astro', 'utf8');
  it('아이디어 한 줄 선택 입력(60자)과 문구', () => {
    expect(s).toContain('IDEA_LINE_LABEL');
    expect(s).toMatch(/id="idea"[^>]*maxlength=\{TEAM_LIMITS\.ideaLine\}/);
  });
  it('후보·요청 카드에 조건 칩(publicPrefs)과 아이디어 한 줄', () => {
    expect(s).toContain('publicPrefs');
    expect(s).toContain('tm-pchip');
    expect(s).toContain('ideaLine');
  });
  it('수락한 뒤 「지금까지 정한 것 정리」 → 복사·공유(navigator.share 없으면 복사)', () => {
    expect(s).toContain('지금까지 정한 것 정리');
    expect(s).toContain('teamCardText');
    expect(s).toMatch(/navigator\.share/);
    expect(s).toContain('id="card-copy"');
    expect(s).toContain('id="card-share"');
    expect(s).toContain('팀 카드 복사하기');
  });
});

describe('검수 r1 — 팀 카드 공고 없으면 「공고 원문」 줄 없음', () => {
  it('공고 없음: 원문 줄 없음(홈을 원문으로 가리키지 않는다)', () => {
    const t = teamCardText({ slug: null, listing: null, recruit: { title: '해커톤 팀', ideaLine: '' }, me: { nickname: '가나', fields: ['기획'] }, peers: [], today: '2026-12-02', origin: 'https://gonggo.oaksoo.com' });
    expect(t).not.toContain('공고 원문');
  });
  it('공고 있음: 원문 줄 유지', () => {
    const t = teamCardText({ slug: 'a', listing: { name: 'A', url: 'https://ex.org/a', deadline: null }, recruit: { title: '', ideaLine: '' }, me: { nickname: '가나', fields: ['기획'] }, peers: [], today: '2026-12-02', origin: 'https://gonggo.oaksoo.com' });
    expect(t).toContain('공고 원문: https://ex.org/a');
  });
});

describe('3회차 r1 — 팀 카드 시트·활동 지역', () => {
  const hub = readFileSync('src/components/TeamHub.astro', 'utf8');
  const me = readFileSync('src/components/TeamProfile.astro', 'utf8');
  it('「팀 카드 복사하기」는 채운 파랑 주 버튼', () => {
    expect(hub).not.toContain('btn secondary" id="card-copy"');
    expect(hub).toMatch(/\.card-main \{[^}]*background: var\(--btn\)[^}]*color: var\(--on-brand\)/);
  });
  it('활동 지역 칩 17개는 접힌 한 행(선택값 표시)으로', () => {
    expect(me).toContain('class="tm-reg"');
    expect(me).toContain('id="region-val"');
  });
});

describe('4회차 r1 — 팀 조건 접힘', () => {
  it('팀 조건은 처음엔 접힘(숨은 항목을 보조 글자로 알림)', () => {
    const me = readFileSync('src/components/TeamProfile.astro', 'utf8');
    expect(me).not.toMatch(/id="prefs" open>/);
    expect(me).toContain('만나는 방식·지역·학년·성비·성별 공개');
  });
  it('오픈채팅 형식 오류는 blur·저장 시도 뒤에만, 활동 지역 화살표는 접힘 ˅', () => {
    const me = readFileSync('src/components/TeamProfile.astro', 'utf8');
    expect(me).toMatch(/addEventListener\('blur'/);
    expect(me).toContain('tried');
    expect(me).toMatch(/\.tm-reg summary::after/);
    expect(me).toContain('활동 지역(시·도)');
  });
});

describe('5회차 — 팀 화면 위계·하단 고정부', () => {
  const me = readFileSync('src/components/TeamProfile.astro', 'utf8');
  const hub = readFileSync('src/components/TeamHub.astro', 'utf8');
  it('등록 안내는 하단 고정 바 안·흰 배경, 본문 아래 여백은 바 높이 + 24', () => {
    expect(me).toMatch(/<div class="cta-bar" id="cta-bar"[^>]*><p class="small save-hint"/);
    expect(readFileSync('src/layouts/Layout.astro', 'utf8')).toMatch(/\.cta-bar \{[^}]*background: var\(--bg\)/);   // 20회차 r1: 고정 바 흰 바탕은 Layout 한 곳
    expect(me).toMatch(/#me \{ padding-bottom: 1[6-9]\dpx|#me \{ padding-bottom: 2\d\dpx/);
  });
  it('활동 지역 값은 오른쪽 정렬', () => { expect(me).toMatch(/\.tm-reg summary b \{[^}]*margin-left: auto/); });
  it('후보 조건은 칩이 아니라 회색 한 줄', () => {
    expect(hub).toContain("join(' · ')");
    expect(hub).not.toContain("c.className = 'tm-pchip'");
  });
});

describe('5회차 r3 — 동의 문구에 팀 조건·성별 칩 비활성 표시', () => {
  const me = readFileSync('src/components/TeamProfile.astro', 'utf8');
  it('동의 문구에 만나는 방식·지역·학년·성비(선택)와 성별은 켤 때만', () => {
    const consent = /<label class="tm-consent">[\s\S]*?<\/label>/.exec(me)![0];
    expect(consent).toContain('만나는 방식·지역·학년·성비');
    expect(consent).toContain('성별은 켤 때만');
  });
  it('성별 스위치가 꺼져 있으면 여·남 칩은 보이되 비활성', () => {
    expect(me).not.toMatch(/id="gender-pick"[^>]* hidden/);
    expect(me).toMatch(/\.tm-pc:disabled/);
    expect(me).toMatch(/disabled = !/);
  });
});
