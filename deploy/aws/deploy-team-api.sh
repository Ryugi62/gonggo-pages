#!/usr/bin/env bash
# 공고콕 팀 매칭 API(SPEC §51) → AWS EC2: deploy/api 동기화 → 이미지 빌드 → gonggo-team 컨테이너 교체. 웹(deploy.sh)보다 먼저 또는 같이 돌린다.
# 사용: bash deploy/aws/deploy-team-api.sh   (SSH 호스트 별칭: DEPLOY_HOST, 기본 daboyeong)
# 데이터(JSON 파일 1개)는 호스트 $REMOTE/team-data 볼륨 — 컨테이너를 다시 만들어도 보존. 다른 서비스는 건드리지 않는다.
set -euo pipefail
cd "$(dirname "$0")/../.."
# AI 초안 입력(SPEC-AI초안맛보기) — 열린 공고 → deploy/api/data/draft-input.json (빌드 때 만든 파일만, 런타임 스크래핑 없음)
node scripts/export-draft-input.ts || { echo "초안 입력 생성 실패 — 배포 중단"; exit 1; }
( cd deploy/api && node --test test/*.test.mjs ) || { echo "API 시험 실패 — 배포 중단"; exit 1; }
HOST="${DEPLOY_HOST:-daboyeong}"
REMOTE=/home/ubuntu/gonggo
ssh "$HOST" "mkdir -p $REMOTE/team-api $REMOTE/team-data && chmod 777 $REMOTE/team-data"
# Gemini 키 — 로컬 환경 파일에서 호스트 team-secrets.env(600)로만 복사. 저장소·이미지·rsync 대상에 두지 않는다(키 값은 출력하지 않음).
# 공고콕 전용 열쇠(구글 프로젝트 gonggokok, 무료 등급)가 먼저 — 같은 열쇠를 Crew 동료들도 써서 저녁이면 하루 몫이 바닥나 초안이 안 만들어졌다(12/24 20시)
GK_ENV="$HOME/.config/jarvis/env/gemini-gonggokok.env"
[ -s "$GK_ENV" ] || GK_ENV="$HOME/.config/jarvis/env/gemini.env"
GEMINI_ENV="${GEMINI_ENV:-$GK_ENV}"
[ -s "$GEMINI_ENV" ] || { echo "Gemini 키 파일 없음($GEMINI_ENV) — 배포 중단"; exit 1; }
grep -E '^GEMINI_API_KEY=.+' "$GEMINI_ENV" | head -1 | ssh "$HOST" "umask 077 && cat > $REMOTE/team-secrets.env && chmod 600 $REMOTE/team-secrets.env"
rsync -az --delete --exclude test deploy/api/ "$HOST:$REMOTE/team-api/"
ssh "$HOST" bash -s <<'REMOTE_EOF'
set -euo pipefail
R=/home/ubuntu/gonggo
docker build -q -t gonggo-team "$R/team-api"
docker rm -f gonggo-team >/dev/null 2>&1 || true
docker run -d --name gonggo-team --network edge --restart unless-stopped \
  --memory 96m --cpus 0.25 \
  --env-file $R/team-secrets.env \
  -v $R/team-data:/data \
  -v $R/site:/site:ro -e LIVE_DATA=/site/app-data \
  gonggo-team >/dev/null
ok=0
for i in $(seq 1 10); do
  if docker exec gonggo-team wget -qO- http://127.0.0.1:8090/api/team/health 2>/dev/null; then ok=1; break; fi
  sleep 1
done
[ "$ok" = 1 ] || { echo "팀 API health 실패(10초)"; docker logs gonggo-team 2>&1 | tail -5; exit 1; }
echo
echo "팀 API 배포 완료"
REMOTE_EOF
