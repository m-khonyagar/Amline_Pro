$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Admin API Tests ==="

docker-compose exec -T redis redis-cli FLUSHALL 2>&1 | Out-Null
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
docker-compose exec -T postgres psql -U amline amline_db -c "UPDATE users SET role='admin' WHERE mobile='09100000000';" 2>&1 | Out-Null
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth2 = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth2.access_token
$me = Req GET "/api/v1/auth/me" -token $T
Write-Host "[OK] Auth: role=$($me.role)"

# 1. GET /admin/users
$users = Req GET "/api/v1/admin/users?page=1&limit=10" -token $T
Write-Host "[OK] GET /admin/users: total=$($users.total) pages=$($users.pages)"

# 2. GET /admin/users?search=
$search = Req GET "/api/v1/admin/users?search=09100000000" -token $T
Write-Host "[OK] GET /admin/users?search: total=$($search.total)"

# 3. GET /admin/users/{id}
$uid = $me.id
$user = Req GET "/api/v1/admin/users/$uid" -token $T
Write-Host "[OK] GET /admin/users/{id}: mobile=$($user.mobile) contracts=$($user.contract_count)"

# 4. PATCH /admin/users/{id}/role
$roleUpd = Req PATCH "/api/v1/admin/users/$uid/role" @{role="admin"} -token $T
Write-Host "[OK] PATCH /admin/users/{id}/role: role=$($roleUpd.role)"

# 5. PATCH /admin/users/{id}/status
$statusUpd = Req PATCH "/api/v1/admin/users/$uid/status" @{is_active=$true} -token $T
Write-Host "[OK] PATCH /admin/users/{id}/status: is_active=$($statusUpd.is_active)"

# 6. GET /admin/contracts
$contracts = Req GET "/api/v1/admin/contracts?page=1&limit=10" -token $T
Write-Host "[OK] GET /admin/contracts: total=$($contracts.total)"

# 7. GET /admin/contracts/{id} (اگر قرارداد وجود داشت)
if ($contracts.total -gt 0) {
    $cid = $contracts.contracts[0].id
    $contract = Req GET "/api/v1/admin/contracts/$cid" -token $T
    Write-Host "[OK] GET /admin/contracts/{id}: num=$($contract.contract_number) status=$($contract.status)"

    # 8. PATCH /admin/contracts/{id}/status
    $cStatus = Req PATCH "/api/v1/admin/contracts/$cid/status?status=active" -token $T
    Write-Host "[OK] PATCH /admin/contracts/{id}/status: status=$($cStatus.status)"
} else {
    Write-Host "[SKIP] No contracts to test"
}

# 9. GET /admin/stats
$stats = Req GET "/api/v1/admin/stats" -token $T
Write-Host "[OK] GET /admin/stats: users=$($stats.users.total) contracts=$($stats.contracts.total)"

# 10. GET /admin/reports/summary
$summary = Req GET "/api/v1/admin/reports/summary" -token $T
Write-Host "[OK] GET /admin/reports/summary: users=$($summary.users.total) open_tickets=$($summary.support.open_tickets) pending_reviews=$($summary.review.pending)"

# 11. GET /admin/review/queue
$queue = Req GET "/api/v1/admin/review/queue" -token $T
Write-Host "[OK] GET /admin/review/queue: total=$($queue.total)"

# 12. GET /admin/audit-logs
$logs = Req GET "/api/v1/admin/audit-logs?page=1&limit=10" -token $T
Write-Host "[OK] GET /admin/audit-logs: total=$($logs.total)"

Write-Host "=== ALL ADMIN API TESTS PASSED ==="
