import { readDeadlineTracks } from '../../src/adapters/deadlineFixStore.ts';
import { readListings } from '../../src/adapters/listingWriter.ts';
import { withTrack } from '../../src/domain/tracks.ts';
import { buildDay, buildTime } from '../../src/infrastructure/config.ts';
import { withoutDdayTag } from '../../src/application/listClean.ts';

/** 화면이 싣는 그대로의 공고(§70 — 부문별 마감이면 지금 부문의 마감). 완성본 시험은 모두 여기서 읽는다 */
export function siteData(): { generatedAt: string; listings: any[] } {
  const file = readListings('data/listings.json'), tracks = readDeadlineTracks();
  return { ...file, listings: file.listings.map(withoutDdayTag).map((l) => withTrack(l, tracks.get(l.url), buildDay(), buildTime())) };
}
