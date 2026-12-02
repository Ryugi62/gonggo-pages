// 어댑터: 커밋된 공개 파일(data/kit.json) → 열린 공고의 채점표 인용. 빌드 때만 읽는다(런타임 스크래핑 없음).
import kit from '../../../data/kit.json';
import { allListings, today } from './data.ts';
import { buildPool } from '../../application/startFlow.ts';
import { kitFor } from '../../application/frameBoard.ts';
import prep from '../../../data/prep.json';
import type { PrepSource } from '../../application/prepSources.ts';

export const startKit = () => kitFor(kit as never, buildPool(allListings, prep as Record<string, PrepSource>, today).map((l) => l.slug));
