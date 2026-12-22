#!/usr/bin/env bash
# 팀 매칭 API 실측 — 프로필 3개 → 모집 → 후보 → 요청 → 수락 → 링크 공개 → 차단·신고·삭제를 curl로 1회. 사용: bash smoke.sh http://127.0.0.1:<포트>
# 배포 뒤에는 같은 스크립트를 https://gonggo.oaksoo.com 에 돌린다(만든 프로필은 마지막에 스스로 삭제).
set -uo pipefail
B="${1:?base url}"; PASS=0; FAIL=0
tok() { python3 -c 'import secrets;print(secrets.token_hex(16))'; }
A=$(tok); C=$(tok); X=$(tok)
S=$(python3 -c 'import secrets;print(secrets.token_hex(3))')
OUT=$(mktemp)
req() { curl -s -o "$OUT" -w '%{http_code}' -X "$1" -H 'content-type: application/json' ${2:+-H "x-team-token: $2"} ${4:+-d "$4"} "$B/api/team$3"; }
field() { python3 -c "import json,sys;d=json.load(open('$OUT'));print(eval('d'+sys.argv[1]))" "$1" 2>/dev/null; }
chk() { if [ "$2" = "$3" ]; then PASS=$((PASS+1)); echo "ok   $1"; else FAIL=$((FAIL+1)); echo "FAIL $1 (기대 $3, 실제 $2)"; fi; }
chk "health" "$(req GET '' /health)" 200
chk "프로필 A 등록(기획)" "$(req POST $A /profile '{"nickname":"스모크A'$S'","fields":["기획"],"awards":[],"bio":"","chatUrl":"https://open.kakao.com/o/smokeA'$S'","consent":true}')" 200; IDA=$(field "['id']")
chk "프로필 C 등록(개발·자기기재 수상)" "$(req POST $C /profile '{"nickname":"스모크C'$S'","fields":["개발"],"awards":[{"title":"스모크상","field":"개발"}],"bio":"개발해요","chatUrl":"https://open.kakao.com/o/smokeC'$S'","consent":true}')" 200; IDC=$(field "['id']")
chk "프로필 X 등록(영상)" "$(req POST $X /profile '{"nickname":"스모크X'$S'","fields":["영상"],"awards":[],"bio":"","chatUrl":"https://open.kakao.com/o/smokeX'$S'","consent":true}')" 200; IDX=$(field "['id']")
chk "동의 없으면 400" "$(req POST $A /profile '{"nickname":"스모크A","fields":["기획"],"chatUrl":"https://open.kakao.com/o/smokeA1","consent":false}')" 400
chk "연락처 칸은 400" "$(req POST $A /profile '{"nickname":"스모크A","fields":["기획"],"chatUrl":"https://open.kakao.com/o/smokeA1","consent":true,"phone":"010"}')" 400
chk "모집(개발)" "$(req POST $A /recruit '{"needFields":["개발"]}')" 200
chk "후보 목록" "$(req GET $A /candidates)" 200
echo "     후보 닉네임: $(python3 -c "import json;print([c['nickname'] for c in json.load(open('$OUT'))['candidates']])")"
chk "후보 응답에 오픈채팅 링크 없음" "$(grep -c 'open.kakao.com' "$OUT")" 0
chk "요청 보내기 A→C" "$(req POST $A /requests '{"toId":"'$IDC'"}')" 200; RID=$(field "['id']")
chk "중복 요청 409" "$(req POST $A /requests '{"toId":"'$IDC'"}')" 409
req GET $C '/requests?box=in' >/dev/null; chk "수락 전 받은함에 링크 없음" "$(grep -c 'open.kakao.com' "$OUT")" 0
chk "제3자 수락 404" "$(req POST $X /requests/$RID/accept)" 404
chk "C가 수락" "$(req POST $C /requests/$RID/accept)" 200
chk "수락 응답에 A의 링크" "$(grep -c "open.kakao.com/o/smokeA$S" "$OUT")" 1
req GET $A '/requests?box=out' >/dev/null; chk "A 보낸함에 C의 링크" "$(grep -c "open.kakao.com/o/smokeC$S" "$OUT")" 1
chk "A가 X 차단" "$(req POST $A /blocks '{"targetId":"'$IDX'"}')" 200
chk "X의 모집 200 → X가 A에게 요청 404(서로 숨김)" "$(req POST $X /recruit '{"needFields":["기획"]}')$(req POST $X /requests '{"toId":"'$IDA'"}')" 200404
chk "C가 X 신고" "$(req POST $C /reports '{"targetId":"'$IDX'","reason":"스팸·광고","detail":"smoke"}')" 200
chk "같은 신고 중복 409" "$(req POST $C /reports '{"targetId":"'$IDX'","reason":"기타"}')" 409
chk "A 삭제" "$(req DELETE $A /profile)" 200
chk "삭제 뒤 조회 200·프로필 없음" "$(req GET $A /profile)$(field "['profile']")" 200None
req GET $C '/requests?box=in' >/dev/null; chk "삭제 뒤 C의 받은함 비어 있음" "$(field "['requests']")" "[]"
# 시험 사람이 실서비스 후보에 남지 않게 — 지운 뒤 실제로 없는지 보고, 남으면 3번까지 다시 지운다(12/21 1명 잔류)
wipe() { local i; for i in 1 2 3; do req DELETE "$1" /profile >/dev/null; [ "$(req GET "$1" /profile)" = 200 ] && [ "$(field "['profile']")" = None ] && { echo gone; return; }; sleep 1; done; echo "left:$1"; }
chk "시험 프로필 C 정리" "$(wipe $C)" gone
chk "시험 프로필 X 정리" "$(wipe $X)" gone
rm -f "$OUT"
echo "== 통과 $PASS · 실패 $FAIL"; [ "$FAIL" = 0 ]
