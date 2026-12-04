// 어댑터: 커밋된 data/app-slugs.json(scripts/app-slugs.ts가 앱 번들과 대조해 만든 목록) → 도메인 appSlugOf 입력.
import file from '../../../data/app-slugs.json';
import prepFile from '../../../data/app-prep-slugs.json';
import { appDoorFor, appSlugOf } from '../../domain/tossLink.ts';

const inApp = new Set(file as string[]);
export const appLinkOf = (slug: string): string | null => appSlugOf(slug, inApp);

// §55 7회차(검수 6회차 r2): 웹 공고 상세의 앱 문 = 잠김 화면과 같은 공고별 링크(준비 틀 → 상세 → 첫 화면).
const inPrep = new Set(prepFile as string[]);
export const appDoorOfSlug = (slug: string) => appDoorFor(slug, inPrep, inApp);
