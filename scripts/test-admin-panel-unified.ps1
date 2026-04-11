$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Unified Admin Panel Tests ==="

docker-compose exec -T redis redis-cli FLUSHALL 2>&1 | Out-Null
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
$me = Req GET "/api/v1/auth/me" -token $T
$uid = $me.id
Write-Host "[OK] Auth: role=$($me.role)"

# 1. Finance - Wallet List
$wallets = Req GET "/api/v1/admin/finance/wallets" -token $T
Write-Host "[OK] Finance Wallets: total=$($wallets.total)"

# 2. Finance - Transactions
$txs = Req GET "/api/v1/admin/finance/transactions" -token $T
Write-Host "[OK] Finance Transactions: total=$($txs.total)"

# 3. Finance - Wallet Adjust (credit)
$adj = Req POST "/api/v1/admin/finance/wallet-adjust" @{user_id=$uid; amount=1000000; description="Test credit"; tx_type="credit"} -token $T
Write-Host "[OK] Wallet Adjust: new_balance=$($adj.new_balance)"

# 4. Finance - Summary
$fin = Req GET "/api/v1/admin/finance/summary" -token $T
Write-Host "[OK] Finance Summary: total_balance=$($fin.total_balance) wallets=$($fin.total_wallets)"

# 5. Agency List
$agencies = Req GET "/api/v1/admin/agencies" -token $T
Write-Host "[OK] Agencies: total=$($agencies.total)"

# 6. Notification Broadcast
$notif = Req POST "/api/v1/admin/notifications/broadcast" @{title="Test"; body="Hello all"; target="all"} -token $T
Write-Host "[OK] Broadcast: sent=$($notif.sent)"

# 7. Notifications List
$notifs = Req GET "/api/v1/admin/notifications" -token $T
Write-Host "[OK] Notifications: total=$($notifs.total)"

# 8. Ratings List
$ratings = Req GET "/api/v1/admin/ratings" -token $T
Write-Host "[OK] Ratings: total=$($ratings.total)"

# 9. Properties List
$props = Req GET "/api/v1/admin/properties" -token $T
Write-Host "[OK] Properties: total=$($props.total)"

# 10. Feature Flags
$flags = Req GET "/api/v1/admin/system/feature-flags" -token $T
Write-Host "[OK] Feature Flags: count=$($flags.flags.Count)"

# 11. Set Feature Flag
$flag = Req PUT "/api/v1/admin/system/feature-flags/blog" @{key="feature_blog"; enabled=$true; description="Blog feature"} -token $T
Write-Host "[OK] Feature Flag Set: key=$($flag.key) enabled=$($flag.enabled)"

# 12. Maintenance Mode
$maint = Req POST "/api/v1/admin/system/maintenance?enabled=false&message=All+good" -token $T
Write-Host "[OK] Maintenance: mode=$($maint.maintenance_mode)"

# 13. Analytics Overview
$analytics = Req GET "/api/v1/admin/analytics/overview?days=30" -token $T
Write-Host "[OK] Analytics: users=$($analytics.users.total) contracts=$($analytics.contracts.total)"

# 14. User Growth
$growth = Req GET "/api/v1/admin/analytics/user-growth?days=7" -token $T
Write-Host "[OK] User Growth: days=$($growth.growth.Count)"

# 15. Contract Stats
$cstats = Req GET "/api/v1/admin/analytics/contract-stats" -token $T
Write-Host "[OK] Contract Stats: commission=$($cstats.total_commission)"

# 16. User Activity
$activity = Req GET "/api/v1/admin/users/$uid/activity?limit=5" -token $T
Write-Host "[OK] User Activity: count=$($activity.activities.Count)"

# 17. Withdrawals List
$wds = Req GET "/api/v1/admin/withdrawals" -token $T
Write-Host "[OK] Withdrawals: total=$($wds.total)"

# 18. Force Logout
$logout = Req POST "/api/v1/admin/users/$uid/force-logout" -token $T
Write-Host "[OK] Force Logout: $($logout.message)"

Write-Host ""
Write-Host "=== ALL UNIFIED ADMIN PANEL TESTS PASSED ==="
