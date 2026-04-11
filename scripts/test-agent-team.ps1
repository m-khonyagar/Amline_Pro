$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Agent Team & Collaboration Tests ==="

docker-compose exec -T redis redis-cli FLUSHALL 2>&1 | Out-Null
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
$me = Req GET "/api/v1/auth/me" -token $T
$uid = $me.id
Write-Host "[OK] Auth: id=$uid"

# Team CRUD
$team = Req POST "/api/v1/agent/teams" @{name="Team Alpha"; description="Best team"; listing_quota=80; requirement_quota=150} -token $T
Write-Host "[OK] Team: id=$($team.id) quota=$($team.listing_quota)"

$teams = Req GET "/api/v1/agent/teams/my" -token $T
Write-Host "[OK] My Teams: count=$($teams.teams.Count)"

$td = Req GET "/api/v1/agent/teams/$($team.id)" -token $T
Write-Host "[OK] Team Detail: name=$($td.name)"

$members = Req GET "/api/v1/agent/teams/$($team.id)/members" -token $T
Write-Host "[OK] Members: total=$($members.total) role=$($members.members[0].role)"

$quota = Req PATCH "/api/v1/agent/teams/$($team.id)/quota?listing_quota=100&requirement_quota=200" -token $T
Write-Host "[OK] Quota: listing=$($quota.listing_quota)"

$myQ = Req GET "/api/v1/agent/quota?year=2026&month=4" -token $T
Write-Host "[OK] My Quota: listing=$($myQ.listing_quota) source=$($myQ.source)"

# Collaboration - با همان user (در prod باید user متفاوت باشد)
$collab = Req POST "/api/v1/agent/collaborations" @{
    collaborator_id=$uid; collaboration_type="listing"
    item_id="LISTING-001"; owner_share=60; can_edit=$true; can_see_client=$false
} -token $T
Write-Host "[OK] Collaboration: owner=$($collab.owner_share)% collab=$($collab.collaborator_share)%"

$collabs = Req GET "/api/v1/agent/collaborations" -token $T
Write-Host "[OK] Collaborations: total=$($collabs.total)"

$shared = Req GET "/api/v1/agent/collaborations/shared-with-me" -token $T
Write-Host "[OK] Shared With Me: total=$($shared.total)"

Write-Host "=== ALL TESTS PASSED ==="
