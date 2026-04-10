$BASE = "http://localhost:8000"
$ErrorActionPreference = "Stop"

function Req($method, $path, $body=$null, $token=$null) {
    $h = @{"Content-Type"="application/json"}
    if ($token) { $h["Authorization"] = "Bearer $token" }
    $params = @{Uri="$BASE$path"; Method=$method; Headers=$h}
    if ($body) { $params["Body"] = ($body | ConvertTo-Json -Compress) }
    return Invoke-RestMethod @params
}

Write-Host "=== Management Tests ==="

# Auth
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth.access_token
$me = Req GET "/api/v1/auth/me" -token $T
Write-Host "[OK] Auth: role=$($me.role) id=$($me.id)"

# Promote to admin via DB
docker-compose exec -T postgres psql -U amline amline_db -c "UPDATE users SET role='admin' WHERE mobile='09100000000';" 2>&1 | Out-Null
Write-Host "[OK] Promoted to admin"

# New token
Req POST "/api/v1/auth/send-otp" @{mobile="09100000000"} | Out-Null
$auth2 = Req POST "/api/v1/auth/verify-otp" @{mobile="09100000000"; code="111111"}
$T = $auth2.access_token
$me2 = Req GET "/api/v1/auth/me" -token $T
Write-Host "[OK] Admin token: role=$($me2.role)"

# TEST 1: Agency (unique reg number per run)
$regNum = "REG-$(Get-Random -Maximum 99999)"
$agBody = "{`"name`":`"Central Agency`",`"registration_number`":`"$regNum`",`"national_code`":`"1234567890`",`"phone`":`"02112345678`",`"mobile`":`"09100000001`",`"address`":`"Tehran`",`"commission_rate`":0.5}"
$agency = Invoke-RestMethod -Uri "$BASE/api/v1/management/agencies" -Method POST -Body $agBody -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Agency: id=$($agency.id) level=$($agency.level)"

# TEST 2: Child Agency
$regNum2 = "REG-$(Get-Random -Maximum 99999)"
$chBody = "{`"name`":`"North Branch`",`"registration_number`":`"$regNum2`",`"national_code`":`"0987654321`",`"phone`":`"02198765432`",`"mobile`":`"09100000002`",`"address`":`"Tehran North`",`"parent_agency_id`":`"$($agency.id)`",`"commission_rate`":0.4}"
$child = Invoke-RestMethod -Uri "$BASE/api/v1/management/agencies" -Method POST -Body $chBody -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Child Agency: level=$($child.level)"

# TEST 3: Hierarchy
$hier = Req GET "/api/v1/management/agencies/hierarchy" -token $T
Write-Host "[OK] Hierarchy: roots=$($hier.hierarchy.Count)"

# TEST 4: Task
$taskBody = '{"title":"Review Contract 1","priority":"high","description":"Review and approve","tags":["contract","important"]}'
$task = Invoke-RestMethod -Uri "$BASE/api/v1/management/tasks" -Method POST -Body $taskBody -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Task: id=$($task.id) status=$($task.status)"

# TEST 5: My Tasks
$tasks = Req GET "/api/v1/management/tasks/my" -token $T
Write-Host "[OK] My Tasks: count=$($tasks.tasks.Count)"

# TEST 6: Update Task
$upd = Invoke-RestMethod -Uri "$BASE/api/v1/management/tasks/$($task.id)" -Method PUT -Body '{"status":"in_progress"}' -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Task Updated: status=$($upd.status)"

# TEST 7: Comment
$cmt = Req POST "/api/v1/management/tasks/$($task.id)/comments?content=Important+task" -token $T
Write-Host "[OK] Comment: id=$($cmt.id)"

# TEST 8: Time Log
$tl = Req POST "/api/v1/management/tasks/$($task.id)/time-log?minutes=30" -token $T
Write-Host "[OK] TimeLog: $($tl.message)"

# TEST 9: Employee
$uid = $me2.id
$empBody = "{`"user_id`":`"$uid`",`"position`":`"Senior Agent`",`"department`":`"Sales`",`"employment_type`":`"full_time`",`"base_salary`":15000000,`"bank_account_number`":`"1234567890`",`"sheba`":`"IR123456789012345678901234`",`"emergency_contact`":`"09100000099`",`"emergency_contact_name`":`"Ali`"}"
$emp = Invoke-RestMethod -Uri "$BASE/api/v1/management/employees" -Method POST -Body $empBody -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Employee: code=$($emp.employee_code)"

# TEST 10: Salary
$salBody = "{`"employee_id`":`"$($emp.id)`",`"year`":2026,`"month`":4,`"base_amount`":15000000,`"bonus`":2000000,`"overtime`":500000,`"deduction`":1000000}"
$sal = Invoke-RestMethod -Uri "$BASE/api/v1/management/employees/salaries" -Method POST -Body $salBody -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Salary: net=$($sal.net_amount)"

# TEST 11: Salary Report
$rep = Req GET "/api/v1/management/employees/salaries?year=2026&month=4" -token $T
Write-Host "[OK] Salary Report: employees=$($rep.total_employees) payroll=$($rep.total_payroll)"

# TEST 12: Target
$tgtBody = '{"period":"monthly","year":2026,"month":4,"target_contracts":50,"target_revenue":500000000,"target_clients":30}'
$tgt = Invoke-RestMethod -Uri "$BASE/api/v1/management/targets" -Method POST -Body $tgtBody -ContentType "application/json" -Headers @{Authorization="Bearer $T"}
Write-Host "[OK] Target: id=$($tgt.id)"

# TEST 13: Dashboard
$dash = Req GET "/api/v1/management/targets/dashboard?period=monthly&year=2026&month=4" -token $T
Write-Host "[OK] Dashboard: contracts_target=$($dash.summary.contracts.target) revenue_pct=$($dash.summary.revenue.pct)%"

Write-Host "=== ALL MANAGEMENT TESTS PASSED ==="
