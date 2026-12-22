// SPEC §66 AC-66-19 — 옮겨 둔 공고 내용의 자격이 모음 사이트 분류(「제한 없음」)와 어긋나면 원문 자격으로 바꾼다. 매일 회차가 공고 내용 채우기 바로 뒤에 부른다(네트워크 없음).
import { eligFromBody } from '../src/domain/bodyElig.ts';
import { readBodies } from '../src/adapters/bodyStore.ts';
import { readListings, writeListings } from '../src/adapters/listingWriter.ts';
import { LISTINGS_PATH } from '../src/infrastructure/config.ts';

const file = readListings(LISTINGS_PATH);
const bodies = readBodies();
let n = 0;
const listings = file.listings.map((l) => {
  const e = eligFromBody(l, bodies.get(l.url)?.lines ?? []);
  if (e) n++;
  return e ? { ...l, ...e } : l;
});
writeListings(LISTINGS_PATH, file.generatedAt, listings);
console.log(`원문 자격으로 바꾼 공고 ${n}`);
