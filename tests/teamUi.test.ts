import { seenRequests, markRequestsSeen } from '../src/application/teamClient.ts';
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { TEAM_FIELDS, TEAM_LIMITS, REPORT_REASONS } from '../src/domain/teamForm.ts';
import { FIELDS, LIMITS, REPORT_REASONS as SERVER_REASONS } from '../deploy/api/src/validate.mjs';

// SPEC §51 — 화면 소스 규칙·서버와 한도 일치·배포 설정 계약
const src = (f: string) => readFileSync(`src/components/${f}`, 'utf8');
const nginx = readFileSync('deploy/aws/nginx.conf', 'utf8');
const caddy = readFileSync('deploy/aws/gonggo.caddy', 'utf8');
const script = readFileSync('deploy/aws/deploy-team-api.sh', 'utf8');

describe('§51 서버·화면 한도 일치(한 곳이 바뀌면 여기서 깨진다)', () => {
  it('분야·신고 사유', () => {
    expect([...TEAM_FIELDS]).toEqual(FIELDS);
    expect([...REPORT_REASONS]).toEqual(SERVER_REASONS);
  });
  it('길이·개수 한도', () => {
    expect(TEAM_LIMITS.nicknameMin).toBe(LIMITS.nickname[0]);
    expect(TEAM_LIMITS.nicknameMax).toBe(LIMITS.nickname[1]);
    expect(TEAM_LIMITS.bio).toBe(LIMITS.bio);
    expect(TEAM_LIMITS.awards).toBe(LIMITS.awards);
    expect(TEAM_LIMITS.awardTitle).toBe(LIMITS.awardTitle);
    expect(TEAM_LIMITS.fields).toBe(LIMITS.fields);
    expect(TEAM_LIMITS.needFields).toBe(LIMITS.needFields);
    expect(TEAM_LIMITS.recruitTitle).toBe(LIMITS.recruitTitle);
    expect(TEAM_LIMITS.perDay).toBe(LIMITS.perDay);
  });
});

describe('§51 화면 소스 규칙', () => {
  it('스크립트가 요소를 만드는 화면은 전역 스타일', () => {
    for (const f of ['TeamHub.astro', 'TeamProfile.astro', 'TeamShared.astro']) expect(src(f)).toContain('<style is:global>');
  });
  it('주 색 버튼(btn primary)은 없고 하단 고정 CTA가 주 행동', () => {
    for (const f of ['TeamHub.astro', 'TeamProfile.astro']) { expect(src(f)).not.toContain('btn primary'); expect(src(f)).toContain('class="cta-bar"'); }
  });
  it('음수 margin·자체 그림자 없음', () => {
    for (const f of ['TeamHub.astro', 'TeamProfile.astro', 'TeamShared.astro']) { expect(src(f)).not.toMatch(/margin[^;:]*:\s*-\d/); expect(src(f)).not.toMatch(/box-shadow/); }
  });
  it('사용자 글은 innerHTML이 아니라 textContent로만 넣는다(HTML 이스케이프)', () => {
    for (const f of ['TeamHub.astro', 'TeamProfile.astro']) {
      const s = src(f).slice(src(f).indexOf('<script>'));
      expect(s).not.toMatch(/\.innerHTML\s*=/);
      expect(s).not.toContain('insertAdjacentHTML');
    }
  });
  it('외부로 나가는 오픈채팅 링크는 noopener noreferrer', () => { expect(src('TeamHub.astro')).toMatch(/class="btn secondary block tm-chat" target="_blank" rel="noopener noreferrer"/); });
  it('성별·학교·연락처·실명 칸이 없다', () => {
    const s = src('TeamProfile.astro') + src('TeamHub.astro');
    expect(s).not.toMatch(/type="tel"|type="email"|name="(gender|school|phone|realName)"|id="(gender|school|phone|realName)"/);
    const inputs = [...src('TeamProfile.astro').matchAll(/id="(\w+)" type="(?:text|url|checkbox)"/g)].map((m) => m[1]);
    expect(inputs.sort()).toEqual(['bio', 'chat', 'consent', 'nick']);
    expect(src('TeamProfile.astro')).toContain('받지 않아요');
  });
  it('동의 문구에 수집 항목·목적·삭제 즉시', () => {
    const s = src('TeamProfile.astro');
    expect(s).toContain('수집 항목과 목적에 동의해요');
    expect(s).toContain('삭제를 요청하면 바로 지워요');
  });
  it('로딩 스켈레톤·빈 상태 3D 그래픽·오류 원인+다시 하기', () => {
    const s = src('TeamHub.astro');
    expect(s).toContain('tm-sk');
    expect((s.match(/static\.toss\.im\/3d-emojis/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(s).toContain('role="alert"');
    expect(s).toContain('id="retry"');
  });
});

describe('§51 5회차 검수 반영(r13·r14·r15)', () => {
  const hub = () => src('TeamHub.astro');
  const prof = () => src('TeamProfile.astro');
  it('분야 고르기 단계는 #need 주소로 바꿔 둬서 후보에서 뒤로 1번이면 분야로 돌아온다', () => {
    expect(hub()).toContain("history.replaceState({}, '', '/team/#need')");
  });
  it('시트를 열면 떠 있던 안내(토스트)를 닫는다', () => {
    const s = hub(); const i = s.indexOf('function openSheet');
    expect(s.slice(i, i + 300)).toContain("$('toast').hidden = true");
  });
  it('수락된 후보 카드에 바로 오픈채팅 버튼', () => { expect(hub()).toMatch(/chat: c\.chatUrl/); });
  it('요청함 배지는 받은 요청 + 새로 수락된 보낸 요청', () => {
    expect(hub()).toContain('seenRequests()');
    expect(hub()).toContain("if (location.hash === '#reqs') markRequestsSeen(acceptedOut)");
    expect(hub()).toContain("acceptedOut.filter((id) => !seen.includes(id))");
    const data = new Map([['gk_team_seen', '{}']]);
    vi.stubGlobal('localStorage', { getItem: data.get.bind(data), setItem: data.set.bind(data) });
    try {
      expect(seenRequests()).toEqual([]);
      markRequestsSeen(['r0123456789ab']);
      expect(data.get('gk_team_seen')).toBe('["r0123456789ab"]');
      expect(seenRequests()).toEqual(['r0123456789ab']);
    } finally { vi.unstubAllGlobals(); }
  });
  it('시트 낱말은 버튼과 같게(차단하기)·거절은 거절하기', () => {
    expect(hub()).toContain('<b>차단하기</b>'); expect(hub()).not.toContain('이 분 숨기기');
    expect(hub()).toContain("'거절하기'");
  });
  it('빈 상태마다 다음 행동 버튼', () => {
    expect(hub()).toContain('id="empty-edit"'); expect(hub()).toContain('id="out-go"'); expect(hub()).toContain('id="in-go"');
  });
  it('프로필: 삭제는 빨간 글자 + 별도 확인 시트 · 기존 프로필은 동의 체크 유지 · 닉네임 오류는 칸 아래', () => {
    const s = prof();
    expect(s).toContain('tm-danger');
    expect(s).toContain('id="del-sheet"');
    expect(s).toMatch(/consent'?\)?\.checked = true/);
    expect(s).toContain('id="nick-err"');
  });
});

describe('§51 배포 설정 계약', () => {
  it('nginx: /api/team/ 프록시 · 변수 proxy_pass(컨테이너 없어도 기동) · 본문 8k · 속도 제한', () => {
    expect(nginx).toMatch(/location \^~ \/api\/team\/ \{[^}]*resolver 127\.0\.0\.11[^}]*set \$team_up http:\/\/gonggo-team:8090;[^}]*client_max_body_size 8k;[^}]*limit_req zone=teamapi[^}]*proxy_pass \$team_up;/);
    expect(nginx).toContain('limit_req_zone $http_x_forwarded_for zone=teamapi');
  });
  it('엣지 스니펫은 그대로(공고콕 호스트 블록만) — /api/ 는 이미 같은 nginx로 간다', () => {
    expect(caddy).toContain('reverse_proxy gonggo-web:80');
    expect(caddy).toContain('@keep path /cal/* /api/* /intent/*');
  });
  it('API 배포 스크립트: 시험 먼저·edge 네트워크·메모리 상한·데이터 볼륨·health 확인', () => {
    expect(script).toContain('node --test');
    expect(script).toContain('--network edge');
    expect(script).toContain('--memory 96m');   // 64m은 node 시작 정점 63.6MB로 여유 0.4MB(12/02 서버 실측)
    expect(script).toContain('-v $R/team-data:/data');
    expect(script).toContain('/api/team/health');
    expect(script).not.toMatch(/edge\/Caddyfile/);
  });
  it('Dockerfile: 의존성 0, 비루트, 데이터 경로', () => {
    const d = readFileSync('deploy/api/Dockerfile', 'utf8');
    expect(d).toContain('FROM node:24');
    expect(d).toContain('USER node');
    expect(d).not.toMatch(/npm (ci|install)/);
    expect(JSON.parse(readFileSync('deploy/api/package.json', 'utf8')).dependencies).toBeUndefined();
  });
});

describe('§51 6회차 검수(r18) 반영', () => {
  it('「차단·신고」는 강조 파랑이 아니라 보조 회색', () => {
    expect(readFileSync('src/components/TeamShared.astro', 'utf8') + readFileSync('src/components/TeamHub.astro', 'utf8')).toMatch(/\.tm-more-btn \{[^}]*color: var\(--sub\)/);
  });
  it('삭제 문구에 화면에 없는 말(모집)을 쓰지 않는다', () => {
    expect(readFileSync('src/components/TeamProfile.astro', 'utf8')).not.toContain('프로필·모집·');
  });
});

describe('§51 6회차 검수(r16) 반영', () => {
  const hub = () => readFileSync('src/components/TeamHub.astro', 'utf8');
  it('후보 카드: 칩·수상과 같은 말을 하는 이유 줄은 빼고, 차단·신고는 머리 줄 「⋯」 버튼(자리 고정)', () => {
    expect(hub()).toContain("!/^(필요 분야 일치|자기기재 수상)/.test(w)");
    expect(hub()).toMatch(/<div class="tm-head">[^\n]*tm-more-btn[^\n]*aria-label="차단·신고"/);
  });
  it('카드 사이는 얇은 선', () => { expect(hub()).toMatch(/\.tm-card \{[^}]*border-top: 1px solid var\(--line\)/); });
  it('필요 분야 고르기는 2열 격자(8개가 첫 화면에)', () => { expect(hub()).toMatch(/#need-opts \{[^}]*grid-template-columns: 1fr 1fr/); });
  it('탭을 바꾸면 안내(토스트)를 닫는다', () => { const s = hub(); const i = s.indexOf('const tab = '); expect(s.slice(i, i + 200)).toContain("$('toast').hidden = true"); });
});

describe('검수용 가짜 팀 API', () => {
  it('문법이 깨지지 않는다(깨지면 검수 조작이 전부 404·코드 오류로 보인다 — 12/02 실측)', () => {
    expect(() => new Function(readFileSync('tests/fixtures/teamMock.js', 'utf8'))).not.toThrow();
  });
});

describe('§51 7회차 검수(r19·r20·r21) 반영', () => {
  const hub = () => readFileSync('src/components/TeamHub.astro', 'utf8');
  it('받은 요청 줄은 받은 요청이 있을 때만(분야 화면 한 과업)', () => {
    expect(hub()).toContain('id="inbox-row" hidden');
    expect(hub()).toContain('받은 요청 ${n}건이 있어요');
  });
  it('후보 화면 맨 위 제목, 카드에 분야 3D 이모지', () => {
    expect(hub()).toContain('<h1 class="tm-title">팀원 찾기</h1>');
    expect(hub()).toContain('FIELD_EMOJI');
  });
  it('답 전 요청은 취소할 수 있다(후보·보낸 요청)', () => { expect((hub().match(/client\.cancel\(/g) ?? []).length).toBeGreaterThanOrEqual(2); });
  it('프로필 없음 화면에 3단계 안내', () => { expect(hub()).toContain('class="tm-steps"'); });
  it('프로필 분야도 2열 격자', () => { expect(readFileSync('src/components/TeamProfile.astro', 'utf8')).toMatch(/#my-fields \{[^}]*grid-template-columns: 1fr 1fr/); });
});

describe('§51 API 배포 스크립트 — 시작 경쟁', () => {
  it('health는 고정 2초 한 번이 아니라 최대 10회 재시도(12/02 재배포 때 2초 안에 못 떠 거짓 실패)', () => {
    const sc = readFileSync('deploy/aws/deploy-team-api.sh', 'utf8');
    expect(sc).toMatch(/for i in \$\(seq 1 10\)/);
    expect(sc).not.toContain('sleep 2\ndocker exec gonggo-team wget');
  });
});

describe('§51 8회차 검수(r23·r24) 반영', () => {
  const hub = () => readFileSync('src/components/TeamHub.astro', 'utf8');
  it('분야 그림은 실측 200 코드만(1F4A1은 static.toss.im 403 — 12/02 curl), 못 불러오면 기본 그림', () => {
    expect(hub()).not.toContain("'1F4A1'");
    expect(hub()).toContain("기획: '1F9E0'");
    expect(hub()).toMatch(/onerror = \(\) => \{[^}]*1F642/);
  });
  it('후보 카드의 요청 버튼은 오른쪽 작은 버튼(첫 화면에 후보 더)', () => {
    expect(hub()).toMatch(/\.tm-acts \.tm-main \{[^}]*flex: none/);
  });
  it('「분야 바꾸기」는 오른쪽 기준선에 맞춘다', () => { expect(hub()).toMatch(/\.tm-summary \.tm-link \{[^}]*padding-right: 0/); });
});

describe('§51 9회차 — 8회차 검수(r22) 반영', () => {
  it('분야 화면은 분야 고르기만(모집 제목 입력은 뺀다 — 화면 어디에도 안 보이는 칸)', () => {
    expect(readFileSync('src/components/TeamHub.astro', 'utf8')).not.toContain('id="need-title"');
  });
});

describe('§51 10회차 — 9회차 검수(gk9a·gk9b·gk9c) 반영', () => {
  const hub = () => readFileSync('src/components/TeamHub.astro', 'utf8');
  it('후보 카드: 상태·주 버튼을 이름 줄로(첫 화면에 후보 3명), 분야 태그는 회색 배지', () => {
    expect(hub()).toMatch(/<div class="tm-head">[^\n]*class="btn secondary tm-main"[^\n]*tm-more-btn/);
    expect(hub()).toMatch(/\.tm-chip \{[^}]*background: var\(--card\)/);
  });
  it('프로필 저장 뒤 팀 화면에서 「저장했어요」 알림', () => {
    expect(readFileSync('src/components/TeamProfile.astro', 'utf8')).toContain("location.href = teamPathWithListing('/team/?saved=1', ");   // 목적지 그대로(/team/?saved=1) + §65 고른 공고 ?g= 이어 붙임
    expect(hub()).toContain('프로필을 저장했어요');
  });
  it('삭제 문장은 확인 시트에만(본문과 반복 금지)', () => {
    const s = readFileSync('src/components/TeamProfile.astro', 'utf8');
    expect((s.match(/주고받은 요청이 바로 지워지고/g) ?? []).length).toBe(1);
  });
});

describe('§51 10회차 — 받은 요청 수락·거절 한 줄', () => {
  it('받은 요청은 거절하기·수락하기가 같은 줄', () => { expect(readFileSync('src/components/TeamHub.astro', 'utf8')).toContain("q('.tm-acts').append(no, yes)"); });
});

describe('§51 11회차 — 10회차 검수(gk10a·gk10b·gk10c) 반영', () => {
  const hub = () => readFileSync('src/components/TeamHub.astro', 'utf8');
  const prof = () => readFileSync('src/components/TeamProfile.astro', 'utf8');
  const shared = () => readFileSync('src/components/TeamShared.astro', 'utf8');
  it('시트는 뒤로 가기로 닫힌다(시트를 열 때 기록 한 칸)', () => {
    expect(hub()).toContain('pushSheet()'); expect(prof()).toContain('pushSheet()');
  });
  it('고정 바가 없을 때 토스트는 화면 맨 아래(행을 가리지 않게)', () => { expect(shared()).toContain('body:not(:has(.cta-bar:not([hidden]))) .tm-toast'); });
  it('선택 상자는 흰 바탕+테두리(회색 채움 상자 걷기)', () => { expect(shared()).toMatch(/\.tm-opt \{[^}]*border: 1px solid var\(--line\)[^}]*background: var\(--bg\)/); });
  it('수상 분야 기본 선택 상자(select) 없음 — 내 첫 분야로 표시', () => { expect(prof()).not.toContain('<select'); });
  it('문구: 오픈채팅 열기·후보 보러 가기·분야 바꾸기 하나로', () => {
    expect(hub()).toContain('오픈채팅 열기'); expect(hub()).not.toContain('오픈채팅으로 이동');
    expect(hub()).not.toContain('후보에게 요청 보내러 가기'); expect(hub()).not.toContain('필요한 분야 바꾸기');
  });
  it('「내 프로필」 입구는 후보 화면에(14회차: 분야 화면 컨트롤 ≤8 위해 분야 화면에선 뺌)', () => { expect(hub()).toContain('href="/team/me/"'); });
});

describe('§51 12회차 — 11회차 검수 반영', () => {
  const hub = () => readFileSync('src/components/TeamHub.astro', 'utf8');
  it('받은 요청 줄은 분야 선택지 아래(질문과 선택지 사이에 끼지 않게)', () => {
    expect(hub().indexOf('id="inbox-row"')).toBeGreaterThan(hub().indexOf('id="need-opts"'));
  });
  it('분야 화면 3D 그래픽', () => { expect(hub()).toMatch(/<section id="need"[^>]*>\s*<img[^>]*u1F91D/); });
});

describe('§51 13회차 — 12회차 검수 반영', () => {
  const hub = () => readFileSync('src/components/TeamHub.astro', 'utf8');
  it('「후보 보러 가기」는 글자 버튼(오픈채팅 열기가 묻히지 않게)', () => {
    expect(hub()).toContain('class="tm-link" id="in-go"'); expect(hub()).toContain('class="tm-link" id="out-go"');
  });
  it('구분은 얇은 선(끊긴 회색 막대 없음)', () => { expect(hub()).toMatch(/\.tm-more \{[^}]*border-top: 1px solid var\(--line\)/); });
});

describe('§51 14회차 — 13회차 검수(gk13a·gk13b·gk13c) 반영', () => {
  const hub = () => readFileSync('src/components/TeamHub.astro', 'utf8');
  it('분야 화면은 분야 고르기만(내 프로필 행은 후보 화면에만) + 꺼진 버튼 이유 한 줄', () => {
    expect(hub()).not.toContain('id="need-me"');
    expect(hub()).toContain('id="need-hint"');
  });
  it('받은 요청 맥락은 「상대가 찾는 분야」', () => { expect(hub()).toContain('상대가 찾는 분야 · '); });
  it('빈 후보 화면에서 위쪽 「분야 바꾸기」 링크는 숨긴다(버튼과 두 번 반복 금지)', () => { expect(hub()).toContain("$('edit-need').hidden = none"); });
});

describe('§51 15회차 — 14회차 검수 반영', () => {
  const shared = () => src('TeamShared.astro');
  it('글자 버튼은 숨김이 먹고(빈 상태 「분야 바꾸기」 한 번만), 본문 왼쪽 선에 맞춘다(gk14a·gk14b)', () => {
    expect(shared()).toMatch(/\.tm-link\[hidden\] \{ display: none; \}/);
    expect(shared()).toMatch(/\.tm-link \{[^}]*padding: 0;/);
  });
  it('PC 알림도 본문 폭 가운데 아래 — 오른쪽 아래 버튼을 덮지 않게(gk14b)', () => {
    expect(shared()).not.toMatch(/right: 24px; bottom: 24px/);
  });
});

describe('§51 17회차 — 16회차 검수(gk16b·gk16c, 15회차 gk15c) 반영', () => {
  const hub = () => src('TeamHub.astro');
  const me = () => src('TeamProfile.astro');
  it('차단은 한 번 더 묻는다 — 확인 단계 #sheet-block 의 #do-block-yes 에서만 실행(gk15c·gk16b)', () => {
    expect(hub()).toMatch(/<div id="sheet-block" class="rows" hidden>/);
    expect(hub()).toMatch(/\$\('do-block-yes'\)\.addEventListener\('click', async/);
    expect(hub()).toMatch(/\$\('do-block'\)\.addEventListener\('click', \(\) => \{ \$\('sheet-main'\)\.hidden = true; \$\('sheet-block'\)\.hidden = false;/);
  });
  it('수집 동의는 회색 채움 상자 대신 위 선으로 구분(gk14c·gk16b·gk16c)', () => {
    expect(me()).toMatch(/\.tm-consent \{[^}]*border-top: 1px solid var\(--line\);/);
    expect(me()).not.toMatch(/\.tm-consent \{[^}]*background: var\(--card\)/);
  });
});
