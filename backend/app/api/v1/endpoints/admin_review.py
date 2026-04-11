import uuid
from datetime import datetime, timezone
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_admin
from app.models.user import User
from app.models.review_queue import ReviewQueue, ReviewType, ReviewStatus
from app.websocket.manager import manager

router = APIRouter(tags=["Admin Review"])


class ReviewActionRequest(BaseModel):
    notes: Optional[str] = None


class RejectRequest(BaseModel):
    reason: str


class ChangesRequest(BaseModel):
    changes: dict


@router.post("/queue/submit")
async def submit_for_review(
    item_id: str,
    item_type: ReviewType,
    current_user: User = Depends(get_current_admin),  # هر کاربر می‌تواند submit کند
    db: AsyncSession = Depends(get_db),
):
    """ارسال آیتم به صف بررسی"""
    item = ReviewQueue(
        item_id=item_id,
        item_type=item_type,
        submitted_by=current_user.id,
    )
    db.add(item)
    await db.flush()
    await db.refresh(item)
    return {"id": str(item.id), "status": item.status, "item_type": item.item_type}


@router.get("/queue")
async def get_review_queue(
    item_type: Optional[ReviewType] = None,
    review_status: Optional[ReviewStatus] = Query(ReviewStatus.PENDING, alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(ReviewQueue)
    if item_type:
        q = q.where(ReviewQueue.item_type == item_type)
    if review_status:
        q = q.where(ReviewQueue.status == review_status)

    # total count
    count_q = select(func.count()).select_from(q.subquery())
    total = (await db.execute(count_q)).scalar_one()

    q = q.order_by(ReviewQueue.submitted_at.asc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    items = result.scalars().all()

    return {
        "items": [
            {
                "id": str(i.id),
                "item_id": i.item_id,
                "item_type": i.item_type.value if hasattr(i.item_type, "value") else str(i.item_type),
                "status": i.status.value if hasattr(i.status, "value") else str(i.status),
                "submitted_by": str(i.submitted_by),
                "submitted_at": i.submitted_at.isoformat(),
                "reviewed_by": str(i.reviewed_by) if i.reviewed_by else None,
            }
            for i in items
        ],
        "total": total,
        "page": page,
        "pages": (total + limit - 1) // limit,
    }


@router.get("/queue/{item_id}")
async def get_review_item(
    item_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(ReviewQueue).where(ReviewQueue.id == item_id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="آیتم یافت نشد")
    return {
        "id": str(item.id), "item_id": item.item_id, "item_type": item.item_type,
        "status": item.status, "submitted_by": str(item.submitted_by),
        "submitted_at": item.submitted_at.isoformat(),
        "reviewed_by": str(item.reviewed_by) if item.reviewed_by else None,
        "reviewed_at": item.reviewed_at.isoformat() if item.reviewed_at else None,
        "review_notes": item.review_notes,
        "requested_changes": item.requested_changes,
    }


async def _update_review(db, item_id: uuid.UUID, reviewer_id: uuid.UUID, new_status: ReviewStatus, notes=None, changes=None):
    result = await db.execute(select(ReviewQueue).where(ReviewQueue.id == item_id))
    item = result.scalar_one_or_none()
    if not item:
        raise HTTPException(status_code=404, detail="آیتم یافت نشد")
    if item.status != ReviewStatus.PENDING:
        raise HTTPException(status_code=400, detail="این آیتم قبلاً بررسی شده است")

    item.status = new_status
    item.reviewed_by = reviewer_id
    item.reviewed_at = datetime.now(timezone.utc)
    item.review_notes = notes
    if changes:
        item.requested_changes = changes
    await db.flush()

    # اطلاع‌رسانی real-time به submitter
    await manager.send_to_user(str(item.submitted_by), {
        "type": "review_update",
        "item_id": item.item_id,
        "item_type": item.item_type,
        "status": new_status.value,
        "notes": notes,
    })
    return item


@router.post("/queue/{item_id}/approve")
async def approve_item(
    item_id: uuid.UUID,
    body: ReviewActionRequest = ReviewActionRequest(),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    item = await _update_review(db, item_id, current_user.id, ReviewStatus.APPROVED, body.notes)
    return {"id": str(item.id), "status": item.status, "reviewed_at": item.reviewed_at.isoformat()}


@router.post("/queue/{item_id}/reject")
async def reject_item(
    item_id: uuid.UUID,
    body: RejectRequest,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    item = await _update_review(db, item_id, current_user.id, ReviewStatus.REJECTED, body.reason)
    return {"id": str(item.id), "status": item.status}


@router.post("/queue/{item_id}/request-changes")
async def request_changes(
    item_id: uuid.UUID,
    body: ChangesRequest,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    item = await _update_review(db, item_id, current_user.id, ReviewStatus.NEEDS_CHANGES, changes=body.changes)
    return {"id": str(item.id), "status": item.status, "requested_changes": item.requested_changes}


@router.get("/statistics")
async def get_review_statistics(
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    stats = {}
    for rtype in ReviewType:
        for rstatus in ReviewStatus:
            count = (await db.execute(
                select(func.count()).where(
                    and_(ReviewQueue.item_type == rtype, ReviewQueue.status == rstatus)
                )
            )).scalar_one()
            stats.setdefault(rtype.value, {})[rstatus.value] = count

    # میانگین زمان بررسی
    avg_q = select(
        func.avg(
            func.extract("epoch", ReviewQueue.reviewed_at - ReviewQueue.submitted_at) / 3600
        )
    ).where(ReviewQueue.reviewed_at != None)
    avg_hours = (await db.execute(avg_q)).scalar_one() or 0

    # نرخ تأیید
    total_reviewed = (await db.execute(
        select(func.count()).where(ReviewQueue.status != ReviewStatus.PENDING)
    )).scalar_one()
    total_approved = (await db.execute(
        select(func.count()).where(ReviewQueue.status == ReviewStatus.APPROVED)
    )).scalar_one()

    return {
        "by_type": stats,
        "avg_review_time_hours": round(avg_hours, 1),
        "approval_rate": round(total_approved / max(1, total_reviewed) * 100, 1),
        "total_pending": (await db.execute(
            select(func.count()).where(ReviewQueue.status == ReviewStatus.PENDING)
        )).scalar_one(),
    }
