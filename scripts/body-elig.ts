// SPEC §66 AC-66-19 — 옮겨 둔 공고 내용의 자격이 모음 사이트 분류(「제한 없음」)와 어긋나면 원문 자격으로 바꾼다. 매일 회차가 공고 내용 채우기 바로 뒤에 부른다(네트워크 없음).
import { eligFromBody, saidQuote, tidyElig } from '../src/domain/bodyElig.ts';
import { whoLineOf } from '../src/application/detailBody.ts';
import { readBodies } from '../src/adapters/bodyStore.ts';
import { readListings, writeListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';

const file = readListings(LISTINGS_PATH);
const bodies = readBodies();
// 같은 공고가 여러 사이트에 있으면, 내용을 못 옮긴 쪽은 옮긴 쪽의 자격으로 판정한다(이름·마감이 같을 때만)
const key = (l: { name: string; deadline: string | null }) => `${l.name.replace(/\s/g, '')}|${l.deadline}`;
const twins = new Map(file.listings.flatMap((l) => { const b = bodies.get(l.url); return b?.who?.length ? [[key(l), b] as const] : []; }));
let n = 0;
const listings = file.listings.map((raw) => {
  const q = tidyElig(raw.eligibilityQuote), machine = raw.clauses.some((c) => tidyElig(c.quote) !== c.quote);
  const l = q === raw.eligibilityQuote && !machine ? raw : { ...raw, eligibilityQuote: q, clauses: raw.clauses.flatMap((c) => { const t = tidyElig(c.quote); return t ? [{ ...c, quote: t }] : []; }) };
  const b = bodies.get(l.url) ?? twins.get(key(l)), e = eligFromBody(l, b?.lines ?? [], b?.who);
  if (e) { n++; if (process.env.SHOW) console.log(`${l.slug} | ${l.name.slice(0, 40)} | ${l.tags.join('+')} → ${e.tags.join('+') || '-'} | ${(l.eligibilityQuote ?? '').slice(0, 40)} → ${(e.eligibilityQuote ?? '').slice(0, 170)}`); }
  if (e) return { ...l, ...e };
  const said = b && !whoLineOf(b.lines) ? saidQuote(l, b.who) : null; // 본문에 자격이 안 실렸고 자격 칸도 분류뿐이면 원문의 자격 줄을 옮긴다
  return said ? { ...l, eligibilityQuote: said } : l;
});
writeListings(LISTINGS_PATH, file.generatedAt, listings);
console.log(`원문 자격으로 바꾼 공고 ${n}`);
