#!/usr/bin/env bash
# 공고콕 → 기존 AWS EC2(다보영 서버) 배포: dist 동기화 → nginx 컨테이너(없으면 생성) → 엣지 스니펫 동기화·검증·리로드.
# 사용: DEPLOY_TARGET=aws npm run build && DEPLOY_TARGET=aws npm run test:dist && bash deploy/aws/deploy.sh   (SSH 호스트 별칭: DEPLOY_HOST, 기본 daboyeong)
# 로그(계측 비콘·결제 요청)는 호스트 $REMOTE/logs 에 남는다 — 컨테이너를 다시 만들어도 보존.
# 다른 서비스 보호: 엣지 Caddyfile·타 서비스 스니펫은 건드리지 않는다. validate 실패 시 스니펫 원복 후 중단.
set -euo pipefail
cd "$(dirname "$0")/../.."
# >>> UX 검수 관문 — 실행기(Claude·Codex·사람)와 무관하게 여기서 판정(Jarvis io-202611302136: 11/29 Codex가 이 스크립트를 직접 실행해 훅 관문을 비켜 감)
# 화면 변경 없는 데이터 재배포는 UX_GATE_EXEMPT="<사유>" (지금 UI 지문이 과거 검수 통과 지문일 때만 통과). 볼트가 없는 곳(다른 맥·CI)은 건너뛴다.
UXG="${JARVIS_HOME:-$HOME/jarvis}/_system/production/infrastructure/ux_review.py"
if [ -f "$UXG" ]; then
  python3 "$UXG" gate "$(pwd)" ${UX_GATE_EXEMPT:+--exempt "$UX_GATE_EXEMPT"} || exit 1
fi
# <<< UX 검수 관문
HOST="${DEPLOY_HOST:-daboyeong}"
REMOTE=/home/ubuntu/gonggo
test -f dist/index.html || { echo "dist 없음 — npm run build 먼저"; exit 1; }
# SPEC §12 AC-25: AWS는 Pro 4장이 든 빌드만 받는다(기본 빌드를 올리면 /pro 가 404가 된다)
test -f dist/pro/index.html || { echo "AWS 빌드 아님 — DEPLOY_TARGET=aws npm run build 먼저"; exit 1; }

ssh "$HOST" "mkdir -p $REMOTE/site $REMOTE/conf/nginx $REMOTE/logs"
ssh "$HOST" bash -s -- backup "$REMOTE" "$(TZ=Asia/Seoul date +%Y%m%d-%H%M%S)" < deploy/aws/site-backup.sh   # 되돌릴 사본, 최근 3개만(SPEC §74) — 손으로 따로 뜨지 않는다
rsync -az --delete dist/ "$HOST:$REMOTE/site/"
MOVED="$(mktemp -d)" && node scripts/moved-maps.ts "$MOVED" && ssh "$HOST" "mkdir -p $REMOTE/conf/nginx/moved" && chmod 755 "$MOVED" && chmod 644 "$MOVED"/* && rsync -az "$MOVED/" "$HOST:$REMOTE/conf/nginx/moved/"   # 옛 주소 표(SPEC §69)
rsync -az deploy/aws/nginx.conf "$HOST:$REMOTE/conf/nginx/default.conf"
scp -q deploy/aws/gonggo.caddy "$HOST:$REMOTE/conf/gonggo.caddy"
scp -q deploy/aws/logguard.sh "$HOST:$REMOTE/conf/logguard.sh"

ssh "$HOST" bash -s <<'REMOTE_EOF'
set -euo pipefail
R=/home/ubuntu/gonggo
# 설정은 디렉터리로 마운트(단일 파일 바인드는 rsync 교체 뒤 옛 inode를 계속 본다). 매 배포 재생성 — 순간 끊김은 엣지 lb_try_duration이 흡수.
mkdir -p $R/logs
# 새 설정을 먼저 일회용 컨테이너로 검사 — 실패하면 운영 중 컨테이너는 그대로 두고 중단
if ! docker run --rm -v $R/conf/nginx:/etc/nginx/conf.d:ro -v $R/logs:/var/log/gonggo nginx:1.27-alpine nginx -t -q; then
  echo "nginx 설정 검사 실패 — 기존 컨테이너 유지"; exit 1
fi
# 계측·결제 요청 로그 줄 수·사본을 먼저 기록(10/14 감사 #3) — 교체 뒤 줄면 배포 실패로 끝낸다
bash $R/conf/logguard.sh snapshot $R/logs $R/logs.snapshot
# 옛 구성(컨테이너 안 /var/log/nginx/intent.log)의 계측 로그를 지우기 전에 호스트로 옮긴다(1회성, 없으면 건너뜀)
if docker exec gonggo-web test -s /var/log/nginx/intent.log 2>/dev/null; then
  docker exec gonggo-web cat /var/log/nginx/intent.log >> $R/logs/intent.log
fi
docker rm -f gonggo-web >/dev/null 2>&1 || true
docker run -d --name gonggo-web --network edge --restart unless-stopped \
  --memory 48m --cpus 0.25 \
  -v $R/site:/usr/share/nginx/html:ro \
  -v $R/conf/nginx:/etc/nginx/conf.d:ro \
  -v $R/logs:/var/log/gonggo \
  nginx:1.27-alpine >/dev/null
docker exec gonggo-web nginx -t -q
bash $R/conf/logguard.sh verify $R/logs $R/logs.snapshot || { echo "로그 감소 — 배포 중단(사본 $R/logs.bak)"; exit 1; }
S=/home/ubuntu/edge/sites/gonggo.caddy
[ -f $S ] && cp $S $R/conf/gonggo.caddy.prev || true
cp $R/conf/gonggo.caddy $S
if ! docker exec edge-caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1; then
  if [ -f $R/conf/gonggo.caddy.prev ]; then cp $R/conf/gonggo.caddy.prev $S; else rm -f $S; fi
  echo "caddy validate 실패 — 스니펫 원복"; exit 1
fi
docker exec edge-caddy caddy reload --config /etc/caddy/Caddyfile --adapter caddyfile
echo "배포 완료"
REMOTE_EOF

# 화면 통과 표시 — 매일 공급(daily.yml)은 이 표시 뒤 화면이 안 바뀌었을 때만 배포한다. 손으로 옮기다 빠뜨려 12/15에 멈춰 있었다(12/22).
if [ -n "$(git status --porcelain -- src public astro.config.mjs)" ]; then
  echo "⚠ 저장 안 된 화면 변경으로 배포했어요 — 커밋·푸시하기 전까지 아침 공급은 배포를 건너뜁니다"
else
  PASSED="ux-passed-$(TZ=Asia/Seoul date +%Y%m%d-%H%M)"
  git tag "$PASSED" && git push -q origin "refs/tags/$PASSED" && echo "화면 통과 표시 $PASSED"
fi

# 새로 생기거나 바뀐 주소만 검색엔진에 알린다(SPEC §76). 알림이 안 돼도 배포는 끝난 것이다
node scripts/indexnow.ts || echo "⚠ 색인 알림 실패 — npm run indexnow 로 다시"
