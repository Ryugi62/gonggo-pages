// SPEC §66 AC-66-19 — 옮겨 둔 공고 내용의 자격이 모음 사이트 분류(「제한 없음」)와 어긋나면 원문 자격으로 바꾼다. 매일 회차가 공고 내용 채우기 바로 뒤에 부른다(네트워크 없음).
import { eligFromBody, tidyElig } from '../src/domain/bodyElig.ts';
import { readBodies } from '../src/adapters/bodyStore.ts';
import { readListings, writeListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';

const file = readListings(LISTINGS_PATH);
const bodies = readBodies();
let n = 0;
const listings = file.listings.map((raw) => {
  const q = tidyElig(raw.eligibilityQuote), machine = raw.clauses.some((c) => tidyElig(c.quote) !== c.quote);
  const l = q === raw.eligibilityQuote && !machine ? raw : { ...raw, eligibilityQuote: q, clauses: raw.clauses.flatMap((c) => { const t = tidyElig(c.quote); return t ? [{ ...c, quote: t }] : []; }) };
  const b = bodies.get(l.url), e = eligFromBody(l, b?.lines ?? [], b?.who);
  if (e) { n++; if (process.env.SHOW) console.log(`${l.slug} | ${l.name.slice(0, 40)} | ${l.tags.join('+')} → ${e.tags.join('+') || '-'} | ${(l.eligibilityQuote ?? '').slice(0, 40)} → ${(e.eligibilityQuote ?? '').slice(0, 170)}`); }
  return e ? { ...l, ...e } : l;
});
writeListings(LISTINGS_PATH, file.generatedAt, listings);
console.log(`원문 자격으로 바꾼 공고 ${n}`);
