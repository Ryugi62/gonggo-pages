import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { REGIONS, GENDER_CONSENT, IDEA_LINE_LABEL, NO_GHOSTWRITING, buildScreenCopy } from '@gonggokok/core';
import { findForbidden } from '../../src/domain/privacy.ts';

// SPEC §52 — v5 빈칸 1~6 산출물(DEPLOY_TARGET=aws npm run build 뒤)
const page = (p: string) => readFileSync(`dist${p}index.html`, 'utf8');
const at = (s: string, id: string) => s.indexOf(`id="${id}"`);

describe('§52 AC-260 준비 틀 — 채점표가 위', () => {
  const s = page('/start/frame/');
  it('주최 목적 → 심사위원 → 목차 → 점검표 순서, 평가항목 칸은 하나', () => {
    // §126: 평가항목은 PC에서 오른쪽, 폰에서 이름 아래로 옮겨 다니는 칸 한 벌이라 문서 순서로 재지 않는다(자리는 scripts/frame-paper-e2e.mjs)
    expect(s.match(/id="h-quote"/g)).toHaveLength(1);
    const order = ['h-purpose', 'h-judges', 'h-outline', 'h-check'].map((id) => at(s, id));
    expect(order.every((n) => n > 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });
  it('대필 금지 문장 고정, 아직 noindex — 후기 링크는 준비 화면 한 과업(12/08 9ad915f)으로 「내 정보」에만', () => {
    // core 1535d65 켜짐: 준비 화면 고지 = copyNote 「본인 경험으로 바꿔 써야 제출할 수 있어요」, 대필 고지 전문(NO_GHOSTWRITING)은 「내 정보」에 core 바이트 그대로
    // §126: 초안이 있을 때만 단추 위에 나오니 화면 코드에서 본다
    expect(readdirSync('dist/_astro').some((f) => f.endsWith('.js') && readFileSync(`dist/_astro/${f}`, 'utf8').includes(buildScreenCopy(true).prep.copyNote!))).toBe(true);
    expect(s).not.toContain('제공합니다');
    expect(page('/me/')).toContain(NO_GHOSTWRITING);
    expect(s).not.toContain('수상했어요 — 후기 틀 만들기');
    expect(page('/me/')).toContain('수상했어요 — 후기 틀 만들기');
    expect(s).toContain('<meta name="robots" content="noindex"');
  });
});

describe('§52 AC-261 공고별 인용(/app-data/g/<slug>.json)', () => {
  // 12/21: 전체 묶음(505KB)을 준비 틀 한 장이 통째로 받던 것 → 그 공고 상세 JSON에 이미 실린 인용만 받는다
  it('빌드 때 만든 정적 파일 — 인용마다 출처 주소가 있고 금지 토큰 0, 전체 묶음 파일은 없다', () => {
    expect(existsSync('dist/start/kit.json')).toBe(false);
    const entries: [string, unknown][] = [];
    for (const f of readdirSync('dist/app-data/g')) {
      const file = `dist/app-data/g/${f}`;
      const doc = JSON.parse(readFileSync(file, 'utf8')) as { slug: string; raw: { kit?: unknown } };
      if (!doc.raw.kit) continue;
      entries.push([doc.slug, doc.raw.kit]);
      expect(Buffer.byteLength(JSON.stringify(doc.raw.kit)), file).toBeLessThan(3_000);
    }
    const raw = JSON.stringify(Object.fromEntries(entries));
    const kit = JSON.parse(raw) as Record<string, { criteriaQuote: string | null; purposeQuote: string | null; judgesQuote: string | null; aiBanQuote?: string | null; brief?: { label: string; text: string } | null; criteriaVerified?: { agree: boolean } | null; source: string }>;
    const keys = Object.keys(kit);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) {
      // AI 금지 원문만 있는 공고도 싣는다 — B 상태 「이 대회는 AI 사용이 금지돼 있어요」의 근거(레이드 71b9)
      // 교차 확인 불일치(agree=false)만 있는 항목도 싣는다 — core prepFrame이 규칙 판독의 거짓 「공식」을 끄는 근거
      expect(kit[k].criteriaQuote || kit[k].purposeQuote || kit[k].judgesQuote || kit[k].aiBanQuote || kit[k].criteriaVerified || kit[k].brief).toBeTruthy();
      expect(kit[k].source).toMatch(/^https?:\/\//);
    }
    expect(findForbidden(raw)).toEqual([]);
  });
});

describe('§52 AC-262 /start/review/', () => {
  const s = page('/start/review/');
  it('noindex·수상명 칩 6개·하단 고정 복사 1개·주 색 버튼 0', () => {
    expect(s).toContain('<meta name="robots" content="noindex"');
    expect((s.match(/class="aw-chip"/g) ?? []).length).toBe(6);
    for (const a of ['대상', '최우수상', '우수상', '장려상', '입선', '직접 입력']) expect(s).toContain(`data-award="${a}"`);
    expect((s.match(/id="copy"/g) ?? []).length).toBe(1);
    expect(s).not.toContain('class="btn primary');
  });
  it('사이트맵 밖', () => { expect(readFileSync('dist/sitemap.xml', 'utf8')).not.toContain('/start/review/'); });
});

describe('§52 AC-263·264 팀 조건·아이디어 한 줄', () => {
  const me = page('/team/me/');
  const hub = page('/team/');
  it('프로필: 지역 17칩·성별 토글 기본 꺼짐+동의 문구·학교·연락처 칸 없음', () => {
    expect((me.match(/data-key="region"/g) ?? []).length).toBe(1);
    for (const r of REGIONS) expect(me).toContain(`data-v="${r}"`);
    expect(me).toContain(GENDER_CONSENT);
    expect(me).toMatch(/id="gender-on"[^>]*role="switch"/);
    expect(me).not.toMatch(/id="gender-on"[^>]*checked/);
    expect(me).not.toMatch(/id="(school|phone)"|type="tel"/);
  });
  it('허브: 아이디어 한 줄 문구·60자, 팀 카드 시트에 복사·공유·닫기', () => {
    expect(hub).toContain(IDEA_LINE_LABEL);
    expect(hub).toMatch(/id="idea"[^>]*maxlength="60"/);
    for (const k of ['id="card-copy"', 'id="card-share"', 'id="card-close"', '지금까지 정한 것 정리']) expect(hub).toContain(k);
    expect(hub).not.toContain('open.kakao.com');
  });
});

describe('§52 AC-266 문과·상경 빠른 조건', () => {
  it('빠른 조건 행은 질문 화면·찾기 모두에서 뺐다(U3·U5: 한 화면 한 과업) — 주소 /start/picks/?mode=liberal은 그대로 열린다', () => {
    const s = page('/find/');
    expect(s).not.toContain('href="/start/picks/?mode=liberal"');
    expect(existsSync('dist/start/picks/index.html')).toBe(true);
    expect(page('/start/')).not.toContain('href="/start/picks/?mode=liberal"');
  });
});
