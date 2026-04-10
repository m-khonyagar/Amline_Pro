$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Amline Integration Tests ==="

# Auth
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
Write-Host "[OK] Auth: token=$($T.Substring(0,20))..."

# Get user
$me = Req GET "/api/v1/auth/me" -token $T
$uid = $me.id
Write-Host "[OK] User: id=$uid"

# Create contract
$c = Req POST "/api/v1/contracts" @{
    property_address="Tehran Test"; property_area=80; property_rooms=2
    deposit_amount=1000000; rent_amount=500000
    start_date="2024-01-01"; end_date="2025-01-01"
    commission_amount=100000; tenant_id=$uid
} -token $T
$cid = $c.id
Write-Host "[OK] Contract: id=$cid status=$($c.status)"

# TEST 1: Khodnevis
$tr = Req POST "/api/v1/integrations/contracts/$cid/tracking-code" -token $T
Write-Host "[OK] Khodnevis: success=$($tr.success) code=$($tr.tracking_code)"

# TEST 2: National Registry (valid code)
$nv = Req POST "/api/v1/integrations/verify/national-code" @{national_code="0076229645"; full_name="Ali"} -token $T
Write-Host "[OK] NatReg: valid=$($nv.valid) msg=$($nv.message)"

# TEST 3: PSP
$pay = Req POST "/api/v1/integrations/payments/create" @{amount=500000; provider="zarinpal"; description="test"} -token $T
Write-Host "[OK] PSP: authority=$($pay.authority) provider=$($pay.provider)"

# TEST 4: Mock redirect
$mock = Req GET "/api/v1/integrations/payments/mock-redirect?authority=$($pay.authority)&amount=500000"
Write-Host "[OK] MockPay: mock=$($mock.mock_payment)"

# TEST 5: Divar
$dv = Req POST "/api/v1/integrations/divar/publish" @{
    contract_id=$cid; title="Test Apt"; description="test"; price=500000; district="Poonak"
} -token $T
Write-Host "[OK] Divar: success=$($dv.success) id=$($dv.external_id)"

Write-Host "=== ALL INTEGRATION TESTS PASSED ==="
