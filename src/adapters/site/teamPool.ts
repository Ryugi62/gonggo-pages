// SPEC §125 — /team/pool.json과 서버가 미리 그리는 첫 칸이 같이 쓰는 자료. 팀이 필요 없는 공고(teamless)는 뺀다
import { SHELF_TOPICS } from '@gonggokok/core';
import { eligibilityText } from '../../domain/displayText.ts';
import { deadlineTimeOf } from '../../domain/freshness.ts';
import { isTeamPick, type TeamEvent } from '../../domain/teamPick.ts';
import { cleanTitle } from '../../application/findFlow.ts';
import { listings, bodyOf, prepOf, teamlessOf } from './data.ts';
import { orgOf, topicOf } from './shelf.ts';
import { startPool } from './startPool.ts';

const textOf = (l: (typeof listings)[number]) => [l.name, ...bodyOf(l.url), eligibilityText(l), ...l.clauses.map((c) => c.quote), prepOf(l.slug)?.deliverable].filter(Boolean).join('\n');
/** 서버가 모집을 받는 공고(team-catalog)와 같은 묶음 — 여기 없는 공고를 고르면 올리기가 거절된다 */
const known = (() => { let s: Set<unknown> | undefined; return () => s ??= new Set(startPool().map((r) => r[0])); })();
let rows: TeamEvent[] | undefined;
export const teamPool = (): TeamEvent[] => rows ??= listings.filter((l) => !teamlessOf(l) && known().has(l.slug)).map((l) => ({
  slug: l.slug, name: cleanTitle(l.name), org: orgOf(l), deadline: l.deadline, time: deadlineTimeOf(l.deadlineTime) ?? null,
  topic: SHELF_TOPICS.indexOf(topicOf(l)), prize: l.prize || null, pick: isTeamPick(l, textOf(l)),
}));
