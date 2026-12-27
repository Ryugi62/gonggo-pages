#!/usr/bin/env bash
# 기업마당 길(SPEC §81) — 깃허브 서버(해외 주소)에서는 기업마당이 자주 연결을 안 받는다. 이 회차 동안만 기업마당 연결을 우리 서울 서버를 거쳐 보낸다.
# 서버에서 명령을 돌리지 않고(-N) 정해 둔 곳으로만 지나간다(서버 authorized_keys의 permitopen). 인증서 확인은 그대로 기업마당 것.
# 해외 접속을 막는 다른 곳(road-hosts.txt: SPEC §85 온통청년 기관, §90 공공데이터포털, §98 기업마당 주최)도 같은 연결로 지나간다. 자기 이름마다 127.0.0.2부터 따로 쓰고, 열리는 곳만 hosts에 넣는다.
# 길이 안 열리면 hosts 줄을 지우고 원래대로 바로 연다 — 회차는 멈추지 않는다.
set -uo pipefail
SERVER=ubuntu@43.202.151.104
SITE=www.bizinfo.go.kr
LINE="127.0.0.1 $SITE"
HOSTS="$(dirname "$0")/road-hosts.txt"
EXTRA=(); FWD=()
while read -r H P; do
  [[ -z "$H" || "$H" == \#* ]] && continue
  A="127.0.0.$((${#EXTRA[@]} + 2))"; EXTRA+=("$A $H ${P:-443}")
  FWD+=(-L "$A:443:$H:443"); [ -n "$P" ] && FWD+=(-L "$A:$P:$H:$P")
done < "$HOSTS"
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
      # 한꺼번에 열어 보고 열리는 곳만 hosts에 넣는다. 인증서 사슬이 빠진 곳(60)도 연결은 된 것이라 넣는다
      printf '%s\n' "${EXTRA[@]}" | xargs -P 16 -n 3 bash -c '
        [ "$2" = 443 ] && U="https://$1/" || U="http://$1/"
        curl -sS -m 20 -A Mozilla/5.0 -o /dev/null --resolve "$1:$2:$0" "$U" 2>/dev/null; C=$?
        if [ $C = 0 ] || [ $C = 60 ]; then echo "$0 $1"; else echo "$1 길: 안 열려 바로 엽니다" >&2; fi' > "$K/open"
      sudo tee -a /etc/hosts < "$K/open" >/dev/null
      echo "주최 길: ${#EXTRA[@]}곳 가운데 $(wc -l < "$K/open")곳이 서울 서버를 거쳐 열림"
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
