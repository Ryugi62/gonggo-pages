import { POOL_GZIP_MAX, POOL_RAW_MAX, supplyCap } from '../_supplyFloor.ts';
import { gzipSync } from 'node:zlib';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { NO_GHOSTWRITING, buildScreenCopy } from '@gonggokok/core';
import { FRAME_BAR_NOTE } from '../../src/application/draftFlow.ts';

// SPEC §50 — 실서비스 1단계 화면 산출물
const page = (p: string) => readFileSync(`dist${p}index.html`, 'utf8');

describe('§50 AC-240 /start/ 내 조건', () => {
  const s = page('/start/');
  it('질문 3개가 한 화면씩(첫 질문만 보임) — 세 문 통일 U3', () => {
    expect((s.match(/class="step"/g) ?? []).length).toBe(3);
    expect((s.match(/data-step="[a-z]+" hidden/g) ?? []).length).toBe(2);
  });
  it('선택지 표시는 24px 보이는 입력(투명 입력으로 덮지 않는다 — 실제 조작 막힘 「켜진 버튼 흐림」)', () => {
    expect(s).toMatch(/\.opt(?:\[[^\]]*\])? input(?:\[[^\]]*\])?\{[^}]*appearance:none[^}]*width:24px/);
    expect(s).not.toMatch(/\.opt(?:\[[^\]]*\])? input(?:\[[^\]]*\])?\{[^}]*opacity:0/);
  });
  it('「다음」 버튼 0(고르면 바로 다음), 답은 기기에만 안내', () => {
    expect((s.match(/id="next"/g) ?? []).length).toBe(0);
    expect(s).toContain('이 기기에만 저장돼요');
  });
});

describe('§50 AC-241·242 추천·준비 틀', () => {
  it('추천·준비 틀은 noindex, 주 색 버튼 0', () => {
    for (const p of ['/start/picks/', '/start/frame/']) {
      const s = page(p);
      expect(s).toContain('<meta name="robots" content="noindex"');
      expect(s).not.toContain('class="btn primary');
    }
  });
  it('준비 틀 하단 고정 바에 core copyNote 한 줄 + 주 복사 버튼 1개, AI 점검 복사는 본문 글자 링크(웹 검수3 r1)', () => {
    const s = page('/start/frame/');
    const bar = s.slice(s.indexOf('class="cta-bar frame-bar"'));
    // core 1535d65 DRAFT_READY 켜짐: copyNote = 「본인 경험으로 바꿔 써야 제출할 수 있어요」(초안 바), 복사 바 줄은 FRAME_BAR_NOTE. 꺼짐 꼴(「원고는 대신 쓰지 않아요.」)은 buildScreenCopy(false) 경계로만 남긴다
    expect(buildScreenCopy(true).prep.copyNote).toBe('본인 경험으로 바꿔 써야 제출할 수 있어요');
    expect(buildScreenCopy(false).prep.copyNote).toBe('원고는 대신 쓰지 않아요.');
    expect(bar).toContain(`id="nogw" role="status">${FRAME_BAR_NOTE}</p>`);
    expect(bar).toContain(`id="draft-nogw">${buildScreenCopy(true).prep.copyNote}</p>`);
    expect(bar).not.toContain('원고는 대신 쓰지 않아요');
    expect(bar.indexOf('id="copy-md"')).toBeGreaterThan(0);
    expect(bar.slice(0, bar.indexOf('id="draft-bar"'))).not.toContain('id="copy-ai"');
    expect(s.indexOf('id="copy-ai"')).toBeGreaterThan(0);
    expect(s.indexOf('id="copy-ai"')).toBeLessThan(s.indexOf('class="cta-bar frame-bar"'));
  });
  it('스크립트가 만드는 점검표 체크박스에도 24px 스타일(전역)', () => {
    expect(page('/start/frame/')).toMatch(/\.checks input\{[^}]*width:24px/);
  });
});

describe('§50 AC-243·244 문·사이트맵·재료', () => {
  it('홈에 /start/ 문', () => { expect(page('/')).toContain('href="/start/"'); });
  it('사이트맵엔 /start/만', () => {
    const x = readFileSync('dist/sitemap.xml', 'utf8');
    expect(x).toContain('/start/</loc>');
    expect(x).not.toContain('/start/picks/');
  });
  it('pool.json 전송(gzip)·원본 크기 — 단위 시험과 같은 기준', () => { const b = readFileSync('dist/start/pool.json'); supplyCap('추천 자료 전송 크기', gzipSync(b).byteLength, POOL_GZIP_MAX); supplyCap('추천 자료 원본 크기', b.length, POOL_RAW_MAX); });
});
