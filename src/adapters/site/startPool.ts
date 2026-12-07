// 어댑터: 커밋된 공개 파일(listings.json + prep.json) → 추천 재료. 원천 jsonl은 읽지 않는다.
import prep from '../../../data/prep.json';
import { allListings, today } from './data.ts';
import { buildPool, encodePool } from '../../application/startFlow.ts';
import { cleanForList } from '../../application/listClean.ts';
import type { PrepSource } from '../../application/prepSources.ts';

export const startPool = () => encodePool(buildPool(cleanForList(allListings, today), prep as Record<string, PrepSource>, today));   // 12/07 재검수: 찾기·추천이 같은 정리 목록
