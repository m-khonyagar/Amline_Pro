import uuid
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, field_validator

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.services.rating_service import RatingService
from app.services.user_notification import UserNotificationService

router = APIRouter(tags=["Ratings"])


class RatingCreate(BaseModel):
    contract_id: uuid.UUID
    reviewee_id: uuid.UUID
    communication: float = 5.0
    professionalism: float = 5.0
    expertise: float = 5.0
    timeliness: float = 5.0
    comment: Optional[str] = None

    @field_validator("communication", "professionalism", "expertise", "timeliness")
    @classmethod
    def validate_score(cls, v: float) -> float:
        if not 1.0 <= v <= 5.0:
            raise ValueError("امتیاز باید بین 1 تا 5 باشد")
        return round(v, 1)


@router.post("/ratings", status_code=201)
async def submit_rating(
    body: RatingCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = RatingService(db)
    rating = await service.submit_rating(
        contract_id=body.contract_id,
        reviewer_id=current_user.id,
        reviewee_id=body.reviewee_id,
        scores={
            "communication": body.communication,
            "professionalism": body.professionalism,
            "expertise": body.expertise,
            "timeliness": body.timeliness,
            "comment": body.comment,
        },
    )
    return {
        "id": str(rating.id),
        "overall_score": rating.overall_score,
        "message": "امتیاز با موفقیت ثبت شد",
    }


@router.get("/ratings/agent/{agent_id}")
async def get_agent_reviews(
    agent_id: uuid.UUID,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=50),
    db: AsyncSession = Depends(get_db),
):
    service = RatingService(db)
    return await service.get_agent_reviews(agent_id, page, limit)


@router.get("/ratings/my")
async def get_my_received_ratings(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    service = RatingService(db)
    return await service.get_agent_reviews(current_user.id)


@router.get("/notifications")
async def get_notifications(
    unread_only: bool = False,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select, func
    from app.models.notification import Notification

    q = select(Notification).where(Notification.user_id == current_user.id)
    if unread_only:
        q = q.where(Notification.is_read == False)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    unread_count = (await db.execute(
        select(func.count()).where(Notification.user_id == current_user.id, Notification.is_read == False)
    )).scalar_one()

    q = q.order_by(Notification.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    notifs = result.scalars().all()

    return {
        "notifications": [
            {"id": str(n.id), "type": n.type, "title": n.title, "body": n.body,
             "is_read": n.is_read, "data": n.data, "action_url": n.action_url,
             "created_at": n.created_at.isoformat()}
            for n in notifs
        ],
        "total": total,
        "unread_count": unread_count,
    }


@router.post("/notifications/read-all")
async def mark_all_read(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import update
    from app.models.notification import Notification
    await db.execute(
        update(Notification)
        .where(Notification.user_id == current_user.id, Notification.is_read == False)
        .values(is_read=True)
    )
    return {"message": "همه اعلان‌ها خوانده شدند"}


@router.post("/notifications/{notif_id}/read")
async def mark_read(
    notif_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    from sqlalchemy import select
    from app.models.notification import Notification
    result = await db.execute(
        select(Notification).where(Notification.id == notif_id, Notification.user_id == current_user.id)
    )
    notif = result.scalar_one_or_none()
    if notif:
        notif.is_read = True
        await db.flush()
    return {"message": "خوانده شد"}
