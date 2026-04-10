$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Specialized Contracts Tests ==="

# Auth
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
$me = Req GET "/api/v1/auth/me" -token $T
$uid = $me.id
Write-Host "[OK] Auth: id=$uid"

# TEST 1: Create Sale Contract
$sale = Req POST "/api/v1/specialized/contracts/sale" @{
    buyer_id=$uid; total_price=5000000000; deposit=500000000
    payment_method="cash"; contract_date="2026-05-01"
    possession_date="2026-06-01"; has_mortgage=$false; has_tenant=$false
} -token $T
Write-Host "[OK] Sale Contract: id=$($sale.id) num=$($sale.contract_number)"

# TEST 2: Sign Sale Contract (seller)
$sign1 = Req POST "/api/v1/specialized/contracts/sale/$($sale.id)/sign" -token $T
Write-Host "[OK] Sale Sign (seller): fully_signed=$($sign1.is_fully_signed)"

# TEST 3: List Sale Contracts
$sales = Req GET "/api/v1/specialized/contracts/sale" -token $T
Write-Host "[OK] Sale List: total=$($sales.total)"

# TEST 4: Get Sale Contract Detail
$saleDetail = Req GET "/api/v1/specialized/contracts/sale/$($sale.id)" -token $T
Write-Host "[OK] Sale Detail: remaining=$($saleDetail.remaining_amount)"

# TEST 5: Create Exchange Contract
$exc = Req POST "/api/v1/specialized/contracts/exchange" @{
    second_party_id=$uid; first_property_value=3000000000
    second_property_value=3500000000; contract_date="2026-05-01"
} -token $T
Write-Host "[OK] Exchange Contract: id=$($exc.id) diff=$($exc.price_difference)"

# TEST 6: List Exchange Contracts
$excs = Req GET "/api/v1/specialized/contracts/exchange" -token $T
Write-Host "[OK] Exchange List: total=$($excs.total)"

# TEST 7: Create Construction Contract
$con = Req POST "/api/v1/specialized/contracts/construction" @{
    contractor_id=$uid; building_area=500; floors_count=5; units_count=10
    owner_share_percent=40.0; estimated_cost=5000000000
    start_date="2026-05-01"; estimated_end_date="2027-05-01"
} -token $T
Write-Host "[OK] Construction Contract: id=$($con.id) owner=$($con.owner_share)% contractor=$($con.contractor_share)%"

# TEST 8: Update Construction Progress
$prog = Req PATCH "/api/v1/specialized/contracts/construction/$($con.id)/progress" @{
    completion_percent=25; construction_status="foundation"
} -token $T
Write-Host "[OK] Construction Progress: $($prog.completion_percent)%"

# TEST 9: List Construction Contracts
$cons = Req GET "/api/v1/specialized/contracts/construction" -token $T
Write-Host "[OK] Construction List: total=$($cons.total)"

# TEST 10: Create Pre-sale Contract
$pre = Req POST "/api/v1/specialized/contracts/pre-sale" @{
    buyer_id=$uid; unit_number="A-101"; floor_number=1; unit_area=85.5
    total_price=2000000000; pre_payment=400000000
    installment_count=8; installment_amount=200000000
    delivery_date="2027-01-01"; penalty_for_delay=1000000
} -token $T
Write-Host "[OK] Pre-sale Contract: id=$($pre.id) unit=$($pre.unit_number)"

# TEST 11: Sign Pre-sale (seller)
$preSign = Req POST "/api/v1/specialized/contracts/pre-sale/$($pre.id)/sign" -token $T
Write-Host "[OK] Pre-sale Sign: fully_signed=$($preSign.is_fully_signed)"

# TEST 12: Pay Installment
$inst = Req POST "/api/v1/specialized/contracts/pre-sale/$($pre.id)/pay-installment" -token $T
Write-Host "[OK] Installment Paid: paid=$($inst.paid_installments) remaining=$($inst.remaining_installments)"

# TEST 13: List Pre-sale Contracts
$pres = Req GET "/api/v1/specialized/contracts/pre-sale" -token $T
Write-Host "[OK] Pre-sale List: total=$($pres.total)"

# TEST 14: Summary
$summary = Req GET "/api/v1/specialized/contracts/specialized/summary" -token $T
Write-Host "[OK] Summary: sale=$($summary.sale) exchange=$($summary.exchange) construction=$($summary.construction) presale=$($summary.pre_sale) total=$($summary.total)"

Write-Host "=== ALL SPECIALIZED CONTRACT TESTS PASSED ==="
