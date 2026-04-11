$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Contract Articles & Blog Tests ==="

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

# TEST 1: GET articles
$arts = Req GET "/api/v1/contracts/$cid/articles" -token $T
Write-Host "[OK] GET articles: article_6.late_rent_penalty=$($arts.article_6.late_rent_penalty_per_day) article_8.arbitration=$($arts.article_8.arbitration_clause)"

# TEST 2: PATCH articles (ماده 6)
$upd = Req PATCH "/api/v1/contracts/$cid/articles" @{
    article_6=@{
        late_rent_penalty_per_day=2000000
        max_occupants_count=4
        sublet_allowed=$false
        allowed_usage_type="residential"
        visit_allowed_hours_start="10:00"
        visit_allowed_hours_end="20:00"
    }
    article_8=@{
        arbitration_clause=$true
        arbitrator_name="Amline Platform"
        automatic_renewal=$false
    }
    article_9=@{
        tracking_code_issuance_days=2
        platform_liability_disclaimer=$true
    }
} -token $T
Write-Host "[OK] PATCH articles: $($upd.message)"

# TEST 3: GET articles after update
$arts2 = Req GET "/api/v1/contracts/$cid/articles" -token $T
Write-Host "[OK] Articles after update: penalty=$($arts2.article_6.late_rent_penalty_per_day) arbitrator=$($arts2.article_8.arbitrator_name)"

# ─── Blog Tests ───────────────────────────────────────────────────────────────

# TEST 4: Create Category (admin)
$cat = Req POST "/api/v1/admin/blog/categories" @{name="Real Estate"; slug="real-estate"; description="Real estate news"; order=1} -token $T
Write-Host "[OK] Blog Category: id=$($cat.id) slug=$($cat.slug)"

# TEST 5: Create Post (admin)
$post = Req POST "/api/v1/admin/blog/posts" @{
    title="How to Rent an Apartment"; slug="how-to-rent-apartment"
    summary="A guide to renting"; content="Full content here..."
    tags=@("rent","guide"); read_time_minutes=5
    category_id=$cat.id
} -token $T
Write-Host "[OK] Blog Post: id=$($post.id) slug=$($post.slug)"

# TEST 6: Publish Post
$pub = Req POST "/api/v1/admin/blog/posts/$($post.id)/publish" -token $T
Write-Host "[OK] Published: $($pub.message)"

# TEST 7: GET posts (public)
$posts = Req GET "/api/v1/blog/posts"
Write-Host "[OK] GET posts: total=$($posts.total)"

# TEST 8: GET post by slug
$detail = Req GET "/api/v1/blog/posts/how-to-rent-apartment"
Write-Host "[OK] GET post: title=$($detail.title) views=$($detail.view_count)"

# TEST 9: GET categories
$cats = Req GET "/api/v1/blog/categories"
Write-Host "[OK] GET categories: count=$($cats.categories.Count)"

# TEST 10: Like post
$like = Req POST "/api/v1/blog/posts/$($post.id)/like" -token $T
Write-Host "[OK] Like: count=$($like.like_count)"

# TEST 11: Add comment
$comment = Req POST "/api/v1/blog/posts/$($post.id)/comments" @{content="Great article!"} -token $T
Write-Host "[OK] Comment: $($comment.message)"

Write-Host "=== ALL TESTS PASSED ==="
