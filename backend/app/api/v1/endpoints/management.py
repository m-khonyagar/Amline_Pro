import uuid
import random
import string
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user, get_current_admin
from app.models.user import User
from app.models.agency import Agency, AgencyMember, AgencyStatus
from app.models.task import Task, TaskComment, TaskTimeLog, TaskPriority, TaskStatus
from app.models.hr import Employee, MonthlySalary, EmploymentType
from app.models.target import Target, KPI, TargetPeriod

router = APIRouter(tags=["Management"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class AgencyCreate(BaseModel):
    name: str
    registration_number: str
    national_code: str
    economic_code: Optional[str] = None
    phone: str
    mobile: str
    email: Optional[str] = None
    address: str
    province: Optional[str] = None
    city: Optional[str] = None
    parent_agency_id: Optional[uuid.UUID] = None
    commission_rate: float = 0.5


class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    priority: TaskPriority = TaskPriority.MEDIUM
    assigned_to_id: Optional[uuid.UUID] = None
    agency_id: Optional[uuid.UUID] = None
    due_date: Optional[datetime] = None
    parent_task_id: Optional[uuid.UUID] = None
    tags: List[str] = []


class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    priority: Optional[TaskPriority] = None
    status: Optional[TaskStatus] = None
    assigned_to_id: Optional[uuid.UUID] = None
    due_date: Optional[datetime] = None
    tags: Optional[List[str]] = None


class EmployeeCreate(BaseModel):
    user_id: uuid.UUID
    agency_id: Optional[uuid.UUID] = None
    position: str
    department: str
    employment_type: EmploymentType
    base_salary: int
    bank_account_number: str
    bank_card_number: Optional[str] = None
    sheba: str
    emergency_contact: str
    emergency_contact_name: str


class SalaryCreate(BaseModel):
    employee_id: uuid.UUID
    year: int
    month: int
    base_amount: int
    bonus: int = 0
    overtime: int = 0
    deduction: int = 0
    notes: Optional[str] = None


class TargetCreate(BaseModel):
    user_id: Optional[uuid.UUID] = None
    agency_id: Optional[uuid.UUID] = None
    period: TargetPeriod
    year: int
    quarter: Optional[int] = None
    month: Optional[int] = None
    target_contracts: int = 0
    target_revenue: int = 0
    target_clients: int = 0


# ─── Agency ───────────────────────────────────────────────────────────────────

@router.post("/agencies", status_code=status.HTTP_201_CREATED)
async def create_agency(
    body: AgencyCreate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    level = 0
    if body.parent_agency_id:
        parent = await db.get(Agency, body.parent_agency_id)
        if not parent:
            raise HTTPException(status_code=404, detail="آژانس والد یافت نشد")
        level = parent.hierarchy_level + 1

    agency = Agency(**body.model_dump(), hierarchy_level=level)
    db.add(agency)
    await db.flush()
    await db.refresh(agency)
    return {"id": str(agency.id), "name": agency.name, "status": agency.status, "level": agency.hierarchy_level}


@router.get("/agencies")
async def list_agencies(
    status_filter: Optional[AgencyStatus] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Agency)
    if status_filter:
        q = q.where(Agency.status == status_filter)
    result = await db.execute(q.order_by(Agency.hierarchy_level, Agency.name))
    agencies = result.scalars().all()
    return {"agencies": [{"id": str(a.id), "name": a.name, "status": a.status, "level": a.hierarchy_level, "parent_id": str(a.parent_agency_id) if a.parent_agency_id else None} for a in agencies]}


@router.get("/agencies/hierarchy")
async def get_agency_hierarchy(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """درخت سلسله مراتب آژانس‌ها"""
    result = await db.execute(select(Agency).order_by(Agency.hierarchy_level))
    all_agencies = result.scalars().all()

    def build_tree(parent_id=None):
        return [
            {
                "id": str(a.id), "name": a.name, "level": a.hierarchy_level,
                "status": a.status, "commission_rate": a.commission_rate,
                "children": build_tree(a.id),
            }
            for a in all_agencies if a.parent_agency_id == parent_id
        ]

    return {"hierarchy": build_tree(None)}


@router.post("/agencies/{agency_id}/members")
async def add_agency_member(
    agency_id: uuid.UUID,
    user_id: uuid.UUID,
    role: str = "agent",
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    member = AgencyMember(agency_id=agency_id, user_id=user_id, role=role)
    db.add(member)
    try:
        await db.flush()
    except Exception:
        raise HTTPException(status_code=400, detail="کاربر قبلاً عضو این آژانس است")
    return {"message": "عضو اضافه شد", "role": role}


# ─── Tasks ────────────────────────────────────────────────────────────────────

@router.post("/tasks", status_code=status.HTTP_201_CREATED)
async def create_task(
    body: TaskCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    task = Task(created_by_id=current_user.id, **body.model_dump())
    db.add(task)
    await db.flush()
    await db.refresh(task)
    return {"id": str(task.id), "title": task.title, "status": task.status, "priority": task.priority}


@router.get("/tasks/my")
async def get_my_tasks(
    task_status: Optional[TaskStatus] = Query(None, alias="status"),
    priority: Optional[TaskPriority] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Task).where(
        and_(Task.assigned_to_id == current_user.id, Task.status != TaskStatus.ARCHIVED)
    )
    if task_status:
        q = q.where(Task.status == task_status)
    if priority:
        q = q.where(Task.priority == priority)
    q = q.order_by(Task.due_date.asc().nullslast(), Task.priority.desc())
    result = await db.execute(q)
    tasks = result.scalars().all()
    return {"tasks": [{"id": str(t.id), "title": t.title, "status": t.status, "priority": t.priority, "due_date": t.due_date.isoformat() if t.due_date else None} for t in tasks]}


@router.put("/tasks/{task_id}")
async def update_task(
    task_id: uuid.UUID,
    body: TaskUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="تسک یافت نشد")
    if task.created_by_id != current_user.id and task.assigned_to_id != current_user.id:
        raise HTTPException(status_code=403, detail="دسترسی مجاز نیست")

    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(task, field, value)

    if body.status == TaskStatus.DONE and not task.completed_at:
        task.completed_at = datetime.now(timezone.utc)

    await db.flush()
    return {"id": str(task.id), "status": task.status, "priority": task.priority}


@router.post("/tasks/{task_id}/assign")
async def assign_task(
    task_id: uuid.UUID,
    assigned_to_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalar_one_or_none()
    if not task:
        raise HTTPException(status_code=404, detail="تسک یافت نشد")
    task.assigned_to_id = assigned_to_id
    await db.flush()
    return {"message": "تسک اختصاص داده شد", "assigned_to": str(assigned_to_id)}


@router.post("/tasks/{task_id}/comments")
async def add_comment(
    task_id: uuid.UUID,
    content: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    comment = TaskComment(task_id=task_id, user_id=current_user.id, content=content)
    db.add(comment)
    await db.flush()
    await db.refresh(comment)
    return {"id": str(comment.id), "content": comment.content}


@router.post("/tasks/{task_id}/time-log")
async def log_time(
    task_id: uuid.UUID,
    minutes: int,
    description: Optional[str] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    log = TaskTimeLog(task_id=task_id, user_id=current_user.id, minutes=minutes, description=description)
    db.add(log)
    await db.flush()
    return {"message": f"{minutes} دقیقه ثبت شد"}


# ─── HR ───────────────────────────────────────────────────────────────────────

def _gen_employee_code() -> str:
    return "EMP-" + "".join(random.choices(string.digits, k=6))


@router.post("/employees", status_code=status.HTTP_201_CREATED)
async def create_employee(
    body: EmployeeCreate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    emp = Employee(employee_code=_gen_employee_code(), **body.model_dump())
    db.add(emp)
    await db.flush()
    await db.refresh(emp)
    return {"id": str(emp.id), "employee_code": emp.employee_code, "position": emp.position}


@router.get("/employees")
async def list_employees(
    agency_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(Employee).where(Employee.left_at == None)
    if agency_id:
        q = q.where(Employee.agency_id == agency_id)
    result = await db.execute(q)
    emps = result.scalars().all()
    return {"employees": [{"id": str(e.id), "code": e.employee_code, "position": e.position, "department": e.department} for e in emps]}


@router.post("/employees/salaries")
async def create_salary(
    body: SalaryCreate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    net = body.base_amount + body.bonus + body.overtime - body.deduction
    salary = MonthlySalary(net_amount=net, **body.model_dump())
    db.add(salary)
    try:
        await db.flush()
        await db.refresh(salary)
    except Exception:
        raise HTTPException(status_code=400, detail="حقوق این ماه قبلاً ثبت شده است")
    return {"id": str(salary.id), "net_amount": net, "year": body.year, "month": body.month}


@router.get("/employees/salaries")
async def get_salary_report(
    year: int,
    month: int,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(MonthlySalary).where(and_(MonthlySalary.year == year, MonthlySalary.month == month))
    )
    salaries = result.scalars().all()
    total = sum(s.net_amount for s in salaries)
    paid = sum(1 for s in salaries if s.is_paid)
    return {
        "year": year, "month": month,
        "total_employees": len(salaries),
        "total_payroll": total,
        "paid_count": paid,
        "pending_count": len(salaries) - paid,
        "salaries": [{"id": str(s.id), "employee_id": str(s.employee_id), "net": s.net_amount, "paid": s.is_paid} for s in salaries],
    }


@router.post("/employees/salaries/{salary_id}/pay")
async def mark_salary_paid(
    salary_id: uuid.UUID,
    receipt_url: Optional[str] = None,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(MonthlySalary).where(MonthlySalary.id == salary_id))
    salary = result.scalar_one_or_none()
    if not salary:
        raise HTTPException(status_code=404, detail="رکورد حقوق یافت نشد")
    salary.paid_at = datetime.now(timezone.utc)
    salary.payment_receipt_url = receipt_url
    await db.flush()
    return {"message": "پرداخت ثبت شد", "paid_at": salary.paid_at.isoformat()}


# ─── Targets & KPIs ───────────────────────────────────────────────────────────

@router.post("/targets", status_code=status.HTTP_201_CREATED)
async def create_target(
    body: TargetCreate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    target = Target(**body.model_dump())
    db.add(target)
    await db.flush()
    await db.refresh(target)
    return {"id": str(target.id), "period": target.period, "year": target.year}


@router.get("/targets/dashboard")
async def get_target_dashboard(
    period: TargetPeriod,
    year: int,
    month: Optional[int] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """داشبورد تارگت - نمای مدیرعامل، مالی، بازاریابی"""
    q = select(Target).where(and_(Target.period == period, Target.year == year))
    if month:
        q = q.where(Target.month == month)

    result = await db.execute(q)
    targets = result.scalars().all()

    # آمار کلی
    total_contracts_target = sum(t.target_contracts for t in targets)
    total_contracts_achieved = sum(t.achieved_contracts for t in targets)
    total_revenue_target = sum(t.target_revenue for t in targets)
    total_revenue_achieved = sum(t.achieved_revenue for t in targets)

    # KPIs - همه KPI ها رو برگردون (فیلتر در سمت client)
    kpi_result = await db.execute(select(KPI))
    all_kpis = kpi_result.scalars().all()
    # فیلتر بر اساس role
    kpis = [k for k in all_kpis if not k.visible_to or current_user.role.value in k.visible_to]

    return {
        "period": period, "year": year, "month": month,
        "summary": {
            "contracts": {
                "target": total_contracts_target,
                "achieved": total_contracts_achieved,
                "pct": round(total_contracts_achieved / max(1, total_contracts_target) * 100, 1),
            },
            "revenue": {
                "target": total_revenue_target,
                "achieved": total_revenue_achieved,
                "pct": round(total_revenue_achieved / max(1, total_revenue_target) * 100, 1),
            },
        },
        "targets": [
            {
                "id": str(t.id),
                "user_id": str(t.user_id) if t.user_id else None,
                "agency_id": str(t.agency_id) if t.agency_id else None,
                "contracts_pct": t.contracts_pct,
                "revenue_pct": t.revenue_pct,
                "overall_pct": t.overall_pct,
            }
            for t in targets
        ],
        "kpis": [
            {"name": k.name, "current": k.current_value, "target": k.target_value,
             "pct": k.achievement_pct, "unit": k.unit}
            for k in kpis
        ],
    }


@router.post("/kpis", status_code=status.HTTP_201_CREATED)
async def create_kpi(
    name: str,
    formula: str,
    target_value: float,
    unit: str = "",
    visible_to: List[str] = Query(default=["admin"]),
    description: Optional[str] = None,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    kpi = KPI(name=name, formula=formula, target_value=target_value, unit=unit,
              visible_to=visible_to, description=description)
    db.add(kpi)
    await db.flush()
    await db.refresh(kpi)
    return {"id": str(kpi.id), "name": kpi.name, "target": kpi.target_value}


@router.get("/kpis")
async def get_kpis(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(KPI))
    all_kpis = result.scalars().all()
    kpis = [k for k in all_kpis if not k.visible_to or current_user.role.value in k.visible_to]
    return {"kpis": [{"id": str(k.id), "name": k.name, "current": k.current_value, "target": k.target_value, "pct": k.achievement_pct, "unit": k.unit} for k in kpis]}
