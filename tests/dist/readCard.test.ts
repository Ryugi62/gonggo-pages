import { siteData } from './_data.ts';
import { describe, it, expect } from 'vitest';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { isOpen } from '../../src/domain/freshness.ts';
import { readFileSync, existsSync, statSync } from 'node:fs';

// SPEC §29·§30 — 빌드 산출물: 상세엔 읽는 법 한 줄 진입, 4칸은 /g/<slug>/read/ 별도 화면
const data = siteData().listings as { slug: string; name: string; category: string; organizer: string | null }[];
import { isAudition } from '../../src/domain/topic.ts';
import { allListings, teamlessOf } from '../../src/adapters/site/data.ts';
const paper = new Set(allListings.filter((l) => isOpen(l, buildDay(), buildTime()) && teamlessOf(l) === 'paper').map((l) => l.slug));   // §75 서류로만 받는 지원금은 줄만 뺀다(화면은 남김)
const hasCard = (c: string, name = '') => ['해커톤', '공모전', '지원사업', '대외활동'].includes(c) && !isAudition({ name });
const page = (s: string) => readFileSync(`dist/g/${s}/index.html`, 'utf8');
const readPage = (s: string) => readFileSync(`dist/g/${s}/read/index.html`, 'utf8');
const live = data.filter((l) => existsSync(`dist/g/${l.slug}/index.html`));

describe('AC-99 상세 = 읽는 법 한 줄 진입, 4칸은 /read/', () => {
  it('4유형 상세엔 /read/ 링크 1개·#read-card 0개, 장학엔 둘 다 0', () => {
    expect(live.length).toBeGreaterThan(0);
    for (const l of live) {
      const h = page(l.slug);
      expect((h.match(/id="read-card"/g) ?? []).length, l.slug).toBe(0);
      const n = (h.match(new RegExp(`href="/g/${l.slug}/read/"`, 'g')) ?? []).length;
      const shut = !isOpen(l as any, buildDay(), buildTime()); // 12/15 검수 2차: 마감 상세엔 심사 4가지 진입 행 없음(/read/ 화면은 남김)
      expect(n, l.slug).toBe(hasCard(l.category, l.name) && !shut && !paper.has(l.slug) ? 1 : 0);
      expect(existsSync(`dist/g/${l.slug}/read/index.html`), l.slug).toBe(hasCard(l.category, l.name));
    }
  }, 60_000);
  it('§95 읽는 법 설명 글은 이름 뒤 조사 없이 같은 한 줄, 이름은 제목에', () => {
    for (const l of live.filter((x) => hasCard(x.category, x.name))) {
      const h = readPage(l.slug), metas = [...h.matchAll(/<meta (?:name|property)="(?:og:)?description" content="([^"]*)"/g)].map((m) => m[1]);
      expect(metas, l.slug).toEqual(Array(2).fill('이 공고를 읽을 때 볼 4칸 — 니즈·평가 전략·맞춤 아이디어·완성도.'));
    }
  }, 60_000);
  it('읽는 법 화면: #read-card 1개·4축·4행·noindex·유형 이름 제목', () => {
    for (const l of live.filter((x) => hasCard(x.category, x.name))) {
      const h = readPage(l.slug);
      expect((h.match(/id="read-card"/g) ?? []).length, l.slug).toBe(1);
      for (const t of ['니즈', '평가 전략', '맞춤 아이디어', '완성도']) expect(h, `${l.slug} ${t}`).toContain(`>${t}<`);
      expect((h.match(/class="rc-line"/g) ?? []).length, l.slug).toBe(4);
      expect((h.match(/class="rc-row"/g) ?? []).length, l.slug).toBe(4); // SPEC §32: 칸별 목록 행(글머리 12줄 폐지)
      expect((h.match(/class="rc-small"/g) ?? []).length, l.slug).toBe(4);
      expect(h, l.slug).toContain('name="robots" content="noindex"');
      expect(h, l.slug).toContain(`${l.category} 공고는 이렇게 읽어요`);
      expect(h, l.slug).not.toContain('이 공고에 맞춘');
      expect(h, l.slug).not.toContain('마감 전날');
    }
  }, 60_000); // 열린 공고 2천여 건의 읽는 법 화면을 한 번에 읽는다 — 기본 5초로는 모자란다
  it('이 공고 사실이 읽는 법 맨 위에 있다(주최·마감) — 「이 공고」라는 약속을 지킨다', () => {
    const l = live.find((x) => hasCard(x.category, x.name) && x.organizer && !(x as any).deadline?.startsWith?.('2026-0'))!;
    const h = readPage(l.slug);
    expect(h).toContain(l.organizer!.replace(/&/g, '&amp;')); // 4칸 첫 칸의 「이 공고」 한 줄
  });
});

describe('읽는 법 화면의 하단 버튼', () => {
  it('원문 공고 보기 1개, 토스 앱 문 0', () => {
    const l = live.find((x) => hasCard(x.category, x.name) && (x as any).deadline && isOpen(x as any, buildDay(), buildTime()))!; // 오늘 마감이라도 시각이 지났으면 버튼이 바뀐다
    const h = readPage(l.slug);
    expect((h.match(/class="cta"/g) ?? []).length).toBe(1);
    expect(h.match(/<a\b[^>]*class="cta"[^>]*>[^<]*/)![0]).toContain('원문 공고 보기');
    expect(h).not.toContain('토스 앱에서');
  });
});

describe('AC-103 크기', () => {
  it('읽는 법 화면 ≤ 20KB(AWS는 판독 요청·구독 폼이 같이 있어 ≤ 40KB, SPEC §32), 상세 ≤ 40KB', () => {
    const l = live.find((x) => hasCard(x.category, x.name))!;
    expect(statSync(`dist/g/${l.slug}/read/index.html`).size).toBeLessThanOrEqual((process.env.DEPLOY_TARGET === 'aws' ? 40 : 20) * 1024);
    for (const x of live.slice(0, 200)) expect(statSync(`dist/g/${x.slug}/index.html`).size).toBeLessThanOrEqual(40 * 1024);
  });
});
