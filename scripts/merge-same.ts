// SPEC §69 — 지금 나가 있는 자료에서 같은 공고를 합친다(새로 모으지 않음). 맥에서만 돌리고 deploy.sh로 내보낸다: 서버의 옛 주소 표가 같이 바뀌어야 한다.
import { mergeAndRemember, readMoved } from '../src/adapters/movedFile.ts';
import { readListings, writeListings } from '../src/adapters/listingWriter.ts';
import { isGoogleIndexableListing } from '../src/domain/googleIndex.ts';
import { isOpen } from '../src/domain/freshness.ts';
import { shownBodies } from '../src/adapters/bodyStore.ts';
import { readFileSync } from 'node:fs';
import type { PublicListing } from '../src/domain/listing.ts';
import { LISTINGS_PATH, buildDay, buildTime } from '../src/infrastructure/config.ts';

const { generatedAt, listings } = readListings(LISTINGS_PATH);
const today = buildDay(), now = buildTime();
const bodyUrls = new Set([...shownBodies().values()].filter((b) => b.lines.length).map((b) => b.url));
const count = (l: PublicListing[]) => {
  const prep = new Set(Object.keys(JSON.parse(readFileSync('data/prep.json', 'utf8'))));
  return `전체 ${l.length} · 열림 ${l.filter((x) => isOpen(x, today, now)).length} · 구글에 내는 쪽 ${l.filter((x) => isGoogleIndexableListing(x, today, now, prep, bodyUrls)).length}`;
};
console.log(`전: ${count(listings)}`);
const out = mergeAndRemember(listings, new Set(listings.map((l) => l.slug)), true);
writeListings(LISTINGS_PATH, generatedAt, out);
console.log(`뒤: ${count(out)} · 옛 주소 ${Object.keys(readMoved()).length}`);
