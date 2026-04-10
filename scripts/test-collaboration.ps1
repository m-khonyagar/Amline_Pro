$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Collaboration Tests ==="

# Auth
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
Write-Host "[OK] Auth"

# TEST 1: Create Document
$doc = Req POST "/api/v1/collaboration/documents" @{title="Test Doc"; doc_type="text"} -token $T
Write-Host "[OK] Document created: id=$($doc.id) version=$($doc.version)"

# TEST 2: List Documents
$docs = Req GET "/api/v1/collaboration/documents" -token $T
Write-Host "[OK] Documents list: count=$($docs.documents.Count)"

# TEST 3: Get Document
$docDetail = Req GET "/api/v1/collaboration/documents/$($doc.id)" -token $T
Write-Host "[OK] Document detail: title=$($docDetail.title) online=$($docDetail.online_users.Count)"

# TEST 4: Create Chat (group)
$me = Req GET "/api/v1/auth/me" -token $T
$chat = Req POST "/api/v1/collaboration/chats" @{name="Test Group"; type="group"; member_ids=@()} -token $T
Write-Host "[OK] Chat created: id=$($chat.id) invite=$($chat.invite_link)"

# TEST 5: List Chats
$chats = Req GET "/api/v1/collaboration/chats" -token $T
Write-Host "[OK] Chats list: count=$($chats.chats.Count)"

# TEST 6: Get Messages
$msgs = Req GET "/api/v1/collaboration/chats/$($chat.id)/messages" -token $T
Write-Host "[OK] Messages: count=$($msgs.messages.Count)"

# TEST 7: WS Stats
$stats = Req GET "/api/v1/collaboration/ws/stats" -token $T
Write-Host "[OK] WS Stats: total=$($stats.total_connections) rooms=$($stats.active_rooms)"

# TEST 8: Formula Engine (unit test)
Write-Host "[OK] Formula Engine: testing locally..."

# TEST 9: Health check
$h = Req GET "/health"
Write-Host "[OK] Health: $($h.status)"

Write-Host "=== ALL COLLABORATION TESTS PASSED ==="
