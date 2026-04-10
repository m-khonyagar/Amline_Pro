#!/usr/bin/env bash
# health-check.sh - بررسی سلامت سرویس‌ها
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost}"
ALERT_EMAIL="${ALERT_EMAIL:-}"
FAILED=0

log()  { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }
ok()   { log "✅ $*"; }
fail() { log "❌ $*"; FAILED=$((FAILED + 1)); }

# ─── HTTP health endpoint ─────────────────────────────────────────────────────
check_api() {
    local resp
    resp=$(curl -sf --max-time 5 "$BASE_URL/health" 2>/dev/null) || { fail "API unreachable"; return; }
    echo "$resp" | grep -q '"status":"ok"' && ok "API healthy" || fail "API returned unexpected: $resp"

    local pg; pg=$(echo "$resp" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['services']['postgres'])" 2>/dev/null)
    local rd; rd=$(echo "$resp" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d['services']['redis'])" 2>/dev/null)
    [[ "$pg" == "ok" ]] && ok "Postgres healthy" || fail "Postgres: $pg"
    [[ "$rd" == "ok" ]] && ok "Redis healthy"    || fail "Redis: $rd"
}

# ─── Docker containers ────────────────────────────────────────────────────────
check_containers() {
    for svc in backend postgres redis nginx; do
        local state
        state=$(docker inspect --format='{{.State.Status}}' "amline_pro-${svc}-1" 2>/dev/null || echo "missing")
        [[ "$state" == "running" ]] && ok "Container $svc running" || fail "Container $svc: $state"
    done
}

# ─── Disk space ───────────────────────────────────────────────────────────────
check_disk() {
    local usage
    usage=$(df / | awk 'NR==2{print $5}' | tr -d '%')
    [[ "$usage" -lt 85 ]] && ok "Disk usage ${usage}%" || fail "Disk usage ${usage}% (>85%)"
}

# ─── Alert ────────────────────────────────────────────────────────────────────
send_alert() {
    [[ -z "$ALERT_EMAIL" ]] && return
    echo "Amline health check failed: $FAILED issue(s) at $(date)" \
        | mail -s "🚨 Amline Alert" "$ALERT_EMAIL" 2>/dev/null || true
}

log "=== Health Check ==="
check_api
check_containers
check_disk
log "=== Done: $FAILED issue(s) ==="

[[ "$FAILED" -gt 0 ]] && send_alert && exit 1
exit 0
