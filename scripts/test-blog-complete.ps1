$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Blog System Complete Tests ==="

docker-compose exec -T redis redis-cli FLUSHALL 2>&1 | Out-Null
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
Write-Host "[OK] Auth"

# ─── Admin: Categories ────────────────────────────────────────────────────────
$cat1 = Req POST "/api/v1/admin/blog/categories" @{name="News"; slug="news"; icon="newspaper"; order=1; description="Real estate news"} -token $T
Write-Host "[OK] Category 1: $($cat1.name) slug=$($cat1.slug)"

$cat2 = Req POST "/api/v1/admin/blog/categories" @{name="Guide"; slug="guide"; icon="book"; order=2} -token $T
Write-Host "[OK] Category 2: $($cat2.name)"

$cat3 = Req POST "/api/v1/admin/blog/categories" @{name="Rules"; slug="rules"; icon="scale"; order=3} -token $T
Write-Host "[OK] Category 3: $($cat3.name)"

# Update category
$updCat = Req PUT "/api/v1/admin/blog/categories/$($cat3.id)" @{description="Legal rules"} -token $T
Write-Host "[OK] Category Updated: desc=$($updCat.description)"

# Admin list categories
$adminCats = Req GET "/api/v1/admin/blog/categories" -token $T
Write-Host "[OK] Admin Categories: count=$($adminCats.categories.Count)"

# ─── Admin: Posts ─────────────────────────────────────────────────────────────
$post1 = Req POST "/api/v1/admin/blog/posts" @{
    title="How to Rent an Apartment"; slug="how-to-rent"
    summary="Complete guide to renting"; content="<p>Full content...</p>"
    tags=@("rent","guide"); read_time_minutes=8
    category_id=$cat2.id; meta_title="Rent Guide"
    meta_description="Complete rental guide"; meta_keywords="rent,apartment"
    gallery_images=@("https://example.com/img1.jpg")
} -token $T
Write-Host "[OK] Post 1: id=$($post1.id) published=$($post1.is_published)"

$post2 = Req POST "/api/v1/admin/blog/posts" @{
    title="Landlord Tenant Law 1376"; slug="landlord-tenant-law"
    summary="Legal overview"; content="<p>Law content...</p>"
    tags=@("law","legal"); read_time_minutes=12
    category_id=$cat3.id
} -token $T
Write-Host "[OK] Post 2: id=$($post2.id)"

# Publish posts
$pub1 = Req PATCH "/api/v1/admin/blog/posts/$($post1.id)/publish" -token $T
Write-Host "[OK] Published post1: $($pub1.message)"

$pub2 = Req PATCH "/api/v1/admin/blog/posts/$($post2.id)/publish" -token $T
Write-Host "[OK] Published post2"

# Update post
$updPost = Req PUT "/api/v1/admin/blog/posts/$($post1.id)" @{summary="Updated summary"} -token $T
Write-Host "[OK] Post Updated: summary=$($updPost.summary)"

# Unpublish
$unpub = Req PATCH "/api/v1/admin/blog/posts/$($post2.id)/unpublish" -token $T
Write-Host "[OK] Unpublished: $($unpub.message)"

# Admin list posts
$adminPosts = Req GET "/api/v1/admin/blog/posts" -token $T
Write-Host "[OK] Admin Posts: total=$($adminPosts.total)"

# ─── Public: Posts ────────────────────────────────────────────────────────────
$posts = Req GET "/api/v1/blog/posts"
Write-Host "[OK] Public Posts: total=$($posts.total) pages=$($posts.pages)"

# Featured
$featured = Req GET "/api/v1/blog/posts/featured?limit=3"
Write-Host "[OK] Featured: count=$($featured.featured_posts.Count)"

# Recent
$recent = Req GET "/api/v1/blog/posts/recent?limit=5"
Write-Host "[OK] Recent: count=$($recent.recent_posts.Count)"

# Get by slug
$detail = Req GET "/api/v1/blog/posts/how-to-rent"
Write-Host "[OK] Post Detail: title=$($detail.title) views=$($detail.view_count) related=$($detail.related_posts.Count)"

# Filter by category
$byCat = Req GET "/api/v1/blog/posts?category=guide"
Write-Host "[OK] Posts by category: total=$($byCat.total)"

# Search
$search = Req GET "/api/v1/blog/posts?search=Rent"
Write-Host "[OK] Search: total=$($search.total)"

# ─── Public: Categories ───────────────────────────────────────────────────────
$cats = Req GET "/api/v1/blog/categories"
Write-Host "[OK] Public Categories: count=$($cats.categories.Count)"

# ─── Like ─────────────────────────────────────────────────────────────────────
$like = Req POST "/api/v1/blog/posts/$($post1.id)/like" -token $T
Write-Host "[OK] Like: count=$($like.like_count)"

# ─── Comments ─────────────────────────────────────────────────────────────────
$comment = Req POST "/api/v1/blog/posts/$($post1.id)/comments" @{content="Great article!"} -token $T
Write-Host "[OK] Comment added: $($comment.message)"

# Admin list comments (pending)
$pendingComments = Req GET "/api/v1/admin/blog/comments?is_approved=false" -token $T
Write-Host "[OK] Pending Comments: total=$($pendingComments.total)"

# Approve comment
$approve = Req PATCH "/api/v1/admin/blog/comments/$($comment.id)/approve" -token $T
Write-Host "[OK] Comment Approved: $($approve.message)"

# Get approved comments
$comments = Req GET "/api/v1/blog/posts/$($post1.id)/comments"
Write-Host "[OK] Approved Comments: total=$($comments.total)"

# Delete comment
$del = Invoke-WebRequest -Uri "$BASE/api/v1/admin/blog/comments/$($comment.id)" -Method DELETE -Headers @{Authorization="Bearer $T"} -UseBasicParsing
Write-Host "[OK] Comment Deleted: status=$($del.StatusCode)"

# Delete category (cat3)
$delCat = Invoke-WebRequest -Uri "$BASE/api/v1/admin/blog/categories/$($cat3.id)" -Method DELETE -Headers @{Authorization="Bearer $T"} -UseBasicParsing
Write-Host "[OK] Category Deleted: status=$($delCat.StatusCode)"

Write-Host ""
Write-Host "=== ALL BLOG TESTS PASSED ==="
