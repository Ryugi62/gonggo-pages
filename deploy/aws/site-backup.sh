#!/usr/bin/env bash
# 되돌릴 웹 사본 — 서버에서 돈다(SPEC §74). 하나에 약 0.5GB라 최근 3개만 둔다(12/24 27개가 쌓여 디스크 94%).
# 사용: site-backup.sh backup <공고콕 폴더> <이름>   # 지금 웹을 site.prev-<이름>으로 뜨고 오래된 것을 지운다
#       site-backup.sh prune  <공고콕 폴더>          # 지우기만
# 되돌리기: rsync -a --delete site.prev-<이름>/ site/
set -euo pipefail
cmd="${1:?backup|prune}"; root="${2:?공고콕 폴더}"
KEEP=3
cd "$root"
root="$(pwd -P)"
log="$root/site-backup.log"
in_use() { # 컨테이너가 물고 있는 폴더. 못 알아내면 실패 → 아무것도 안 지운다
  if [ -n "${IN_USE_CMD:-}" ]; then eval "$IN_USE_CMD"; return; fi
  local ids; ids="$(docker ps -aq)" || return 1
  docker inspect $ids --format '{{range .Mounts}}{{println .Source}}{{end}}'
}
born() { stat -c %W "$1" 2>/dev/null || stat -f %B "$1"; } # 만든 때(고친 때는 cp -a가 옛것을 옮겨 와 순서가 틀린다)

prune() { # $1 = 방금 뜬 사본(늘 맨 앞에 둔다)
  local fresh="${1:-}" used list="" d t
  used="$(in_use)" || { echo "컨테이너가 쓰는 폴더를 못 읽음 — 사본을 안 지움" >&2; return 1; }
  for d in site.prev-*; do
    [ -d "$d" ] && [ ! -L "$d" ] || continue
    t="$(born "$d")"
    [ "$t" -gt 0 ] || { echo "만든 때를 모름: $d — 사본을 안 지움" >&2; return 1; }
    [ "$d" != "$fresh" ] || t=9999999999
    list+="$t $d"$'\n'
  done
  printf '%s' "$list" | sort -k1,1nr -k2,2r | tail -n +$((KEEP + 1)) | while read -r t d; do
    if grep -qE "^$root/$d(/|\$)" <<<"$used"; then echo "쓰는 중이라 남김: $d"; continue; fi
    echo "$(date -u +%Y-%m-%dT%H:%M:%SZ) 지움 $d $(du -sm "$d" | cut -f1)MB" >> "$log" || exit 1
    rm -rf -- "$root/$d"
  done
}

case "$cmd" in
  backup)
    name="${3:?사본 이름}"
    [[ "$name" =~ ^[A-Za-z0-9-]+$ ]] || { echo "사본 이름이 이상함: $name" >&2; exit 2; }
    fresh=""
    if [ -f site/index.html ]; then
      [ ! -e "site.prev-$name" ] || { echo "이미 있음: site.prev-$name" >&2; exit 1; }
      rm -rf -- "$root/.site.copying"                 # 지난번에 뜨다 만 것
      cp -a site .site.copying
      mv .site.copying "site.prev-$name"
      fresh="site.prev-$name"
      echo "되돌릴 사본 $fresh"
    fi
    prune "$fresh"
    ;;
  prune) prune ;;
  *) echo "usage" >&2; exit 2 ;;
esac
