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
  it('첫 화면은 스크립트 전에도 제목 하나와 고를 대회가 보이고, 고를 공고는 서버가 모집을 받는 공고뿐이다', () => {
    expect((s.match(/<h1/g) ?? []).length).toBe(1);
    expect((s.match(/class="tv-cd"/g) ?? []).length).toBe(4);
    expect(s).toContain('id="tv-dialog"');
    const pool = JSON.parse(readFileSync('dist/team/pool.json', 'utf8')) as { slug: string; pick: boolean }[];
    const known = new Set((JSON.parse(readFileSync('dist/app-data/team-catalog.json', 'utf8')) as { slug: string }[]).map((x) => x.slug));
    supplyFloor('팀으로 나갈 대회', pool.filter((x) => x.pick).length, 30);
    expect(pool.filter((x) => !known.has(x.slug))).toEqual([]);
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
    expect(page('/').match(/href="\/team\/#need"/g)).toHaveLength(1);
    expect(page('/')).toContain('팀원 후보 추천');
    expect(page('/find/')).not.toContain('href="/team/"');
    expect(readFileSync('dist/sitemap.xml', 'utf8')).toContain('<loc>https://gonggo.oaksoo.com/team/</loc>');
    const withTeam = readdirSync('dist/g').filter((d) => existsSync(`dist/g/${d}/index.html`) && readFileSync(`dist/g/${d}/index.html`, 'utf8').includes('data-act="team"'));
    supplyFloor('팀원 찾기 행이 있는 상세', withTeam.length, 10);
  });
});
