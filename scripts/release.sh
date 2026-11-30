#!/usr/bin/env bash
# 주간 스윕 뒤 재생성·배포: 내보내기 → 테스트 → 빌드 → 산출물 테스트 → 커밋·푸시 → 프로덕션 배포
# 사용: npm run release   (원천 경로 바꾸기: OPPS_PATH=/path/to/opportunities.jsonl npm run release)
set -euo pipefail
cd "$(dirname "$0")/.."
# >>> UX 검수 관문 — 실행기(Claude·Codex·사람)와 무관하게 여기서 판정(Jarvis io-202611302136: 11/29 Codex가 이 스크립트를 직접 실행해 훅 관문을 비켜 감)
# 화면 변경 없는 데이터 재배포는 UX_GATE_EXEMPT="<사유>" (지금 UI 지문이 과거 검수 통과 지문일 때만 통과). 볼트가 없는 곳(다른 맥·CI)은 건너뛴다.
UXG="${JARVIS_HOME:-$HOME/jarvis}/_system/production/infrastructure/ux_review.py"
if [ -f "$UXG" ]; then
  python3 "$UXG" gate "$(pwd)" ${UX_GATE_EXEMPT:+--exempt "$UX_GATE_EXEMPT"} || exit 1
fi
# <<< UX 검수 관문
npm run export
npm test
npm run build
npm run test:dist
if ! git diff --quiet -- data/listings.json; then
  git add data/listings.json
  git commit -q -m "data: 공고 재생성 $(node -e 'console.log(require("./data/listings.json").generatedAt)')"
  git push -q origin main
fi
vercel deploy --prod --yes
