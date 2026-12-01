// 어댑터: 커밋된 공개 파일(listings.json + prep.json) → 추천 재료. 원천 jsonl은 읽지 않는다.
import prep from '../../../data/prep.json';
import { allListings, today } from './data.ts';
import { buildPool, encodePool } from '../../application/startFlow.ts';
import type { PrepSource } from '../../application/prepSources.ts';

export const startPool = () => encodePool(buildPool(allListings, prep as Record<string, PrepSource>, today));
