import { siteData } from './_data.ts';
import { allListings, bodyOf, today, nowHM } from '../../src/adapters/site/data.ts';
import { isOpen } from '../../src/domain/freshness.ts';
import { noticeParts } from '../../src/application/noticeDoc.ts';
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
// SPEC §66 AC-66-6~9 — 12/22 독립 채점 r1~r3 지적이 산출물에서 0인지 전수로 본다
const pages = readdirSync('dist/g').filter((s) => existsSync(`dist/g/${s}/index.html`)).map((s) => [s, readFileSync(`dist/g/${s}/index.html`, 'utf8')] as const).filter(([, h]) => h.includes('class="body-lines"'));   // 내용이 없는 쪽의 안내 칸(§112)은 뺀다
const panel = (h: string) => h.slice(h.indexOf('<h2 id="body-h"'), h.indexOf('</section>', h.indexOf('id="body-h"')));
const bad = (f: (h: string) => boolean) => pages.filter(([, h]) => f(h)).map(([s]) => s).slice(0, 5);
describe('어떤 공고인가요? 칸', () => {
  const openAt = (slug: string) => { const l = allListings.find((x) => x.slug === slug); return !!l && isOpen(l, today, nowHM); };   // 마감된 쪽은 이 칸을 그리지 않는다
  it('옮긴 내용이 있는 열린 공고에 빠짐없이 실린다', () => {
    const want = allListings.filter((l) => isOpen(l, today, nowHM) && noticeParts({ l, closed: false, lines: bodyOf(l.url), audience: [] }).body.lead.length).map((l) => l.slug).sort();
    expect(want.length).toBeGreaterThan(0);
    expect(pages.map(([s]) => s).sort()).toEqual(want);
  });
  it('미리보기도 펼친 글도 이름표로 끝나지 않고, 이름표가 연달아 나오지 않는다', () => {
    expect(bad((h) => /<\/h3>\s*(?:<details|<h3|<button|$)/.test(panel(h)))).toEqual([]);
  });
  it('앱 초안 홍보보다 먼저 나온다', () => expect(bad((h) => { const d = h.indexOf('class="bridge-card"'); return d > 0 && d < h.indexOf('id="body-h"'); })).toEqual([]));
  it('영어 원문뿐이면 한국어 안내 한 줄이 있고, 한글이 있으면 없다', () => {
    expect(bad((h) => { const p = panel(h).replace(/<\/?nobr>|<wbr(?: class="w")?>/g, ''); const body = [...p.matchAll(/<(?:p class="sub(?: lb)?"|h3)[^>]*>([^<]*)</g)].map((m) => m[1]).join(''); return /[가-힣]/.test(body) === p.includes('body-en'); })).toEqual([]);
  });
  it('접는 칸은 끝의 접기 단추 하나를 가지고, 모든 쪽이 원문 안내로 끝난다', () => expect(bad((h) => { const p = panel(h); return (p.includes('<details') && p.split('>접기<').length !== 2) || !p.includes('일부만 옮겼어요'); })).toEqual([]));
  it('「:」로 끝나는 줄에서 글이 끊기지 않는다', () => expect(bad((h) => /[:：]<\/p>\s*(?:<details|<h3|<button|<p class="small)/.test(panel(h)))).toEqual([]));
  it('입금 계좌·예금주·깨진 기호가 없다', () => expect(bad((h) => /예금주|은행[^\d<]{0,6}\d[\d-]{8,}|&amp;[a-z]+\d*;/.test(panel(h)))).toEqual([]));
  it('참가비 밑에 심사평 값이 오지 않는다(ISAC)', () => { if (openAt('3-isac-0b150de6')) expect(panel(readFileSync('dist/g/3-isac-0b150de6/index.html', 'utf8')).replace(/<span class="nb">([^<]*)<\/span>/g, '$1').replace(/<[^>]+>/g, '|')).toMatch(/참가비\|+연주 1건당 일반 접수 5,000엔[\s\S]*심사평\|+연주 1건당 3,000엔 추가/); });
  it('깨진 심사 기준 인용이 없다', () => expect(readFileSync('dist/g/no-mercy-markets-mock-stock-competition-bbfb0f9e/index.html', 'utf8')).not.toContain('극대화에 없음)'));
  // 12/22 세 번째 채점 r1~r3
  it('표 머리글이 이름표의 답으로 나오지 않는다', () => expect(bad((h) => /<\/h3>\s*<p[^>]*>\s*(?:구\s*분|인원|상금|비고|부문|수상 팀)\s*<\/p>/.test(panel(h)))).toEqual([]));
  it('용량 때문에 공고 내용이 잘린 쪽이 없다 — 저장된 이름표 묶음은 화면에 온전하다', () => {
    const text = (s: string) => s.replace(/<\/?[a-z][^>]*>/gi, '').replace(/&(?:#34|quot|#39|lt|gt|amp);/g, '').replace(/[^\p{L}\p{N}]/gu, '');
    const elig = new Map((siteData() as { listings: { slug: string; eligibilityQuote: string | null }[] }).listings.map((l) => [l.slug, l.eligibilityQuote]));   // 자격 칸과 같은 묶음은 그 칸이 보여 준다
    const urls = new Map((siteData() as { listings: { slug: string; url: string }[] }).listings.map((l) => [l.slug, l.url]));
    const rows = new Map(readFileSync('data/body.jsonl', 'utf8').trim().split('\n').map((l) => JSON.parse(l) as { url: string; lines: string[] }).map((r) => [r.url, r.lines]));
    const cut = pages.filter(([s, h]) => {
      const shown = text(h.slice(h.indexOf('<h1')).replace(/<script[\s\S]*?<\/script>|<svg[\s\S]*?<\/svg>|<summary[\s\S]*?<\/summary>/g, '')) + text(elig.get(s) ?? '');
      let hit = 0, miss = 0;
      const end = () => { const x = hit > 0 && miss > 0; hit = miss = 0; return x; };
      let headed = false, broken = false;
      for (const l of rows.get(urls.get(s)!) ?? []) { if (l.startsWith('## ')) { broken ||= headed && end(); end(); headed = true; } else if (shown.includes(text(l)) || l.split(/(?<=[.!?])\s+/).every((s) => shown.toLowerCase().includes(text(s.replace(/^Eligibility\s*:\s*/i, '')).toLowerCase())) /* 영어 글의 자격 문장은 자격 칸이 보여 준다 */ || shown.includes(text(l.replace(/^(?:\(?\d{1,2}[.)]|[①-⑳])\s*/, ''))) || (/^\S{0,6}\s?(?:자격|대상)\s*[:：]/.test(l) && shown.includes(text(l.replace(/^[^:：]{1,10}[:：]/, '')))) || (text(elig.get(s) ?? '').length >= 16 && text(l).includes(text(elig.get(s)!)))) hit++; /* 번호를 뗀 줄 · 자격 칸이 대신 보여 주는 줄 */ else miss++; }
      return broken || (headed && end());
    }).map(([s]) => s);
    expect(cut).toEqual([]);
  }, 60_000);
  it('영어 안내의 상금은 끊긴 값이 아니다', () => expect(bad((h) => /상금은 원문에 「[^」]*(?:,|,\d{1,2})」/.test(h))).toEqual([]));
  it('1919 오디션은 마감 시각이, 사랑의열매는 분야 다섯이 다 보인다', () => {
    const moved = JSON.parse(readFileSync('data/moved.json', 'utf8')); // §69 합친 쪽이면 남은 쪽을 본다
    const p = (s: string) => readFileSync(`dist/g/${moved[s]?.to ?? s}/index.html`, 'utf8');
    expect(p('1919-c1a128ed')).toContain('13:00');
    if (p('g-991d81d2').includes('id="body-h"')) for (const w of ['환경', '기타']) expect(panel(p('g-991d81d2'))).toContain(w);
  });
});
