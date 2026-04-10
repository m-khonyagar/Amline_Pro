import uuid
from datetime import datetime, timezone, date as date_type
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func, update
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user, get_current_agent, get_current_admin
from app.models.user import User
from app.models.visit import Visit, VisitStatus
from app.models.academy import AcademyContent, ConsultantProgress, ContentType, DifficultyLevel
from app.models.withdraw import WithdrawRequest, WithdrawStatus
from app.models.wallet import Wallet, WalletTransaction
from app.services.user_notification import UserNotificationService
from app.websocket.manager import manager

router = APIRouter(tags=["Consultant"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class VisitCreate(BaseModel):
    client_name: str
    client_mobile: str
    property_address: str
    scheduled_at: datetime
    duration_minutes: int = 30
    notes: Optional[str] = None
    client_id: Optional[uuid.UUID] = None
    property_id: Optional[uuid.UUID] = None


class VisitStatusUpdate(BaseModel):
    status: VisitStatus
    report: Optional[str] = None
    client_feedback: Optional[str] = None


class WithdrawCreate(BaseModel):
    amount: int
    sheba_number: str


class AcademyContentCreate(BaseModel):
    title: str
    description: str
    content_type: ContentType
    difficulty: DifficultyLevel = DifficultyLevel.BEGINNER
    category: str
    tags: List[str] = []
    body: Optional[str] = None
    video_url: Optional[str] = None
    thumbnail_url: Optional[str] = None
    duration_minutes: int = 0


# ─── Visits ───────────────────────────────────────────────────────────────────

@router.get("/consultant/visits")
async def get_my_visits(
    visit_date: Optional[date_type] = Query(None, alias="date"),
    visit_status: Optional[VisitStatus] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(Visit).where(Visit.consultant_id == current_user.id)
    if visit_date:
        q = q.where(func.date(Visit.scheduled_at) == visit_date)
    if visit_status:
        q = q.where(Visit.status == visit_status)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(Visit.scheduled_at.asc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    visits = result.scalars().all()

    return {
        "visits": [
            {
                "id": str(v.id), "client_name": v.client_name, "client_mobile": v.client_mobile,
                "property_address": v.property_address, "scheduled_at": v.scheduled_at.isoformat(),
                "duration_minutes": v.duration_minutes, "status": v.status,
                "notes": v.notes, "report": v.report,
            }
            for v in visits
        ],
        "total": total, "page": page,
    }


@router.post("/consultant/visits", status_code=status.HTTP_201_CREATED)
async def create_visit(
    body: VisitCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    visit = Visit(
        consultant_id=current_user.id,
        **body.model_dump(),
    )
    db.add(visit)
    await db.flush()
    await db.refresh(visit)

    # اطلاع‌رسانی به مشتری اگر user_id داشت
    if body.client_id:
        notif_svc = UserNotificationService(db)
        await notif_svc.send_system(
            body.client_id,
            title="بازدید ملک تنظیم شد",
            body=f"بازدید در تاریخ {body.scheduled_at.strftime('%Y-%m-%d %H:%M')} تنظیم شد.",
            data={"visit_id": str(visit.id)},
        )

    return {"id": str(visit.id), "status": visit.status, "scheduled_at": visit.scheduled_at.isoformat()}


@router.patch("/consultant/visits/{visit_id}/status")
async def update_visit_status(
    visit_id: uuid.UUID,
    body: VisitStatusUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Visit).where(Visit.id == visit_id))
    visit = result.scalar_one_or_none()
    if not visit or visit.consultant_id != current_user.id:
        raise HTTPException(status_code=404, detail="بازدید یافت نشد")

    visit.status = body.status
    if body.report:
        visit.report = body.report
    if body.client_feedback:
        visit.client_feedback = body.client_feedback
    if body.status == VisitStatus.COMPLETED:
        visit.completed_at = datetime.now(timezone.utc)

    await db.flush()
    return {"message": "وضعیت به‌روزرسانی شد", "status": visit.status}


@router.get("/consultant/visits/calendar")
async def get_visit_calendar(
    year: int,
    month: int,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """تقویم بازدیدها - تعداد بازدید هر روز"""
    result = await db.execute(
        select(
            func.date(Visit.scheduled_at).label("day"),
            func.count(Visit.id).label("count"),
        )
        .where(
            and_(
                Visit.consultant_id == current_user.id,
                func.extract("year", Visit.scheduled_at) == year,
                func.extract("month", Visit.scheduled_at) == month,
            )
        )
        .group_by("day")
    )
    return {"calendar": {str(row.day): row.count for row in result.all()}}


# ─── Academy ──────────────────────────────────────────────────────────────────

@router.get("/consultant/academy/contents")
async def get_academy_contents(
    content_type: Optional[ContentType] = Query(None, alias="type"),
    category: Optional[str] = None,
    difficulty: Optional[DifficultyLevel] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    q = select(AcademyContent).where(AcademyContent.is_published == True)
    if content_type:
        q = q.where(AcademyContent.content_type == content_type)
    if category:
        q = q.where(AcademyContent.category == category)
    if difficulty:
        q = q.where(AcademyContent.difficulty == difficulty)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(AcademyContent.published_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    contents = result.scalars().all()

    return {
        "contents": [
            {
                "id": str(c.id), "title": c.title, "description": c.description,
                "content_type": c.content_type, "difficulty": c.difficulty,
                "category": c.category, "duration_minutes": c.duration_minutes,
                "thumbnail_url": c.thumbnail_url, "view_count": c.view_count,
                "like_count": c.like_count, "tags": c.tags,
            }
            for c in contents
        ],
        "total": total,
    }


@router.get("/consultant/academy/contents/{content_id}")
async def get_content_detail(
    content_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AcademyContent).where(AcademyContent.id == content_id, AcademyContent.is_published == True)
    )
    content = result.scalar_one_or_none()
    if not content:
        raise HTTPException(status_code=404, detail="محتوا یافت نشد")

    # افزایش view_count
    await db.execute(
        update(AcademyContent).where(AcademyContent.id == content_id)
        .values(view_count=AcademyContent.view_count + 1)
    )

    # پیشرفت کاربر
    prog_result = await db.execute(
        select(ConsultantProgress).where(
            ConsultantProgress.consultant_id == current_user.id,
            ConsultantProgress.content_id == content_id,
        )
    )
    progress = prog_result.scalar_one_or_none()

    return {
        "id": str(content.id), "title": content.title, "body": content.body,
        "video_url": content.video_url, "content_type": content.content_type,
        "difficulty": content.difficulty, "duration_minutes": content.duration_minutes,
        "progress": {
            "watch_seconds": progress.watch_seconds if progress else 0,
            "completed": progress.completed if progress else False,
        } if progress else None,
    }


@router.post("/consultant/academy/{content_id}/progress")
async def update_progress(
    content_id: uuid.UUID,
    watch_seconds: int,
    completed: bool = False,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ConsultantProgress).where(
            ConsultantProgress.consultant_id == current_user.id,
            ConsultantProgress.content_id == content_id,
        )
    )
    progress = result.scalar_one_or_none()

    if not progress:
        progress = ConsultantProgress(consultant_id=current_user.id, content_id=content_id)
        db.add(progress)

    progress.watch_seconds = max(progress.watch_seconds or 0, watch_seconds)
    if completed and not progress.completed:
        progress.completed = True
        progress.completed_at = datetime.now(timezone.utc)

    await db.flush()
    return {"message": "پیشرفت ثبت شد", "completed": progress.completed}


@router.get("/consultant/academy/my-progress")
async def get_my_progress(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(ConsultantProgress).where(ConsultantProgress.consultant_id == current_user.id)
    )
    records = result.scalars().all()
    completed = sum(1 for r in records if r.completed)
    return {
        "total_started": len(records),
        "total_completed": completed,
        "completion_rate": round(completed / max(1, len(records)) * 100, 1),
        "records": [
            {"content_id": str(r.content_id), "completed": r.completed,
             "watch_seconds": r.watch_seconds,
             "completed_at": r.completed_at.isoformat() if r.completed_at else None}
            for r in records
        ],
    }


# ─── Admin: Academy Content Management ───────────────────────────────────────

@router.post("/admin/academy/contents", status_code=status.HTTP_201_CREATED)
async def create_content(
    body: AcademyContentCreate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    content = AcademyContent(**body.model_dump())
    db.add(content)
    await db.flush()
    await db.refresh(content)
    return {"id": str(content.id), "title": content.title}


@router.post("/admin/academy/contents/{content_id}/publish")
async def publish_content(
    content_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(AcademyContent).where(AcademyContent.id == content_id))
    content = result.scalar_one_or_none()
    if not content:
        raise HTTPException(status_code=404, detail="محتوا یافت نشد")
    content.is_published = True
    content.published_at = datetime.now(timezone.utc)
    await db.flush()
    return {"message": "منتشر شد", "published_at": content.published_at.isoformat()}


# ─── Wallet & Withdraw ────────────────────────────────────────────────────────

@router.get("/consultant/wallet")
async def get_consultant_wallet(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Wallet).where(Wallet.user_id == current_user.id))
    wallet = result.scalar_one_or_none()
    balance = wallet.balance if wallet else 0

    # pending withdrawals
    pending = (await db.execute(
        select(func.sum(WithdrawRequest.amount)).where(
            WithdrawRequest.consultant_id == current_user.id,
            WithdrawRequest.status == WithdrawStatus.PENDING,
        )
    )).scalar_one() or 0

    return {"balance": balance, "pending_withdraw": pending, "available": balance}


@router.get("/consultant/wallet/transactions")
async def get_consultant_transactions(
    limit: int = Query(50, ge=1, le=200),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    wallet_result = await db.execute(select(Wallet).where(Wallet.user_id == current_user.id))
    wallet = wallet_result.scalar_one_or_none()
    if not wallet:
        return {"transactions": [], "total": 0}

    result = await db.execute(
        select(WalletTransaction)
        .where(WalletTransaction.wallet_id == wallet.id)
        .order_by(WalletTransaction.created_at.desc())
        .limit(limit)
    )
    txs = result.scalars().all()
    return {
        "transactions": [
            {"id": str(t.id), "amount": t.amount, "type": t.type.value,
             "description": t.description, "created_at": t.created_at.isoformat()}
            for t in txs
        ],
        "total": len(txs),
    }


@router.post("/consultant/wallet/withdraw", status_code=status.HTTP_201_CREATED)
async def request_withdraw(
    body: WithdrawCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    if body.amount < 100000:
        raise HTTPException(status_code=400, detail="حداقل مبلغ تسویه ۱۰۰,۰۰۰ ریال است")

    wallet_result = await db.execute(select(Wallet).where(Wallet.user_id == current_user.id))
    wallet = wallet_result.scalar_one_or_none()
    if not wallet or wallet.balance < body.amount:
        raise HTTPException(status_code=400, detail="موجودی کافی نیست")

    # کسر از موجودی
    wallet.balance -= body.amount

    req = WithdrawRequest(
        consultant_id=current_user.id,
        amount=body.amount,
        sheba_number=body.sheba_number,
    )
    db.add(req)
    await db.flush()
    await db.refresh(req)

    # اطلاع‌رسانی به ادمین
    await manager.broadcast_to_room("admin:finance", {
        "type": "new_withdraw_request",
        "request_id": str(req.id),
        "consultant_id": str(current_user.id),
        "amount": body.amount,
    })

    return {"id": str(req.id), "status": req.status, "amount": req.amount}


@router.get("/consultant/wallet/withdrawals")
async def get_my_withdrawals(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(WithdrawRequest)
        .where(WithdrawRequest.consultant_id == current_user.id)
        .order_by(WithdrawRequest.created_at.desc())
    )
    reqs = result.scalars().all()
    return {
        "withdrawals": [
            {"id": str(r.id), "amount": r.amount, "status": r.status,
             "sheba_number": r.sheba_number[:8] + "****",
             "created_at": r.created_at.isoformat(),
             "processed_at": r.processed_at.isoformat() if r.processed_at else None,
             "rejection_reason": r.rejection_reason}
            for r in reqs
        ]
    }


# ─── Admin: Withdraw Management ───────────────────────────────────────────────

@router.get("/admin/withdraw-requests")
async def get_withdraw_requests(
    req_status: Optional[WithdrawStatus] = Query(WithdrawStatus.PENDING, alias="status"),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(WithdrawRequest)
    if req_status:
        q = q.where(WithdrawRequest.status == req_status)
    result = await db.execute(q.order_by(WithdrawRequest.created_at.asc()))
    reqs = result.scalars().all()
    return {
        "requests": [
            {"id": str(r.id), "consultant_id": str(r.consultant_id),
             "amount": r.amount, "sheba_number": r.sheba_number,
             "status": r.status, "created_at": r.created_at.isoformat()}
            for r in reqs
        ],
        "total": len(reqs),
    }


@router.post("/admin/withdraw-requests/{request_id}/process")
async def process_withdraw(
    request_id: uuid.UUID,
    action: str = Query(..., regex="^(approve|reject)$"),
    rejection_reason: Optional[str] = None,
    bank_ref_id: Optional[str] = None,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(WithdrawRequest).where(WithdrawRequest.id == request_id))
    req = result.scalar_one_or_none()
    if not req:
        raise HTTPException(status_code=404, detail="درخواست یافت نشد")
    if req.status != WithdrawStatus.PENDING:
        raise HTTPException(status_code=400, detail="این درخواست قبلاً پردازش شده است")

    now = datetime.now(timezone.utc)
    req.processed_by = current_user.id
    req.processed_at = now

    if action == "approve":
        req.status = WithdrawStatus.COMPLETED
        req.bank_ref_id = bank_ref_id
    else:
        req.status = WithdrawStatus.REJECTED
        req.rejection_reason = rejection_reason
        # برگرداندن موجودی
        wallet_result = await db.execute(select(Wallet).where(Wallet.user_id == req.consultant_id))
        wallet = wallet_result.scalar_one_or_none()
        if wallet:
            wallet.balance += req.amount

    await db.flush()

    # اطلاع‌رسانی به مشاور
    notif_svc = UserNotificationService(db)
    status_text = "تأیید" if action == "approve" else "رد"
    await notif_svc.send_system(
        req.consultant_id,
        title=f"درخواست تسویه {status_text} شد",
        body=f"درخواست تسویه {req.amount:,} ریال {status_text} شد." + (f" دلیل: {rejection_reason}" if rejection_reason else ""),
        data={"request_id": str(req.id), "action": action},
    )

    return {"message": f"درخواست {status_text} شد", "status": req.status}
