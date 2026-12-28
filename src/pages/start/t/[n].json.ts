import { SHELF_TOPICS } from '@gonggokok/core';
import { topicFile } from '../../../adapters/site/shelf.ts';

// SPEC §110 — 상세 왼쪽 같은 주제 목록. 상세 HTML 40KB 한도 때문에 따로 받는다
export const getStaticPaths = () => SHELF_TOPICS.map((t, n) => ({ params: { n: String(n) }, props: { t } }));
export function GET({ props }: { props: { t: (typeof SHELF_TOPICS)[number] } }) {
  return new Response(JSON.stringify(topicFile(props.t)), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
