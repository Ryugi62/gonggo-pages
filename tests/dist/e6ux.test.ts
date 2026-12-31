import { siteData } from './_data.ts';
import { firstRows, FIND_ROW } from './_rules.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { isOpen } from '../../src/domain/freshness.ts';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';

// SPEC §47 — 빌드 산출물 확인
const read = (p: string) => readFileSync(p, 'utf8');
const body = (h: string) => h.replace(/<head[\s\S]*?<\/head>/, '');
const list = read('dist/c/contest/index.html');
const filter = read('dist/c/contest/filter/index.html');
const cal = read('dist/c/contest/cal/index.html');
const home = read('dist/index.html');
const css = [(read('dist/index.html').match(/<style[^>]*>([\s\S]*?)<\/style>/g) ?? []).join('\n'), ...(existsSync('dist/_astro') ? readdirSync('dist/_astro').filter((f) => f.endsWith('.css')).map((f) => read(`dist/_astro/${f}`)) : [])].join('\n');

describe('§47 목록 머리', () => {
  it('AC-211 위치 줄 홈 › 공모전, 설명 칸 하나', () => {
    expect(body(list)).toMatch(/<nav class="crumb"[^>]*><a href="\/">홈<\/a> › <span aria-current="page">공모전<\/span><\/nav>/);
    expect(list).toContain('data-head-lead');
    expect(read('dist/t/student/index.html')).toMatch(/<nav class="crumb"[^>]*><a href="\/">홈<\/a> › <span aria-current="page">/);
  });
  it('AC-212 → U5: 목록 머리는 구독(캘린더) 하나만, 필터 화면 입구는 뺐다(주소 /c/<분류>/filter/는 열림 유지)', () => {
    const acts = list.match(/<span class="head-acts">([\s\S]*?)<\/span>\s*<\/div>/)![1];
    expect((acts.match(/<a class="flt-btn"/g) ?? []).length).toBe(1);
    expect(acts).not.toContain('/filter/');
    expect((acts.match(/<svg/g) ?? []).length).toBe(1);
  });
  it('AC-221 목록·홈에 /check/ 하단 CTA 없음, 홈 CTA는 마감 임박 모두 보기', () => {
    expect(list).not.toMatch(/class="cta[^"]*"[^>]*href="\/check\/"/);
    expect(read('dist/t/student/index.html')).not.toMatch(/<a class="cta[^"]*" href="\/check\/"/);
    expect(read('dist/find/index.html')).toContain('id="list-wrap"');   // U5: 찾기 기본 목록이 마감 임박순(옛 「모두 보기」 행은 칩·순서 토글로 대신)
    expect(home).not.toContain('<b>마감 임박 전체 보기</b>');
  });
});

describe('§47 필터·구독·상세', () => {
  it('AC-217 필터 뒤로 버튼·물음표·index.html 정규화', () => {
    expect(filter).toMatch(/class="bl-a"[^>]*data-back/);   // 10회차: 필터 머리도 다른 화면과 같은 「이전으로」 줄
    expect(filter).toContain('누가 낼 수 있나요?');
    expect(filter).toMatch(/index\\\.html\$/);
  });
  it('AC-213 구독 주소 따로 + 주소 복사 버튼, 애플·아웃룩은 행', () => {
    expect(cal).toContain('data-cal-addr');
    expect(cal).toMatch(/data-copy-addr[^>]*>주소 복사</);
    expect(cal).not.toContain('<summary>구독 주소 보기');
    expect(cal).toMatch(/<a class="row" href="webcal:/);
  });
  it('AC-218 상세 접힘 제목에 판독 없음', () => {
    const d = read('dist/g/kpr-24-kpr-pr-e4e05e1e/index.html');
    const kpr = siteData().listings.find((x) => x.slug === 'kpr-24-kpr-pr-e4e05e1e')!; // 끝난 공고에는 이 칸이 없다
    expect(d.includes('내기 전에 확인하세요')).toBe(isOpen(kpr as never, buildDay(), buildTime()));
    expect(d).not.toContain('조항 판독 —');
  });
  it('AC-215·219 CSS: 행 호버 배경·주황 배지', () => {
    expect(css).toMatch(/\.row:hover\s*\{[^}]*outline/);
    expect(css).toMatch(/\.bd\.warn\s*\{/);
  });
  it('AC-220 공모전 목록에 서포터즈·기자단 0, 홈 마감 임박 첫 5건 일반 대상', () => {
    const titles = [...list.matchAll(/<span class="rt"><b>([^<]*)<\/b>/g)].map((m) => m[1]);
    expect(titles.filter((t) => /서포터즈|기자단|홍보대사|앰배서더|체험단/.test(t))).toEqual([]);
    expect(home).not.toMatch(/\(~\d{1,2}\/\d{1,2}\)<\/b>/);
  });
});

describe('§48 산출물', () => {
  it('AC-222 AI 줄은 ul.clauses 첫 li, p.cq 안 라벨 없음', () => {
    const d = read('dist/g/kpr-24-kpr-pr-e4e05e1e/index.html');
    expect(d).not.toMatch(/<p class="cq"[^>]*><span class="ck">/);
  });
  it('AC-223 필터 위치 줄 없음', () => { expect(filter).not.toContain('<nav class="crumb"'); });
  it('AC-224 → §110: 홈에서 질문 3개로 가고, 찾기 앞 줄이 서버에 있다', () => {
    expect(home).toContain('href="/start/"');   // §110: 질문 3개는 왼쪽 주제 끝과 폰 둘째 주제 다음 줄
    const find = read('dist/find/index.html');
    expect((find.match(FIND_ROW) ?? []).length).toBe(firstRows().length);   // U5: 마감 임박순 앞 30행이 서버에 있다(공모전만이 아니라 전체 칩 기본)
  });
  it('AC-228 읽는 법 행 문구', () => {
    const d = read('dist/g/kpr-24-kpr-pr-e4e05e1e/index.html');
    expect(d).not.toContain('공고 읽는 법 4칸</b>');
  });
});

describe('§49 산출물', () => {
  it('AC-230 공모전 목록 행에 「공모전 ·」 없음', () => { expect(list).not.toMatch(/<span class="rt"><b>[^<]*<\/b><span>공모전 ·/); });
  it('AC-231 홈·상세 칩은 회색', () => {
    expect(home).not.toMatch(/<a class="chip" href="\/t\//);
    expect(read('dist/g/kpr-24-kpr-pr-e4e05e1e/index.html')).not.toMatch(/<a class="chip" href="\/t\//);
  });
  it('AC-232 필터 화면 상단 /check/ 링크 없음', () => { expect(filter).not.toContain('<a href="/check/">내가 낼 수 있나요?</a>'); });
});

describe('AC-233 데이터', () => {
  it('공개 데이터 주최에 내부 메모 0', () => {
    const d = siteData().listings as any[];
    expect(d.filter((l) => l.organizer && /미열람|미확정|열람 필요| — /.test(l.organizer)).map((l) => l.organizer)).toEqual([]);
  });
});
