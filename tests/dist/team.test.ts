import { supplyFloor } from '../_supplyFloor.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';

// SPEC §51 — 팀원 찾기 산출물(npm run build 뒤)
const page = (p: string) => readFileSync(`dist${p}index.html`, 'utf8');

describe('§51 /team/ 산출물', () => {
  const s = page('/team/');
  it('/team/ 은 색인 대상(사이트맵), /team/me/ 는 noindex·사이트맵 밖', () => {
    expect(s).not.toContain('name="robots" content="noindex"');
    const me = page('/team/me/');
    expect(me).toContain('<meta name="robots" content="noindex"');
    const x = readFileSync('dist/sitemap.xml', 'utf8');
    expect(x).toContain('/team/</loc>');
    expect(x).not.toContain('/team/me/');
  });
  it('분야 8개 선택지가 서버 한도와 같고, 하단 고정 CTA 1개', () => {
    expect((s.match(/name="need"/g) ?? []).length).toBe(8);
    expect((s.match(/id="cta"/g) ?? []).length).toBe(1);
    expect(s).toContain('class="cta-bar"');
  });
  it('요청함·후보 탭, 차단·신고 시트(닫기 포함), 오류 다시 불러오기', () => {
    for (const k of ['id="tab-cands"', 'id="tab-reqs"', 'id="sheet"', 'id="sheet-close"', 'id="retry"', 'data-reason="스팸·광고"']) expect(s).toContain(k);
  });
  it('수락 전 링크는 HTML에 없다(open.kakao.com은 스크립트·문구에 안 나온다)', () => {
    expect(s).not.toContain('open.kakao.com');
  });
  it('내 프로필: 동의 체크·삭제 확인·받지 않는 항목 안내', () => {
    const me = page('/team/me/');
    for (const k of ['id="consent"', 'id="del-sheet"', '받지 않아요', 'https://open.kakao.com/o/…']) expect(me).toContain(k);
    expect(me).not.toMatch(/type="(tel|email)"/);
  });
  it('홈은 전체 모집과 후보 추천을 구분하고 팀 대회 상세·기존 주소·사이트맵을 유지한다', () => {
    expect(page('/').match(/href="\/team\/\?board=1"/g)).toHaveLength(1);
    expect(page('/').match(/href="\/team\/"/g)).toHaveLength(1);
    expect(page('/')).toContain('팀원 후보 추천');
    expect(page('/find/')).not.toContain('href="/team/"');
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain('<loc>https://gonggo.oaksoo.com/team/</loc>');
    const withTeam = readdirSync('dist/g').filter((d) => existsSync(`dist/g/${d}/index.html`) && readFileSync(`dist/g/${d}/index.html`, 'utf8').includes('aria-label="팀원"'));
    supplyFloor('팀원 찾기 행이 있는 상세', withTeam.length, 10);
  });
  it('공고마다 앱 문(TossMiniappLink) 유지 — 상세 샘플', () => {
    const slugs = [...readFileSync('dist/sitemap.xml', 'utf8').matchAll(/\/g\/([^/<]+)\//g)].map((m) => m[1]);
    expect(slugs.length).toBeGreaterThan(0);
    expect(readFileSync(`dist/g/${slugs[0]}/index.html`, 'utf8')).toMatch(/minion\.toss\.im|toss\.onelink\.me/); // §55 7회차
  });
});
