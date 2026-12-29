// 어댑터: 커밋된 공개 파일(listings.json + prep.json) → 추천 재료. 원천 jsonl은 읽지 않는다.
import { attachTracks } from '../../domain/tracks.ts';
import prep from '../../../data/prep.json';
import { listings, today, lendSet, whoRows, cashMap } from './data.ts';
import { buildPool, encodePool } from '../../application/startFlow.ts';
import { listTargets } from '../../domain/bodyElig.ts';
import { attachTargets } from '../../application/homeShelf.ts';
import type { PrepSource } from '../../application/prepSources.ts';

export const startPool = () => attachTracks(attachTargets(encodePool(buildPool(listings, prep as Record<string, PrepSource>, today, lendSet, new Map([...whoRows].flatMap(([k, v]) => (v.agency ? [[k, v.agency] as const] : []))), cashMap)), new Map(listings.map((l) => [l.slug, listTargets(l)])), new Map(listings.map((l) => [l.slug, l.tags]))), new Map(listings.flatMap((l) => (l.tracks ? [[l.slug, l.tracks] as const] : []))));   // 18칸 = 빌려 주는 공고(core encodePool, 12/26)   // §64 끝 칸 = 대상 태그(목록 행 비교 줄)   // 찾기·추천이 같은 정리 목록(data.ts의 core listRows 결과 — 공고 수²라 한 번만 돈다)
