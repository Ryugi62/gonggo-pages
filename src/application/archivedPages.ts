// 세 문 통일 「빼거나 옮기는 것 8」 — 어느 화면에서도 링크가 없고 검색으로만 들어오는 웹 5종의 보관 목록 한 곳.
// 보관 = 주소·200·사이트맵 그대로 + 주 흐름 화면에서 가는 링크 0. 파일은 옮기지 않는다(옮기면 주소가 바뀐다).
// 검색 색인(noindex) 여부는 사용 기록·검색 노출 실측 뒤 판정 — 지금 null이라 끄지 않는다.
export interface ArchivedPage {
  /** 주소 머리(날짜가 붙는 것은 앞부분만) */
  prefix: string;
  /** 사이트맵에 있어야 하나 — /pro/는 처음부터 사이트맵 밖(AWS 빌드에만 있는 가격 화면) */
  inSitemap: boolean;
}

export const ARCHIVED_PAGES: readonly ArchivedPage[] = [
  { prefix: '/pro/', inSitemap: false },
  { prefix: '/digest/', inSitemap: true },
  { prefix: '/clauses/ai/', inSitemap: true },
  { prefix: '/clauses/duplicate/', inSitemap: true },
  { prefix: '/solo/', inSitemap: true },
  { prefix: '/ai-ok/', inSitemap: true },
];

/** HTML 안 href 중 보관 주소로 가는 것(없어야 하는 링크 탐지) */
export function archivedPathsIn(html: string): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(/href="([^"#?]*)/g)) if (ARCHIVED_PAGES.some((p) => m[1].startsWith(p.prefix))) out.push(m[1]);
  return out;
}
