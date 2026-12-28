#!/usr/bin/env bash
# 12/28 새 틀(SPEC §110) 앞 화면으로 되돌리기. 이름표: look-old-20261228 (서버 사본과 git 이름표가 같다)
#   bash deploy/aws/look-back.sh now     # 1분 안: 서버에 둔 12/28 저녁 옛 판을 그대로 보인다. 공고 자료도 그때 것
#   bash deploy/aws/look-back.sh undo    # now를 취소하고 새 틀로
#   오래 되돌리기(공고는 최신, 화면만 옛것): 이름표 look-old-20261228의 src와 public을 꺼내 시험·짓기·deploy.sh.
#   공용 gonggokok/packages/core와 독립 앱 gonggo-app에도 같은 이름표가 있다
#   SITE=<다른 폴더>를 주면 진짜 자리 대신 거기에 연습한다
set -euo pipefail
HOST="${DEPLOY_HOST:-daboyeong}"; R=/home/ubuntu/gonggo; SITE="${SITE:-$R/site}"; OLD=$R/look-old-20261228; NEW="$SITE.look-new"
case "${1:-}" in
  now)  ssh "$HOST" "set -e; test -f $OLD/index.html; test -d $NEW || cp -a $SITE $NEW; rsync -a --delete $OLD/ $SITE/; echo 옛 판과 다른 파일 \$(diff -rq $OLD $SITE | wc -l)" ;;
  undo) ssh "$HOST" "set -e; test -f $NEW/index.html; rsync -a --delete $NEW/ $SITE/; echo 새 판과 다른 파일 \$(diff -rq $NEW $SITE | wc -l); rm -rf $NEW" ;;
  *) echo "now 또는 undo"; exit 2 ;;
esac
