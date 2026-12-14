// SPEC §58 — 웹→토스 전환 브리지 도메인(순수 함수, 프레임워크·I/O·어댑터 모름)
import type { Category } from './category.ts';
import type { ReadCard } from './readCard.ts';
import { APP_DOOR_PING } from './tossLink.ts';
import type { BridgeChannel } from './visitor.ts';
export type { BridgeChannel } from './visitor.ts';
export { classifyReferrer } from './visitor.ts';

export type BridgeTargetMode = 'toss_app' | 'web_checkout';
export type BridgeDevice = 'mobile' | 'pc';
export type BridgePage = 'detail' | 'closed' | 'home' | 'read' | 'pro' | 'other';
export type BridgeAction = 'cta_click' | 'qr_open' | 'card_view';

export interface BridgeDestination {
  mode: BridgeTargetMode;
  mobileUrl: string;
  pcQrUrl: string;
  ctaLabelMobile: string;
  ctaLabelPc: string;
  qrTitle: string;
  qrDesc: string;
  qrCloseLabel: string;
}

export interface BridgePreview {
  headline: string;
  points: string[];
  draftHeading: string;
  unlockedOutline: string;
  lockedOutlines: string[];
  lockHint: string;
}

const MOBILE_UA = /iPhone|iPad|iPod|Android|Mobile/i;
const SAFE_SLUG = /^[A-Za-z0-9_-]{1,80}$/;

export function detectBridgeDevice(userAgent: string): BridgeDevice {
  return MOBILE_UA.test(userAgent || '') ? 'mobile' : 'pc';
}

export function resolveBridgeDestination(input: {
  mode: BridgeTargetMode;
  slug?: string;
  tossUrl: string;
  webCheckoutUrl?: string;
}): BridgeDestination {
  if (input.mode === 'web_checkout') {
    const checkout = input.webCheckoutUrl || '/checkout/';
    return {
      mode: 'web_checkout',
      mobileUrl: checkout,
      pcQrUrl: checkout,
      ctaLabelMobile: '이 공고 AI 기획서 초안 바로 받기',
      ctaLabelPc: '이 공고 AI 기획서 초안 바로 받기',
      qrTitle: '이 공고 AI 기획서 초안 받기',
      qrDesc: '웹에서 바로 이 공고 맞춤 기획서 초안을 생성해요',
      qrCloseLabel: '닫기',
    };
  }
  return {
    mode: 'toss_app',
    mobileUrl: input.tossUrl,
    pcQrUrl: input.tossUrl,
    ctaLabelMobile: '토스에서 전체 초안 무료 1회 받기',
    ctaLabelPc: '토스에서 전체 초안 무료 1회 받기',
    qrTitle: '토스 앱에서 이 공고 초안 받기',
    qrDesc: '폰 카메라로 찍으면 토스 앱에서 이 공고 AI 초안 1회 무료 생성',
    qrCloseLabel: '닫기',
  };
}

const FALLBACK_POINTS: Record<Category, string[]> = {
  공모전: [
    '주최 기관이 왜 이 공모전을 여는지 배경부터 첫 문단에 맞춰요.',
    '심사 항목 순서대로 근거를 배치하면 빠지는 항목을 줄일 수 있어요.',
  ],
  해커톤: [
    '주제와 필수 기술·API 연결을 첫 화면에서 바로 보여 주는 게 중요해요.',
    '기능을 늘리기보다 끝까지 돌아가는 핵심 시연 1장면에 집중해요.',
  ],
  지원사업: [
    '신청 자격과 지원 목적에 맞는지 서류 첫 장에서 바로 드러내요.',
    '평가표 항목 순서대로 문제·실적·사업비 계획을 근거와 함께 적어요.',
  ],
  대외활동: [
    '모집 기관이 기대하는 활동 모습과 내 경험을 한 줄로 이어 적어요.',
    '활동 기간 중 직접 만들어 낼 결과물을 구체적으로 제안하면 눈에 띄어요.',
  ],
  장학: [
    '지원 자격과 제외 조건을 원문에서 항목별로 먼저 대조해요.',
    '학업·진로 계획과 장학금 활용 방향을 구체적인 일정으로 정리해요.',
  ],
};

const OUTLINE_BY_CATEGORY: Record<Category, { unlocked: string; locked: [string, string] }> = {
  공모전: {
    unlocked: '1. 공모 주제 해석과 핵심 문제 정의',
    locked: ['2. 심사기준 맞춤 해결 아이디어·차별점', '3. 실행 계획·기대 효과 요약'],
  },
  해커톤: {
    unlocked: '1. 해결할 문제와 대상 사용자 1장면',
    locked: ['2. 핵심 기능·기술 스택·시연 흐름', '3. 심사 항목별 어필 포인트'],
  },
  지원사업: {
    unlocked: '1. 사업 배경과 타깃 고객의 핵심 문제',
    locked: ['2. 해결 방안·차별성·실행 로드맵', '3. 사업비 활용 계획·기대 성과'],
  },
  대외활동: {
    unlocked: '1. 지원 동기와 기관 활동 목표 연결',
    locked: ['2. 관련 경험·강점 근거 정리', '3. 활동 중 실행할 구체 제안'],
  },
  장학: {
    unlocked: '1. 지원 배경과 학업·진로 목표',
    locked: ['2. 장학금 활용 및 성장 계획', '3. 제출 서류·마감 최종 점검표'],
  },
};

export function buildBridgePreview(input: {
  category: Category;
  name: string;
  aiUse?: string;
  readCard: ReadCard | null;
}): BridgePreview {
  const basePoints = input.readCard
    ? [input.readCard.axes.needs.line, input.readCard.axes.strategy.line]
    : FALLBACK_POINTS[input.category] ?? FALLBACK_POINTS['공모전'];

  const points = [...basePoints];
  if (input.aiUse === 'FORBIDDEN') {
    points.push('원문에 AI 사용 제한 문구가 있어 구성·점검표 중심으로 준비해요.');
  } else if (input.readCard?.axes.polish.line) {
    points.push(input.readCard.axes.polish.line);
  }

  const outline = OUTLINE_BY_CATEGORY[input.category] ?? OUTLINE_BY_CATEGORY['공모전'];
  return {
    headline: '이 공고, 뭐부터 써야 붙을까?',
    points: points.slice(0, 3),
    draftHeading: 'AI 기획서 초안 미리보기',
    unlockedOutline: outline.unlocked,
    lockedOutlines: [...outline.locked],
    lockHint: '나머지 초안은 토스 앱에서 무료 1회로 바로 받아요',
  };
}

export function buildBridgeIntentPath(params: {
  action: BridgeAction;
  device: BridgeDevice;
  page: BridgePage;
  slug?: string;
  src?: BridgeChannel;
  test?: boolean;
}): string {
  const q = new URLSearchParams();
  q.set('action', params.action);
  q.set('device', params.device);
  q.set('page', params.page);
  if (params.slug && SAFE_SLUG.test(params.slug)) q.set('slug', params.slug);
  if (params.src) q.set('src', params.src);
  if (params.test) q.set('gk_test', '1');
  return `${APP_DOOR_PING}?${q.toString()}`;
}

/** SPEC §61 — 앱 문 링크에 싣는 쿼리: 어느 면(page)에서, 어느 유입원(ch)으로 왔는지. */
export function bridgeAppQuery(page: BridgePage, ch: BridgeChannel): string {
  return `src=web_${page}&ch=${ch}`;
}

const ONELINK_HOST = 'toss.onelink.me';
/**
 * SPEC §61 — 앱 문 링크에 유입원 쿼리를 싣는다. 쿼리가 앱까지 가는 것은 onelink 안의 진입 스킴(af_dp·deep_link_value = intoss://…)뿐 —
 * 앱이 스킴 문자열을 그대로 받는다. 공식 단축 링크(minion.toss.im)와 웹 경로는 쿼리가 앱까지 간다는 근거가 없어 그대로 둔다.
 */
export function withBridgeSrc(url: string, page: BridgePage, ch: BridgeChannel): string {
  let u: URL;
  try { u = new URL(url); } catch { return url; }
  if (u.hostname !== ONELINK_HOST) return url;
  const add = bridgeAppQuery(page, ch);
  for (const k of ['af_dp', 'deep_link_value']) {
    const v = u.searchParams.get(k);
    if (!v || !v.startsWith('intoss://') || /[?&]src=web_/.test(v)) continue;
    u.searchParams.set(k, `${v}${v.includes('?') ? '&' : '?'}${add}`);
  }
  return u.toString();
}

export interface ClosedBridge { headline: string; line: string; cta: string; qrTitle: string; qrDesc: string }
/** SPEC §61 AC-61-1 — 마감 상세 카드 문구. 열린 공고 수는 빌드 값, 가격·무료·초안 약속 없음(링크는 앱 첫 화면 — 12/15 검수 막힘: 열린 공고용 QR 문구 재사용 금지). */
export function buildClosedBridge(input: { openCount: number; categoryName: string }): ClosedBridge {
  const n = input.openCount > 0 ? ` ${input.openCount}건` : '';
  return {
    headline: `조건에 맞는 ${input.categoryName}만 골라 보기`,
    line: `토스 공고콕에서 조건을 고르면 접수 중인 ${input.categoryName}${n} 중 맞는 것만 보여 줘요`,   // 3차 검수 r2: 「골라」 반복 제거
    cta: '토스에서 열기',
    qrTitle: `조건에 맞는 ${input.categoryName}만 골라 보기`,   // 4차 검수 r2: 줄 약속을 대화상자까지 잇는다
    qrDesc: `폰 카메라로 찍으면 토스 공고콕이 열려요. 조건을 고르면 접수 중인 ${input.categoryName}${n} 중 맞는 것만 보여 줘요`,
  };
}
