$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Consultant Panel Tests ==="

# Auth
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
Write-Host "[OK] Auth"

# TEST 1: Create Visit
$visitBody = "{`"client_name`":`"Ali Mohammadi`",`"client_mobile`":`"09123456789`",`"property_address`":`"Tehran Poonak`",`"scheduled_at`":`"2026-05-01T10:00:00+03:30`",`"duration_minutes`":45,`"notes`":`"First visit`"}"
$visit = Invoke-RestMethod -Uri "$BASE/api/v1/consultant/visits" -Method POST -Body $visitBody -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Visit: id=$($visit.id) status=$($visit.status)"

# TEST 2: List Visits
$visits = Req GET "/api/v1/consultant/visits" -token $T
Write-Host "[OK] Visits: total=$($visits.total)"

# TEST 3: Update Visit Status
$upd = Req PATCH "/api/v1/consultant/visits/$($visit.id)/status" @{status="confirmed"; report="Client confirmed"} -token $T
Write-Host "[OK] Visit Updated: status=$($upd.status)"

# TEST 4: Visit Calendar
$cal = Req GET "/api/v1/consultant/visits/calendar?year=2026&month=5" -token $T
Write-Host "[OK] Calendar: days=$($cal.calendar.Count)"

# TEST 5: Create Academy Content (admin)
$content = Req POST "/api/v1/admin/academy/contents" @{
    title="Contract Law Basics"; description="Learn contract law"
    content_type="article"; difficulty="beginner"; category="legal"
    body="Full article content here..."; duration_minutes=15
    tags=@("law","contract")
} -token $T
Write-Host "[OK] Academy Content: id=$($content.id)"

# TEST 6: Publish Content
$pub = Req POST "/api/v1/admin/academy/contents/$($content.id)/publish" -token $T
Write-Host "[OK] Published: $($pub.message)"

# TEST 7: List Academy Contents
$contents = Req GET "/api/v1/consultant/academy/contents" -token $T
Write-Host "[OK] Academy Contents: total=$($contents.total)"

# TEST 8: Get Content Detail
$detail = Req GET "/api/v1/consultant/academy/contents/$($content.id)" -token $T
Write-Host "[OK] Content Detail: title=$($detail.title)"

# TEST 9: Update Progress
$prog = Req POST "/api/v1/consultant/academy/$($content.id)/progress?watch_seconds=300&completed=true" -token $T
Write-Host "[OK] Progress: completed=$($prog.completed)"

# TEST 10: My Progress
$myProg = Req GET "/api/v1/consultant/academy/my-progress" -token $T
Write-Host "[OK] My Progress: started=$($myProg.total_started) completed=$($myProg.total_completed)"

# TEST 11: Consultant Wallet
$walletInfo = Req GET "/api/v1/consultant/wallet" -token $T
Write-Host "[OK] Wallet: balance=$($walletInfo.balance)"

# TEST 12: Wallet Transactions
$txs = Req GET "/api/v1/consultant/wallet/transactions" -token $T
Write-Host "[OK] Transactions: total=$($txs.total)"

# TEST 13: Withdraw Request (need balance first - deposit)
$dep = Req POST "/api/v1/wallet/deposit?amount=10000000" -token $T
Write-Host "[OK] Deposited: new_balance=$($dep.new_balance)"

$wd = Req POST "/api/v1/consultant/wallet/withdraw" @{amount=5000000; sheba_number="IR012345678901234567890123"} -token $T
Write-Host "[OK] Withdraw Request: id=$($wd.id) status=$($wd.status)"

# TEST 14: Admin - List Withdraw Requests
$wdList = Req GET "/api/v1/admin/withdraw-requests" -token $T
Write-Host "[OK] Withdraw Requests: total=$($wdList.total)"

# TEST 15: Admin - Process Withdraw (approve)
$proc = Req POST "/api/v1/admin/withdraw-requests/$($wd.id)/process?action=approve&bank_ref_id=REF123" -token $T
Write-Host "[OK] Withdraw Processed: status=$($proc.status)"

# TEST 16: My Withdrawals
$myWd = Req GET "/api/v1/consultant/wallet/withdrawals" -token $T
Write-Host "[OK] My Withdrawals: count=$($myWd.withdrawals.Count)"

Write-Host "=== ALL CONSULTANT TESTS PASSED ==="
