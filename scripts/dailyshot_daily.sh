#!/bin/bash
# 데일리샷 일자별 시세 파이프라인: ① 데일리샷메타 오늘 시세 갱신 ② 대표가 변동분만 오늘자 append
# systemd my-bar-dailyshot.timer 가 매일 실행(deploy/vm04/). 개인용·저빈도.
# 환경변수(시트 ID·관문 비밀값 등)는 유닛의 EnvironmentFile=/etc/my-apps/my-bar.env 에서 받는다.
set -euo pipefail
cd "$(dirname "$0")/.."
: "${GATEWAY_SHARED_SECRET:?}" "${GATEWAY_ALLOWED_EMAILS:?}"

echo "[$(date '+%F %T')] 데일리샷메타 갱신(오늘 시세)…"
.venv/bin/python3 -u scripts/dailyshot_collect_whisky.py

echo "[$(date '+%F %T')] 변동분 append 동기화…"
# 앱은 관문 헤더가 있는 요청만 받는다(src/proxy.ts). 비밀값이 프로세스 목록에 보이지 않게 stdin 으로 넘긴다.
res=$(printf 'X-Gateway-Secret: %s\nX-Auth-Request-Email: %s\n' "$GATEWAY_SHARED_SECRET" "${GATEWAY_ALLOWED_EMAILS%%,*}" |
  curl -sS --fail-with-body -X POST -H @- --max-time 300 \
    "http://127.0.0.1:${PORT:-3003}/my-bar/api/prices/dailyshot-sync")
echo "$res"
# API 는 실패해도 200 을 주므로 본문으로 판정
[[ "$res" == *'"ok":true'* ]]
