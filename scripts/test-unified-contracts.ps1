$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Unified Contracts Tests ==="

# Auth
docker-compose exec -T redis redis-cli FLUSHALL 2>&1 | Out-Null
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
$me = Req GET "/api/v1/auth/me" -token $T
$uid = $me.id
Write-Host "[OK] Auth: id=$uid"

# ─── SALE CONTRACT ────────────────────────────────────────────────────────────
$sale = Invoke-RestMethod -Uri "$BASE/api/v1/contracts/sale" -Method POST -Body "{`"buyer_id`":`"$uid`",`"total_price`":5000000000,`"deposit`":500000000,`"payment_method`":`"installment`",`"contract_date`":`"2026-05-01`"}" -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Sale Contract: $($sale.contract_number)"

# Set payment branch for sale
$sb = Req PATCH "/api/v1/contracts/unified/sale/$($sale.id)/payment-branch" @{branch_type="multi"; requires_check_image=$true; total_installments=5; installment_interval_days=30} -token $T
Write-Host "[OK] Sale Branch: $($sb.branch_type)"

# Bulk installments for sale
$si = Req POST "/api/v1/contracts/unified/sale/$($sale.id)/installments/bulk" @{total_amount=4500000000; count=5; first_due_date="2026-06-01"; interval_days=30} -token $T
Write-Host "[OK] Sale Installments: created=$($si.created)"

# Payment status for sale
$ss = Req GET "/api/v1/contracts/unified/sale/$($sale.id)/payment-status" -token $T
Write-Host "[OK] Sale Status: total=$($ss.total_amount) remaining=$($ss.remaining_amount) count=$($ss.installments.Count)"

# Pay first installment
$inst1 = $ss.installments[0].id
$sp = Req POST "/api/v1/contracts/unified/sale/$($sale.id)/installments/$inst1/pay" -token $T
Write-Host "[OK] Sale Pay: num=$($sp.installment_number)"

# ─── CONSTRUCTION CONTRACT ────────────────────────────────────────────────────
$con = Invoke-RestMethod -Uri "$BASE/api/v1/contracts/construction" -Method POST -Body "{`"contractor_id`":`"$uid`",`"building_area`":400,`"floors_count`":4,`"units_count`":8,`"owner_share_percent`":45.0,`"estimated_cost`":4000000000,`"start_date`":`"2026-06-01`",`"estimated_end_date`":`"2027-06-01`"}" -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Construction: $($con.contract_number)"

# Add phases
$ph1 = Req POST "/api/v1/contracts/construction/$($con.id)/phases" @{phase_name="Excavation"; phase_order=1; percentage=10; amount=400000000; requires_inspection=$true} -token $T
Write-Host "[OK] Phase1: $($ph1.phase_name)"
$ph2 = Req POST "/api/v1/contracts/construction/$($con.id)/phases" @{phase_name="Foundation"; phase_order=2; percentage=20; amount=800000000; requires_inspection=$true} -token $T
Write-Host "[OK] Phase2: $($ph2.phase_name)"

# List phases
$phases = Req GET "/api/v1/contracts/construction/$($con.id)/phases" -token $T
Write-Host "[OK] Phases: count=$($phases.phases.Count) total=$($phases.total_amount)"

# Inspect and pay phase 1
$insp = Req POST "/api/v1/contracts/construction/$($con.id)/phases/$($ph1.id)/inspect" -token $T
Write-Host "[OK] Inspect: $($insp.message)"
$payph = Req POST "/api/v1/contracts/construction/$($con.id)/phases/$($ph1.id)/pay" -token $T
Write-Host "[OK] Phase Pay: $($payph.message)"

# ─── PRESALE CONTRACT ─────────────────────────────────────────────────────────
$pre = Invoke-RestMethod -Uri "$BASE/api/v1/contracts/pre-sale" -Method POST -Body "{`"buyer_id`":`"$uid`",`"unit_number`":`"C-301`",`"total_price`":2000000000,`"pre_payment`":400000000,`"installment_count`":8,`"installment_amount`":200000000,`"delivery_date`":`"2027-06-01`"}" -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Pre-sale: $($pre.contract_number)"

# Bulk installments for presale
$pi = Req POST "/api/v1/contracts/unified/presale/$($pre.id)/installments/bulk" @{total_amount=1600000000; count=8; first_due_date="2026-07-01"; interval_days=30; requires_check_image=$true} -token $T
Write-Host "[OK] Presale Installments: created=$($pi.created)"

# Payment status for presale
$ps = Req GET "/api/v1/contracts/unified/presale/$($pre.id)/payment-status" -token $T
Write-Host "[OK] Presale Status: total=$($ps.total_amount) branch=$($ps.branch_type)"

# ─── HEALTH CHECK ─────────────────────────────────────────────────────────────
$h = Req GET "/health"
Write-Host "[OK] Health: $($h.status)"

Write-Host ""
Write-Host "=== ALL UNIFIED CONTRACT TESTS PASSED ==="
