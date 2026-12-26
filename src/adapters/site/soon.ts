// 곧 열릴 공고 쪽 자료(정한모양-곧열릴공고-2026-12-27): data/upcoming.json 예고 줄 + 지금 열린 공고로 잇기. 정본 공고 장부와 섞지 않는다
import file from '../../../data/upcoming.json';
import { listings, today } from './data.ts';
import { soonRows, waitingCount, type Upcoming, type SoonRow } from '../../application/upcoming.ts';
import { isClean } from '../../domain/privacy.ts';

export const soonSource: { title: string; url: string } = file.source;
/** 공개 산출물 금지 낱말이 든 칸은 다른 공개 칸처럼 비운다(사업명·달은 그대로). 12/27 포스트팁스 대상 1칸 */
const clean = (r: SoonRow): SoonRow => ({ ...r, summary: isClean(r.summary) ? r.summary : '', target: isClean(r.target) ? r.target : '', support: r.support.filter((x) => isClean(x)) });
export const soon = soonRows(file.items as Upcoming[], listings.map((l) => ({ slug: l.slug, name: l.name, deadline: l.deadline, rolling: l.rolling, organizer: l.organizer })), today).map(clean);
export const soonWaiting = waitingCount(soon, today);
