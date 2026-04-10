$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Admin Panel Tests ==="

# Auth as admin
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
Write-Host "[OK] Auth"

# TEST 1: Initialize Settings
$init = Req POST "/api/v1/admin/settings/initialize" -token $T
Write-Host "[OK] Settings Init: $($init.message)"

# TEST 2: Get Settings
$settings = Req GET "/api/v1/admin/settings" -token $T
Write-Host "[OK] Settings: count=$($settings.settings.Count)"

# TEST 3: Update Setting
$upd = Req PUT "/api/v1/admin/settings/commission_rate" @{value=0.6; description="Updated"} -token $T
Write-Host "[OK] Setting Updated: key=commission_rate value=$($upd.value.value)"

# TEST 4: Submit Review Queue
$review = Req POST "/api/v1/admin/review/queue/submit?item_id=test-contract-001&item_type=contract" -token $T
Write-Host "[OK] Review Submitted: id=$($review.id) status=$($review.status)"

# TEST 5: Get Review Queue
$queue = Req GET "/api/v1/admin/review/queue" -token $T
Write-Host "[OK] Review Queue: total=$($queue.total)"

# TEST 6: Approve Item
$approved = Req POST "/api/v1/admin/review/queue/$($review.id)/approve" @{notes="Looks good"} -token $T
Write-Host "[OK] Approved: status=$($approved.status)"

# TEST 7: Review Statistics
$stats = Req GET "/api/v1/admin/review/statistics" -token $T
Write-Host "[OK] Review Stats: pending=$($stats.total_pending) approval_rate=$($stats.approval_rate)%"

# TEST 8: Create Campaign
$camp = Req POST "/api/v1/admin/campaigns" @{
    name="Spring Sale"; discount_type="percentage"; discount_value=20
    max_discount=500000; min_purchase_amount=100000; max_uses=1000
    start_date="2026-01-01T00:00:00"; end_date="2026-12-31T23:59:59"
    generate_code=$true
} -token $T
Write-Host "[OK] Campaign: id=$($camp.id) code=$($camp.discount_code)"

# TEST 9: List Campaigns
$camps = Req GET "/api/v1/admin/campaigns" -token $T
Write-Host "[OK] Campaigns: count=$($camps.campaigns.Count)"

# TEST 10: Activate Campaign
$actv = Req POST "/api/v1/admin/campaigns/$($camp.id)/activate" -token $T
Write-Host "[OK] Campaign Activated: status=$($actv.status)"

# TEST 11: Audit Logs
$logs = Req GET "/api/v1/admin/audit-logs?page=1&limit=10" -token $T
Write-Host "[OK] Audit Logs: total=$($logs.total)"

# TEST 12: Export CSV Report
$csvResp = Invoke-WebRequest -Uri "$BASE/api/v1/admin/reports/export?report_type=users&start_date=2026-01-01&end_date=2026-12-31&format=csv" -Headers @{Authorization="Bearer $T"} -UseBasicParsing
Write-Host "[OK] CSV Export: status=$($csvResp.StatusCode) size=$($csvResp.Content.Length)bytes"

# TEST 13: Export Contracts CSV
$csvC = Invoke-WebRequest -Uri "$BASE/api/v1/admin/reports/export?report_type=contracts&start_date=2026-01-01&end_date=2026-12-31&format=csv" -Headers @{Authorization="Bearer $T"} -UseBasicParsing
Write-Host "[OK] Contracts CSV: status=$($csvC.StatusCode)"

Write-Host "=== ALL ADMIN PANEL TESTS PASSED ==="
