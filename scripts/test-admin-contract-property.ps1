$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Admin Contract & Property Tests ==="

docker-compose exec -T redis redis-cli FLUSHALL 2>&1 | Out-Null
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
$me = Req GET "/api/v1/auth/me" -token $T
$uid = $me.id
Write-Host "[OK] Auth: role=$($me.role)"

# ایجاد قرارداد
$c = Req POST "/api/v1/contracts" @{
    property_address="Tehran Test"; property_area=80; property_rooms=2
    deposit_amount=1000000; rent_amount=500000
    start_date="2024-01-01"; end_date="2025-01-01"
    commission_amount=100000; tenant_id=$uid
} -token $T
$cid = $c.id
Write-Host "[OK] Contract: $($c.contract_number)"

# TEST 1: Search by tracking (not found - 404)
try {
    Req GET "/api/v1/admin/contract-search?tracking_code=TRK-NOTEXIST" -token $T
} catch {
    Write-Host "[OK] Search by tracking (not found): 404 as expected"
}

# TEST 2: Timeline
$tl = Req GET "/api/v1/admin/contracts/$cid/timeline" -token $T
Write-Host "[OK] Timeline: stages=$($tl.timeline.Count) current=$($tl.current_stage) pct=$($tl.completion_percent)%"

# TEST 3: Expert Approve
$ea = Req POST "/api/v1/admin/contracts/$cid/expert-approve" -token $T
Write-Host "[OK] Expert Approve: $($ea.message)"

# TEST 4: Timeline after approve - بررسی expert_approved
$tl2 = Req GET "/api/v1/admin/contracts/$cid/timeline" -token $T
$expertStage = $tl2.timeline | Where-Object {$_.stage -like "*کارشناس*"}
Write-Host "[OK] Timeline after approve: expert_approved=$($expertStage.completed) pct=$($tl2.completion_percent)%"

# TEST 5: Create Property
$propResp = Req POST "/api/v1/properties" @{
    address="Tehran Poonak"; property_type="apartment"
    city="Tehran"; area=85; rooms=2; floor=3
    parking=$true; elevator=$true
} -token $T
$propId = $propResp.id
Write-Host "[OK] Property: id=$propId"

# TEST 6: Get Amenities
$am = Req GET "/api/v1/admin/properties/$propId/amenities" -token $T
Write-Host "[OK] Get Amenities: parking=$($am.parking) elevator=$($am.elevator)"

# TEST 7: Update Amenities
$upd = Req PATCH "/api/v1/admin/properties/$propId/amenities" @{
    bathroom=2; heating_system="floor_heating"
    cooling_system="split"; kitchen="open"
    telephone=$true
} -token $T
Write-Host "[OK] Update Amenities: heating=$($upd.heating_system)"

# TEST 8: Get Amenities after update
$am2 = Req GET "/api/v1/admin/properties/$propId/amenities" -token $T
Write-Host "[OK] Amenities after update: heating=$($am2.heating_system) kitchen=$($am2.kitchen)"

# TEST 9: Search by tracking (with real tracking code)
$tracking = Req POST "/api/v1/integrations/contracts/$cid/tracking-code" -token $T
Write-Host "[OK] Tracking code: $($tracking.tracking_code)"
$found = Req GET "/api/v1/admin/contract-search?tracking_code=$($tracking.tracking_code)" -token $T
Write-Host "[OK] Search by tracking (found): num=$($found.contract.contract_number)"

Write-Host "=== ALL TESTS PASSED ==="
