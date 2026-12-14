#!/usr/bin/env bash
# Thử nhanh bằng curl.  Dùng:
#   STUDENT_TOKEN=<token sv> LECTURER_TOKEN=<token gv> ./test-api.sh
# Lấy token: đăng nhập app → bấm "Xem token" → copy chuỗi dài ở khung trên cùng.
BASE="${BASE:-http://localhost:3000}"
t() { # mô tả | HTTP mong đợi | đường dẫn | [token]
  local args=(-s -o /dev/null -w "%{http_code}"); [ -n "$4" ] && args+=(-H "Authorization: Bearer $4")
  local got; got=$(curl "${args[@]}" "$BASE$3")
  [ "$got" = "$2" ] && echo "PASS  $1 ($got)" || { echo "FAIL  $1 (muốn $2, được $got)"; FAIL=1; }
}
t "công khai không token"            200 /api/public
t "thiếu token"                      401 /api/protected
t "token sai"                        401 /api/protected "abc.def.ghi"
[ -n "$STUDENT_TOKEN" ]  && { t "sinh viên → protected" 200 /api/protected "$STUDENT_TOKEN"
                              t "sinh viên → student-only" 200 /api/student-only "$STUDENT_TOKEN"
                              t "sinh viên → lecturer-only" 403 /api/lecturer-only "$STUDENT_TOKEN"; }
[ -n "$LECTURER_TOKEN" ] && { t "giảng viên → lecturer-only" 200 /api/lecturer-only "$LECTURER_TOKEN"
                              t "giảng viên → student-only" 403 /api/student-only "$LECTURER_TOKEN"; }
exit ${FAIL:-0}
