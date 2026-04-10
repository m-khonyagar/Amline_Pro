$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Final Verification Tests ==="

# Auth + promote to admin
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
docker-compose exec -T postgres psql -U amline amline_db -c "UPDATE users SET role='admin' WHERE mobile='09100000000';" 2>&1 | Out-Null
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth2 = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth2.access_token
$me = Req GET "/api/v1/auth/me" -token $T
Write-Host "[OK] Auth: role=$($me.role)"

# 1. Admin Users
$adminUsers = Req GET "/api/v1/admin/users?page=1&limit=20" -token $T
Write-Host "[OK] Admin Users: total=$($adminUsers.total)"

# 2. Admin Contracts
$adminContracts = Req GET "/api/v1/admin/contracts" -token $T
Write-Host "[OK] Admin Contracts: total=$($adminContracts.total)"

# 3. Admin Stats
$stats = Req GET "/api/v1/admin/stats" -token $T
Write-Host "[OK] Admin Stats: users=$($stats.users.total) contracts=$($stats.contracts.total)"

# 4. Review Queue
$queue = Req GET "/api/v1/admin/review/queue" -token $T
Write-Host "[OK] Review Queue: total=$($queue.total)"

# 5. Specialized contracts - بدون prefix (سازگاری Frontend)
$uid = $me.id
$sale = Invoke-RestMethod -Uri "$BASE/api/v1/contracts/sale" -Method POST -Body "{`"buyer_id`":`"$uid`",`"total_price`":3000000000,`"deposit`":300000000,`"payment_method`":`"cash`",`"contract_date`":`"2026-05-01`"}" -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Sale Contract (no prefix): num=$($sale.contract_number)"

$exc = Invoke-RestMethod -Uri "$BASE/api/v1/contracts/exchange" -Method POST -Body "{`"second_party_id`":`"$uid`",`"first_property_value`":2000000000,`"second_property_value`":2500000000,`"contract_date`":`"2026-05-01`"}" -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Exchange Contract (no prefix): diff=$($exc.price_difference)"

$con = Invoke-RestMethod -Uri "$BASE/api/v1/contracts/construction" -Method POST -Body "{`"contractor_id`":`"$uid`",`"building_area`":300,`"floors_count`":4,`"units_count`":8,`"owner_share_percent`":45.0,`"estimated_cost`":3000000000,`"start_date`":`"2026-06-01`",`"estimated_end_date`":`"2027-06-01`"}" -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Construction Contract (no prefix): owner=$($con.owner_share)%"

$pre = Invoke-RestMethod -Uri "$BASE/api/v1/contracts/pre-sale" -Method POST -Body "{`"buyer_id`":`"$uid`",`"unit_number`":`"B-202`",`"total_price`":1500000000,`"pre_payment`":300000000,`"installment_count`":6,`"installment_amount`":200000000,`"delivery_date`":`"2027-03-01`"}" -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Pre-sale Contract (no prefix): unit=$($pre.unit_number)"

# 6. Summary
$summary = Req GET "/api/v1/contracts/specialized/summary" -token $T
Write-Host "[OK] Specialized Summary: total=$($summary.total)"

# 7. Health
$health = Req GET "/health/detailed"
Write-Host "[OK] Health: $($health.status) postgres=$($health.dependencies.postgres.status) redis=$($health.dependencies.redis.status)"

# 8. Swagger
$sw = Invoke-WebRequest -Uri "$BASE/docs" -UseBasicParsing
Write-Host "[OK] Swagger: $($sw.StatusCode)"

Write-Host ""
Write-Host "=== ALL FINAL TESTS PASSED ==="
