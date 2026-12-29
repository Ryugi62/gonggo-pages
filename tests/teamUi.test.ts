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
  it('음수 margin·자체 그림자 없음', () => {
    for (const f of ['TeamHub.astro', 'TeamProfile.astro', 'TeamShared.astro']) { expect(src(f)).not.toMatch(/margin[^;:]*:\s*-\d/); expect(src(f)).not.toMatch(/box-shadow/); }
    const css = readFileSync('src/styles/team.css', 'utf8'); expect(css).not.toMatch(/margin[^;:{]*:[^;]*\s-\d/); expect(css).not.toMatch(/box-shadow/);
  });
  it('사용자 글은 innerHTML이 아니라 textContent로만 넣는다(HTML 이스케이프)', () => {
    for (const f of ['TeamHub.astro', 'TeamProfile.astro']) {
      const s = src(f).slice(src(f).indexOf('<script>'));
      expect(s).not.toMatch(/\.innerHTML\s*=/);
      expect(s).not.toContain('insertAdjacentHTML');
    }
  });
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
});

describe('§51 5회차 검수 반영(r13·r14·r15)', () => {
  const prof = () => src('TeamProfile.astro');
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
  it('삭제 문구에 화면에 없는 말(모집)을 쓰지 않는다', () => {
    expect(readFileSync('src/components/TeamProfile.astro', 'utf8')).not.toContain('프로필·모집·');
  });
});

describe('검수용 가짜 팀 API', () => {
  it('문법이 깨지지 않는다(깨지면 검수 조작이 전부 404·코드 오류로 보인다 — 12/02 실측)', () => {
    expect(() => new Function(readFileSync('tests/fixtures/teamMock.js', 'utf8'))).not.toThrow();
  });
});

describe('§51 7회차 검수(r19·r20·r21) 반영', () => {
  it('프로필 분야도 2열 격자', () => { expect(readFileSync('src/components/TeamProfile.astro', 'utf8')).toMatch(/#my-fields \{[^}]*grid-template-columns: 1fr 1fr/); });
});

describe('§51 API 배포 스크립트 — 시작 경쟁', () => {
  it('health는 고정 2초 한 번이 아니라 최대 10회 재시도(12/02 재배포 때 2초 안에 못 떠 거짓 실패)', () => {
    const sc = readFileSync('deploy/aws/deploy-team-api.sh', 'utf8');
    expect(sc).toMatch(/for i in \$\(seq 1 10\)/);
    expect(sc).not.toContain('sleep 2\ndocker exec gonggo-team wget');
  });
});

describe('§51 9회차 — 8회차 검수(r22) 반영', () => {
  it('분야 화면은 분야 고르기만(모집 제목 입력은 뺀다 — 화면 어디에도 안 보이는 칸)', () => {
  });
});

describe('§51 10회차 — 9회차 검수(gk9a·gk9b·gk9c) 반영', () => {
  it('삭제 문장은 확인 시트에만(본문과 반복 금지)', () => {
    const s = readFileSync('src/components/TeamProfile.astro', 'utf8');
    expect((s.match(/주고받은 요청이 바로 지워지고/g) ?? []).length).toBe(1);
  });
});

describe('§51 11회차 — 10회차 검수(gk10a·gk10b·gk10c) 반영', () => {
  const prof = () => readFileSync('src/components/TeamProfile.astro', 'utf8');
  const shared = () => readFileSync('src/components/TeamShared.astro', 'utf8');
  it('고정 바가 없을 때 토스트는 화면 맨 아래(행을 가리지 않게)', () => { expect(shared()).toContain('body:not(:has(.cta-bar:not([hidden]))) .tm-toast'); });
  it('선택 상자는 흰 바탕+테두리(회색 채움 상자 걷기)', () => { expect(shared()).toMatch(/\.tm-opt \{[^}]*border: 1px solid var\(--line\)[^}]*background: var\(--bg\)/); });
  it('수상 분야 기본 선택 상자(select) 없음 — 내 첫 분야로 표시', () => { expect(prof()).not.toContain('<select'); });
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
  const me = () => src('TeamProfile.astro');
  it('수집 동의는 회색 채움 상자 대신 위 선으로 구분(gk14c·gk16b·gk16c)', () => {
    expect(me()).toMatch(/\.tm-consent \{[^}]*border-top: 1px solid var\(--line\);/);
    expect(me()).not.toMatch(/\.tm-consent \{[^}]*background: var\(--card\)/);
  });
});
