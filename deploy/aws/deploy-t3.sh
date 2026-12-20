#!/usr/bin/env bash
# 공고콕 T3 연동(deploy/t3) → AWS EC2: 동기화 → 이미지 빌드 → gonggo-t3 컨테이너 교체. 팀 API·웹은 건드리지 않는다(draft-cache를 읽기 전용으로만 본다).
# 키(T3N_DEMO_KEY)는 로컬 ~/.jarvis-secrets/t3n.env에서 호스트 t3-secrets.env(600)로만 복사 — 저장소·이미지에 두지 않고 값은 출력하지 않는다.
set -euo pipefail
cd "$(dirname "$0")/../.."
( cd deploy/t3 && node --test test/*.test.mjs ) || { echo "T3 시험 실패 — 배포 중단"; exit 1; }
HOST="${DEPLOY_HOST:-daboyeong}"; R=/home/ubuntu/gonggo
SRC="${T3_ENV_FILE:-$HOME/.jarvis-secrets/t3n.env}"
[ -s "$SRC" ] || { echo "키 파일 없음($SRC)"; exit 1; }
ssh "$HOST" "mkdir -p $R/t3 $R/t3-state && chmod 777 $R/t3-state"
grep -E '^T3N_DEMO_KEY=.+' "$SRC" | head -1 | ssh "$HOST" "umask 077 && cat > $R/t3-secrets.env && chmod 600 $R/t3-secrets.env"
rsync -az --delete --exclude test --exclude node_modules deploy/t3/ "$HOST:$R/t3/"
ssh "$HOST" bash -s <<'REMOTE_EOF'
set -euo pipefail
R=/home/ubuntu/gonggo
docker build -q -t gonggo-t3 "$R/t3"
docker rm -f gonggo-t3 >/dev/null 2>&1 || true
docker run -d --name gonggo-t3 --network edge --restart unless-stopped \
  --memory 300m --memory-swap 800m --cpus 0.25 \
  --env-file $R/t3-secrets.env -e START_BALANCE=19369309600 \
  -v $R/team-data/draft-cache:/data/draft-cache:ro \
  -v $R/t3-state:/state \
  gonggo-t3 >/dev/null
ok=0
for i in $(seq 1 20); do
  if docker exec gonggo-t3 wget -qO- http://127.0.0.1:8091/health 2>/dev/null; then ok=1; break; fi
  sleep 2
done
[ "$ok" = 1 ] || { echo "T3 health 실패"; docker logs gonggo-t3 2>&1 | tail -8; exit 1; }
echo; echo "T3 연동 배포 완료"
REMOTE_EOF
