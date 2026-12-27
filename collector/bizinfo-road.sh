#!/usr/bin/env bash
# 기업마당 길(SPEC §81) — 깃허브 서버(해외 주소)에서는 기업마당이 자주 연결을 안 받는다. 이 회차 동안만 기업마당 연결을 우리 서울 서버를 거쳐 보낸다.
# 서버에서 명령을 돌리지 않고(-N) 정해 둔 곳의 443으로만 지나간다(서버 authorized_keys의 permitopen). 인증서 확인은 그대로 기업마당 것.
# 온통청년에 걸린 기관 가운데 해외 접속을 막는 곳(SPEC §85, EXTRA)과 공공데이터포털 조회 서비스(apis.data.go.kr, SPEC §90 K-Startup)도 같은 연결로 지나간다. 자기 이름마다 127.0.0.2부터 따로 쓰고, 안 열리는 곳만 hosts 줄을 지운다.
# 길이 안 열리면 hosts 줄을 지우고 원래대로 바로 연다 — 회차는 멈추지 않는다.
set -uo pipefail
SERVER=ubuntu@43.202.151.104
SITE=www.bizinfo.go.kr
LINE="127.0.0.1 $SITE"
EXTRA=(www.chungbuk.go.kr www.gov.kr youthforest.iksan.go.kr www.mohw.go.kr apis.data.go.kr
  www.jbtp.or.kr www.jinju.go.kr sido.daegu.go.kr www.sinbo.or.kr iact.or.kr www.suncheon.go.kr www.yeongdo.go.kr) # 둘째 줄은 기업마당 주최(SPEC §98)
FWD=(); for i in "${!EXTRA[@]}"; do FWD+=(-L "127.0.0.$((i + 2)):443:${EXTRA[$i]}:443"); done
LIST="https://$SITE/sii/siia/selectSIIA200View.do?rows=15&cpage=1&schEndAt=N"
K="$(mktemp -d)"
trap 'rm -rf "$K"' EXIT
(umask 077; printf '%s\n' "${DEPLOY_KEY:-}" > "$K/key"; printf '%s\n' "${KNOWN_HOSTS:-}" > "$K/known")
opens() { curl -fsS -m 25 -A 'Mozilla/5.0' -o "$K/list.html" "$LIST" && grep -q 'pblancId=PBLN_' "$K/list.html"; }

sudo sysctl -qw net.ipv4.ip_unprivileged_port_start=443
for try in 1 2 3; do
  if ssh -f -N -M -S "$K/ctl" -i "$K/key" -o IdentitiesOnly=yes -o StrictHostKeyChecking=yes -o UserKnownHostsFile="$K/known" -o BatchMode=yes \
      -o ConnectTimeout=20 -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -L "127.0.0.1:443:$SITE:443" "${FWD[@]}" "$SERVER" >/dev/null 2>"$K/err" </dev/null; then
    echo "$LINE" | sudo tee -a /etc/hosts >/dev/null
    if opens; then
      for i in "${!EXTRA[@]}"; do
        H="${EXTRA[$i]}"; L="127.0.0.$((i + 2)) $H"; echo "$L" | sudo tee -a /etc/hosts >/dev/null
        if curl -sS -m 20 -A 'Mozilla/5.0' -o /dev/null "https://$H/" 2>/dev/null; then echo "$H 길: 서울 서버를 거쳐 열림"; else sudo sed -i "/^$L\$/d" /etc/hosts; echo "$H 길: 안 열려 바로 엽니다"; fi
      done
      echo "기업마당 길: 서울 서버를 거쳐 열림($try번째)"; exit 0
    fi
    sudo sed -i "/^$LINE\$/d" /etc/hosts
    ssh -S "$K/ctl" -O exit "$SERVER" 2>/dev/null || true
  else
    cat "$K/err"
  fi
  sleep 10
done
echo "::warning::기업마당 길: 서울 서버로 안 열려 바로 엽니다"
exit 0
