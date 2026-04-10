$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== User Panel Tests ==="

# Auth
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
Write-Host "[OK] Auth"

# TEST 1: Create Support Ticket
$ticket = Req POST "/api/v1/support/tickets" @{
    title="Problem with contract signing"; description="Cannot sign the contract"
    category="contract"; priority="high"
} -token $T
Write-Host "[OK] Ticket: id=$($ticket.id) status=$($ticket.status)"

# TEST 2: List My Tickets
$tickets = Req GET "/api/v1/support/tickets" -token $T
Write-Host "[OK] My Tickets: total=$($tickets.total)"

# TEST 3: Get Ticket Detail
$detail = Req GET "/api/v1/support/tickets/$($ticket.id)" -token $T
Write-Host "[OK] Ticket Detail: messages=$($detail.messages.Count)"

# TEST 4: Add Message to Ticket
$msg = Req POST "/api/v1/support/tickets/$($ticket.id)/messages" @{message="Still having the issue"} -token $T
Write-Host "[OK] Ticket Message: id=$($msg.id)"

# TEST 5: Create Property
$prop = Req POST "/api/v1/properties" @{
    address="Tehran, Poonak St"; property_type="apartment"
    city="Tehran"; district="Poonak"; area=85.5; rooms=2
    floor=3; total_floors=5; parking=$true; elevator=$true
    rent_price=25000000; deposit_price=500000000
    description="Nice apartment"
} -token $T
Write-Host "[OK] Property: id=$($prop.id) type=$($prop.property_type)"

# TEST 6: List My Properties
$props = Req GET "/api/v1/properties/my" -token $T
Write-Host "[OK] My Properties: total=$($props.total)"

# TEST 7: Update Property
$upd = Req PUT "/api/v1/properties/$($prop.id)" @{rent_price=27000000; description="Updated"} -token $T
Write-Host "[OK] Property Updated: rent=$($upd.rent_price)"

# TEST 8: Add Images
$imgs = Invoke-RestMethod -Uri "$BASE/api/v1/properties/$($prop.id)/images" -Method POST -Body '["https://example.com/img1.jpg","https://example.com/img2.jpg"]' -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Images Added: count=$($imgs.images.Count)"

# TEST 9: Search Properties
$search = Req GET "/api/v1/properties/search?city=Tehran&min_area=80"
Write-Host "[OK] Property Search: total=$($search.total)"

# TEST 10: Get Notifications
$notifs = Req GET "/api/v1/notifications" -token $T
Write-Host "[OK] Notifications: total=$($notifs.total) unread=$($notifs.unread_count)"

# TEST 11: Mark All Read
$readAll = Req POST "/api/v1/notifications/read-all" -token $T
Write-Host "[OK] Notifications Read: $($readAll.message)"

# TEST 12: Close Ticket
$closed = Req POST "/api/v1/support/tickets/$($ticket.id)/close" -token $T
Write-Host "[OK] Ticket Closed: $($closed.message)"

# TEST 13: Admin - List Tickets
$adminTickets = Req GET "/api/v1/support/admin/tickets" -token $T
Write-Host "[OK] Admin Tickets: total=$($adminTickets.total)"

# TEST 14: Rating - Get Agent Reviews (self)
$me = Req GET "/api/v1/auth/me" -token $T
$reviews = Req GET "/api/v1/ratings/agent/$($me.id)"
Write-Host "[OK] Agent Reviews: avg=$($reviews.average_score) total=$($reviews.total_reviews)"

Write-Host "=== ALL USER PANEL TESTS PASSED ==="
