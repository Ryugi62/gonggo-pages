import { APP_HOME_LINK, APP_SCHEME, appDetailScheme, carryFromWeb, prepFrameScheme, type PrepCarry, subscriptionOffer, tossOpenLink } from '@gonggokok/core';

/** §55 4회차: 웹 답 → 앱 조건 2개(core 한 곳) — 화면 스크립트는 domain만 가져온다. */
export { carryFromWeb };
// SPEC §28·§30 — 토스 앱 미니앱 「공고콕」으로 가는 링크. 순수: 문자열 → 문자열.
/** 앱인토스 콘솔 「홍보 소재」 공식 단축 링크 — 토스 미설치·PC·딥링크가 안 열릴 때의 폴백이자 앱 홈 */
export const TOSS_MINIAPP_URL = APP_HOME_LINK; // §55: core appLinks 한 곳
/** §61: 앱 첫 화면을 진입 스킴으로 여는 onelink — 공식 단축 링크와 달리 스킴 쿼리(src·ch)를 앱이 받는다(단축 링크는 쿼리 전달 근거 없음). 마감 카드 전용. */
export const APP_HOME_SCHEME_LINK = tossOpenLink(`${APP_SCHEME}/`);
export const TOSS_MINIAPP_COPY = {
  title: '토스 앱에서 마감 임박 공고를 한눈에 봐요',
  sub: '공고 마감과 AI 사용 규정을 토스 앱 미니앱 공고콕에서 볼 수 있어요.',
} as const;

/** 공고별 도착 화면이 다르므로 문구도 도착 화면에 맞춘다(11/22 검수: 「이 공고에 맞춘」 약속 불이행) */
export const TOSS_APP_COPY = {
  generic: '토스 앱에서 공고콕 열기',
  specific: '토스 앱에서 이 공고 열기',
  genericSub: '마감 임박 공고와 AI 사용 규정을 앱에서 봐요',
  specificSub: '앱에서 이 공고의 자격·마감을 바로 열어요',
} as const;

const SLUG = /^[A-Za-z0-9_-]{1,80}$/;

/** 앱 공식 형식 `intoss://gonggokok/p/<slug>.html`(앱 번들 routeFromScheme과 같은 slug 규칙). 위험한 slug는 null */
export function appDeepLink(slug: string): string | null {
  return SLUG.test(slug) ? `intoss://gonggokok/p/${slug}.html` : null;
}

/** 앱 번들에 같은 공고 화면이 있을 때만 딥링크, 없으면 null(앱 홈 링크만) */
export function appSlugOf(slug: string, inApp: ReadonlySet<string>): string | null {
  return inApp.has(slug) ? appDeepLink(slug) : null;
}

/**
 * SPEC §33 AC-126~128 — 문(appDoor): 앱으로 가는 링크 1개의 값 전부. 상세·읽는 법·홈·/pro가 이 함수 하나를 쓴다.
 * href는 첫 화면 공식 링크뿐 — 공고별 딥링크는 어디서도 켜지 않는다.
 */
export const APP_DOOR_PING = '/intent/app-card';
export function appDoor() {
  return {
    href: TOSS_MINIAPP_URL,
    label: WEB_OFFER.ctaHome, // §55 2회차: 앱 문 글자 한 가지(core)
    sub: '마감 임박 공고를 앱에서도 봐요',
    pcNote: '휴대폰의 토스 앱에서 열려요',
    ping: APP_DOOR_PING,
    intent: APP_DOOR_PING,
  } as const;
}

/** §55 G1·G3 — 잠김 화면 버튼: 앱 번들에 이 공고 준비 틀이 있으면 토스 앱 그 틀로 바로(onelink deep_link_value), 없으면 앱 첫 화면. */
/** §55 7회차(검수 6회차 r1 심각도 3): 앱에 이 공고 준비 틀이 없을 때 잠김 화면 부제 — 「모든 공고의 준비 틀이 열려요」는 이 공고에선 지킬 수 없는 약속이다. */
export const LOCK_SUB_NO_PREP = { detail: '이 공고 준비 틀은 아직 앱에 없어요. 앱에서 이 공고 정보는 바로 볼 수 있어요', home: '이 공고 준비 틀은 아직 앱에 없어요. 앱에서 다른 공고 준비 틀을 볼 수 있어요' } as const;

/** §55 7회차(검수 6회차 r2): 공고 하나의 앱 문 — 준비 틀이 앱에 있으면 그 틀, 상세만 있으면 그 공고, 없으면 appDoor() 그대로. */
export function appDoorFor(slug: string, inAppPrep: ReadonlySet<string>, inAppDetail: ReadonlySet<string>) {
  const base = appDoor();
  if (inAppPrep.has(slug)) return { ...base, href: prepFrameLink(slug, inAppPrep), label: WEB_OFFER.cta, sub: '토스 앱에서 이 공고 준비 틀이 바로 열려요' } as const;
  if (inAppDetail.has(slug)) return { ...base, href: prepFrameLink(slug, new Set(), {}, inAppDetail), label: WEB_OFFER.ctaDetail, sub: '토스 앱에서 이 공고가 바로 열려요' } as const;
  return base;
}

export function prepFrameLink(slug: string, inAppPrep: ReadonlySet<string>, carry: PrepCarry = {}, inAppDetail: ReadonlySet<string> = new Set()): string {
  // §55 4회차: 웹 답 중 같은 뜻 2개(주당 시간·온라인/대면)를 앱으로(검수 3회차 r1·r3) · 준비 틀이 없어도 앱에 상세가 있으면 그 공고로(검수 4회차 r1)
  const scheme = inAppPrep.has(slug) ? prepFrameScheme(slug, carry) : inAppDetail.has(slug) ? appDetailScheme(slug) : null;
  return scheme ? tossOpenLink(scheme) : APP_HOME_LINK;
}

/** §55 — 웹 구독 약속(core 한 곳). 화면 스크립트는 domain만 import한다(AC-64) — 여기서 넘긴다. */
export const WEB_OFFER = subscriptionOffer('web');
