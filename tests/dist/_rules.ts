// 그날 자료에서 화면과 같은 규칙으로 센 기대값 — 건수와 공고는 날마다 바뀌므로 시험에 숫자를 못 박지 않는다(12/24: 저절로 돈 아홉 번 중 여덟 번이 못 박은 숫자로 멈췄다)
import { index, listings, today, calendarFeeds } from '../../src/adapters/site/data.ts';
import { FIND_PAGE } from '../../src/application/findFlow.ts';
import { foldRows } from '../../src/application/soonFold.ts';
import { shelfLead, shelfTopics, topicRows } from '../../src/adapters/site/shelf.ts';

/** 찾기와 첫 화면이 서버에서 먼저 그리는 줄 — FindScreen과 같은 길. 상시 공고가 섞이면 마감 날짜가 있는 줄은 그만큼 적다 */
export const firstRows = () => { const t = shelfTopics[0]!.t, lead = new Set(shelfLead(t, 3).map((l) => l.slug)); return foldRows(topicRows(t), today).rest.filter((l) => !lead.has(l.slug)).slice(0, FIND_PAGE); };   // 첫 주제 하나만, 앞 카드 셋은 뺀다(12/29: 첫 주제가 서른 줄이 안 되는 날 어긋남)
export const FIND_ROW = /<li\b[^>]*data-group="find"/g;
/** 캘린더로 받기 쪽이 있는 캘린더 — 전체와 이번 주 창업은 주간 쪽에 있다 */
export const calPageFeeds = () => calendarFeeds.map((f) => f.slug).filter((s) => s !== 'all' && s !== 'founder-week').sort();
export { index, listings, today };
