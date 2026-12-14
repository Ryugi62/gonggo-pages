// SPEC §62 주간 판정표 — 순수 함수. 주간 숫자 한 줄 → 지표별 통과·미달 + 미리 정한 다음 조치 1개.
// 조치는 Jarvis 🤖 칸이 실행한다. 판정에 사용자 답을 요구하지 않는다(AC-62-4).

export interface WeeklyMetrics {
  weekEnd: string; // YYYY-MM-DD(KST), 그 주 마지막 날
  supplyAgeDays: number | null; // 라이브 status.json generatedAt 이 며칠 묵었나
  newOpen7d: number | null; // 7일 동안 새로 들어온 열린 공고 수(status.json newSlugs 합)
  webLandings7d: number | null; // 웹 사람 착지(visits.ts, 운영자·시험 제외)
  cardViews7d: number | null; // 앱 문 카드 노출(card_view)
  cardClicks7d: number | null; // 앱 문 카드 클릭(cta_click + qr_open)
  webToAppClicks7d: number | null; // 웹 모든 앱 문 클릭 합
  appNew7d: number | null; // 토스 콘솔 신규 유저 7일 합
  appEnterWeb7d: number | null; // 콘솔 enter_src_web_* 7일 합
  paywallView7d: number | null; // 콘솔 paywall_view 7일
  strangerPayments: number | null; // 출시 뒤 누적 모르는 사람 결제
  googleIndexed: number | null; // 서치 콘솔 gonggo 색인 페이지 수(또는 site: 결과 수)
}

export type ActionId = 'A1' | 'A2' | 'A3' | 'A4' | 'A5' | 'A6' | 'A7' | 'A8' | 'M1' | 'P1';

export interface VerdictRow {
  metric: string;
  rule: string; // 기준을 사람 말로
  value: number | null;
  pass: boolean | null; // null = 잴 수 없음
  action: ActionId | null;
  text: string; // 조치 문장(통과면 「그대로」)
}

/** 조치 사전 — 문장은 Jarvis가 그대로 실행할 수 있는 한 동작. */
export const ACTIONS: Record<ActionId, string> = {
  A1: '공급 회차 실패 로그를 읽고 고친 뒤 워크플로를 다시 돌린다(gh run rerun) — 그날 status.json이 오늘 날짜인지 재조회',
  A2: '0건이 난 수집 채널을 수집기 표의 다음 후보 채널로 바꾸고 fixture 시험을 갱신한다',
  A3: '열린 공고 상위 100개 URL을 IndexNow·서치 콘솔 색인 요청에 넣고 사이트맵을 다시 제출한다',
  A4: '앱 문 카드를 첫 화면 정보 행 바로 위로 올린 변형 B를 배포한다(UX 검수 3 뒤)',
  A5: '앱 문 카드 문구를 변형 B(그 공고 분류의 열린 공고 수와 마감 임박 수를 숫자로)로 바꿔 배포한다(UX 검수 3 뒤)',
  A6: '토스 콘솔 검색 키워드·부제를 상위 착지 검색어 5개로 2차 교체하고 검토를 요청한다',
  A7: '앱 무료 1회 초안 진입을 목록 첫 화면 카드로 앞당긴 번들을 올리고 검토를 요청한다',
  A8: '앱 원격 목록 갱신이 실제로 반영되는지 콘솔 이벤트와 app-data 응답을 재조회해 끊긴 곳을 고친다',
  M1: '이 지표의 측정 경로(로그·콘솔 화면·서치 콘솔)를 다시 열어 값을 채운다 — 못 열면 막힌 원인을 고친다',
  P1: '피벗 P1 실행: 콘솔의 꺼진 단건 상품(3,300원)을 켜고 잠김 화면을 「이 공고 전체 초안 1건」 단건 구매로 바꾼 번들을 올린다',
};

const KILL_DATE = '2026-12-27';

type Rule = { metric: string; rule: string; value: (m: WeeklyMetrics) => number | null; ok: (v: number, m: WeeklyMetrics) => boolean; action: ActionId };

const pct = (a: number | null, b: number | null): number | null => (a == null || b == null ? null : b === 0 ? 0 : Math.round((a / b) * 1000) / 10);

export const RULES: Rule[] = [
  { metric: 'supply_fresh', rule: '공급 상태 파일이 1일 이하로 묵음', value: (m) => m.supplyAgeDays, ok: (v) => v <= 1, action: 'A1' },
  { metric: 'new_open', rule: '7일 새 열린 공고 ≥ 50', value: (m) => m.newOpen7d, ok: (v) => v >= 50, action: 'A2' },
  { metric: 'web_landings', rule: '7일 웹 사람 착지 ≥ 50', value: (m) => m.webLandings7d, ok: (v) => v >= 50, action: 'A3' },
  { metric: 'card_view_rate', rule: '착지 대비 카드 노출 ≥ 50%', value: (m) => pct(m.cardViews7d, m.webLandings7d), ok: (v) => v >= 50, action: 'A4' },
  { metric: 'card_ctr', rule: '카드 노출 대비 클릭 ≥ 3%', value: (m) => pct(m.cardClicks7d, m.cardViews7d), ok: (v) => v >= 3, action: 'A5' },
  { metric: 'app_new', rule: '7일 앱 신규 ≥ 5', value: (m) => m.appNew7d, ok: (v) => v >= 5, action: 'A6' },
  { metric: 'app_enter_web', rule: '웹 클릭이 있으면 앱 enter_src_web ≥ 1', value: (m) => m.appEnterWeb7d, ok: (v, m) => (m.webToAppClicks7d ?? 0) === 0 || v >= 1, action: 'A8' },
  { metric: 'paywall', rule: '7일 유료 화면 보기 ≥ 10', value: (m) => m.paywallView7d, ok: (v) => v >= 10, action: 'A7' },
  { metric: 'google_indexed', rule: '구글 색인 ≥ 1', value: (m) => m.googleIndexed, ok: (v) => v >= 1, action: 'A3' },
];

export function judgeWeek(m: WeeklyMetrics): VerdictRow[] {
  const rows: VerdictRow[] = RULES.map((r) => {
    const v = r.value(m);
    if (v == null) return { metric: r.metric, rule: r.rule, value: null, pass: null, action: 'M1', text: ACTIONS.M1 };
    const pass = r.ok(v, m);
    return { metric: r.metric, rule: r.rule, value: v, pass, action: pass ? null : r.action, text: pass ? '그대로' : ACTIONS[r.action] };
  });
  // kill 판정 — 12/27부터만 걸린다(그 전엔 판정 안 함)
  const due = m.weekEnd >= KILL_DATE;
  const sp = m.strangerPayments;
  if (!due) rows.push({ metric: 'kill', rule: `${KILL_DATE}부터 모르는 사람 결제 ≥ 1`, value: sp, pass: null, action: null, text: `${KILL_DATE} 전 — 판정하지 않음` });
  else if (sp == null) rows.push({ metric: 'kill', rule: `${KILL_DATE}부터 모르는 사람 결제 ≥ 1`, value: null, pass: null, action: 'M1', text: ACTIONS.M1 });
  else rows.push({ metric: 'kill', rule: `${KILL_DATE}부터 모르는 사람 결제 ≥ 1`, value: sp, pass: sp >= 1, action: sp >= 1 ? null : 'P1', text: sp >= 1 ? '그대로 — 다음 목표 월 결제 합으로 넘어감' : ACTIONS.P1 });
  return rows;
}
