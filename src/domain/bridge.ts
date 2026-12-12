// SPEC §58 — 웹→토스 전환 브리지 도메인(순수 함수, 프레임워크·I/O·어댑터 모름)
import type { Category } from './category.ts';
import type { ReadCard } from './readCard.ts';
import { APP_DOOR_PING } from './tossLink.ts';

export type BridgeTargetMode = 'toss_app' | 'web_checkout';
export type BridgeDevice = 'mobile' | 'pc';
export type BridgePage = 'detail' | 'home' | 'read' | 'pro' | 'other';
export type BridgeAction = 'cta_click' | 'qr_open';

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
  test?: boolean;
}): string {
  const q = new URLSearchParams();
  q.set('action', params.action);
  q.set('device', params.device);
  q.set('page', params.page);
  if (params.slug && SAFE_SLUG.test(params.slug)) q.set('slug', params.slug);
  if (params.test) q.set('gk_test', '1');
  return `${APP_DOOR_PING}?${q.toString()}`;
}
