$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress -Depth 10) }
    return Invoke-RestMethod @params
}

Write-Host "=== Lease Flow Tests (IP-6 to IP-36) ==="

docker-compose exec -T redis redis-cli FLUSHALL 2>&1 | Out-Null
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
Write-Host "[OK] Auth"

# ─── Start Flow ───────────────────────────────────────────────────────────────
$start = Req POST "/api/v1/lease-flow/start?owner_entry=natural" -token $T
$CID = $start.contract_id
Write-Host "[OK] Start: contract=$CID next=$($start.next_step) phase=$($start.phase)"

# ─── IP-6: مالک حقیقی ────────────────────────────────────────────────────────
$s1 = Req POST "/api/v1/lease-flow/$CID/step/owner_natural" @{
    step="owner_natural"
    data=@{full_name="Ali Mohammadi"; national_code="0076229645"; mobile="09100000000"; address="Tehran"; bank_card_number="6037991234567890"}
} -token $T
Write-Host "[OK] IP-6 Owner Natural: next=$($s1.next_step)"

# ─── IP-8: مستاجر ────────────────────────────────────────────────────────────
$s2 = Req POST "/api/v1/lease-flow/$CID/step/tenant" @{
    step="tenant"
    data=@{full_name="Reza Ahmadi"; national_code="1234567890"; mobile="09123456789"}
} -token $T
Write-Host "[OK] IP-8 Tenant: next=$($s2.next_step)"

# ─── IP-9: امکانات ────────────────────────────────────────────────────────────
$s3 = Req POST "/api/v1/lease-flow/$CID/step/amenities_9" @{
    step="amenities_9"
    data=@{images=@("https://example.com/img1.jpg","https://example.com/img2.jpg")}
} -token $T
Write-Host "[OK] IP-9 Amenities: next=$($s3.next_step)"

# ─── IP-13: چند تصویر ────────────────────────────────────────────────────────
$s4 = Req POST "/api/v1/lease-flow/$CID/step/amenities_13" @{step="amenities_13"; data=@{}} -token $T
Write-Host "[OK] IP-13: next=$($s4.next_step)"

# ─── IP-26: برش تصویر ────────────────────────────────────────────────────────
$s5 = Req POST "/api/v1/lease-flow/$CID/step/amenities_crop" @{step="amenities_crop"; data=@{cropped_url="https://example.com/cropped.jpg"}} -token $T
Write-Host "[OK] IP-26 Crop: next=$($s5.next_step)"

# ─── IP-10: مشخصات ────────────────────────────────────────────────────────────
$s6 = Req POST "/api/v1/lease-flow/$CID/step/specs_10" @{
    step="specs_10"
    data=@{has_parking=$true; has_elevator=$true; area=85.5; floor=3; rooms=2}
} -token $T
Write-Host "[OK] IP-10 Specs: next=$($s6.next_step)"

# ─── IP-11: تفصیل ────────────────────────────────────────────────────────────
$s7 = Req POST "/api/v1/lease-flow/$CID/step/specs_11" @{
    step="specs_11"
    data=@{bathroom_count=2; heating_system="floor_heating"; kitchen_type="open"}
} -token $T
Write-Host "[OK] IP-11 Specs Detail: next=$($s7.next_step)"

# ─── IP-12: تاریخ‌ها ──────────────────────────────────────────────────────────
$s8 = Req POST "/api/v1/lease-flow/$CID/step/dates_12" @{
    step="dates_12"
    data=@{start_date="2026-06-01"; end_date="2027-06-01"; payment_branch="simple"}
} -token $T
Write-Host "[OK] IP-12 Dates: next=$($s8.next_step) branch=simple"

# ─── IP-14: پرداخت ساده ──────────────────────────────────────────────────────
$s9 = Req POST "/api/v1/lease-flow/$CID/step/pay_14" @{
    step="pay_14"
    data=@{deposit_amount=500000000; rent_amount=25000000; payment_day=1}
} -token $T
Write-Host "[OK] IP-14 Payment: next=$($s9.next_step)"

# ─── IP-16: جزئیات + چک ──────────────────────────────────────────────────────
$s10 = Req POST "/api/v1/lease-flow/$CID/step/pay_16" @{
    step="pay_16"
    data=@{check_image_url="https://example.com/check.jpg"; check_number="CHK-001"; check_bank="Mellat"}
} -token $T
Write-Host "[OK] IP-16 Check: next=$($s10.next_step)"

# ─── IP-18: گزینه ماهانه ─────────────────────────────────────────────────────
$s11 = Req POST "/api/v1/lease-flow/$CID/step/pay_18" @{step="pay_18"; data=@{payment_type="monthly"}} -token $T
Write-Host "[OK] IP-18 Monthly: next=$($s11.next_step)"

# ─── IP-19: پیش‌نویس ─────────────────────────────────────────────────────────
$s12 = Req POST "/api/v1/lease-flow/$CID/step/draft_19" @{step="draft_19"; data=@{reviewed=$true}} -token $T
Write-Host "[OK] IP-19 Draft: next=$($s12.next_step) status=$($s12.status)"

# ─── IP-28: پیش‌نویس مجدد ────────────────────────────────────────────────────
$s13 = Req POST "/api/v1/lease-flow/$CID/step/draft_28" @{step="draft_28"; data=@{confirmed=$true}} -token $T
Write-Host "[OK] IP-28 Draft2: next=$($s13.next_step)"

# ─── IP-31/32/33: ورود امضا ──────────────────────────────────────────────────
$s14 = Req POST "/api/v1/lease-flow/$CID/step/sign_gate" @{step="sign_gate"; data=@{sign_variant="v31"}} -token $T
Write-Host "[OK] IP-31 Sign Gate: next=$($s14.next_step)"

# ─── دریافت طرفین برای امضا ──────────────────────────────────────────────────
$parties = Req GET "/api/v1/lease-flow/$CID/parties" -token $T
Write-Host "[OK] Parties: count=$($parties.parties.Count) all_signed=$($parties.all_signed)"

# ─── IP-34: امضای مالک ───────────────────────────────────────────────────────
$ownerParty = $parties.parties | Where-Object {$_.role -eq "owner"} | Select-Object -First 1
$s15 = Req POST "/api/v1/lease-flow/$CID/step/sign_34" @{
    step="sign_34"
    data=@{party_id=$ownerParty.id; signing_variant="v31"}
} -token $T
Write-Host "[OK] IP-34 Sign Owner: next=$($s15.next_step)"

# ─── IP-35: امضای مستاجر ─────────────────────────────────────────────────────
$tenantParty = $parties.parties | Where-Object {$_.role -eq "tenant"} | Select-Object -First 1
$s16 = Req POST "/api/v1/lease-flow/$CID/step/sign_35" @{
    step="sign_35"
    data=@{party_id=$tenantParty.id; signing_variant="v31"}
} -token $T
Write-Host "[OK] IP-35 Sign Tenant: next=$($s16.next_step)"

# ─── IP-36: موفقیت ───────────────────────────────────────────────────────────
$s17 = Req POST "/api/v1/lease-flow/$CID/step/success_36" @{step="success_36"; data=@{}} -token $T
Write-Host "[OK] IP-36 Success: status=$($s17.status)"

# ─── بررسی نهایی ─────────────────────────────────────────────────────────────
$state = Req GET "/api/v1/lease-flow/$CID/state" -token $T
Write-Host "[OK] Final State: status=$($state.status) step=$($state.current_step) progress=$($state.progress_percent)%"

$draft = Req GET "/api/v1/lease-flow/$CID/draft" -token $T
Write-Host "[OK] Draft: owner=$($draft.draft.owner.full_name) tenant=$($draft.draft.tenant.full_name)"

$insts = Req GET "/api/v1/lease-flow/$CID/installments" -token $T
Write-Host "[OK] Installments: total=$($insts.total)"

# ─── تست فلو حقوقی ───────────────────────────────────────────────────────────
$startLegal = Req POST "/api/v1/lease-flow/start?owner_entry=legal" -token $T
$CID2 = $startLegal.contract_id
Write-Host "[OK] Legal Flow Start: next=$($startLegal.next_step)"

$legalStep = Req POST "/api/v1/lease-flow/$CID2/step/owner_legal" @{
    step="owner_legal"
    data=@{
        company_name="Amline Corp"; company_registration_number="12345"
        signatories=@(@{name="CEO Name"; national_code="0076229645"; position="CEO"})
    }
} -token $T
Write-Host "[OK] IP-20 Legal Owner: next=$($legalStep.next_step)"

Write-Host ""
Write-Host "=== ALL LEASE FLOW TESTS PASSED ==="
