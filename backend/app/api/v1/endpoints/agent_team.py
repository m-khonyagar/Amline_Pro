import uuid
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, or_, func
from pydantic import BaseModel, field_validator

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.models.agent_collaboration import (
    AgentCollaboration, AgentTeam, TeamMember, AgentQuota,
    CollaborationType, CollaborationStatus, ListingVisibility,
)
from app.services.user_notification import UserNotificationService

router = APIRouter(tags=["Agent Team & Collaboration"])


# ─── Agent listings (برای همکاری روی آگهی) ────────────────────────────────────


@router.get("/agent/listings")
async def agent_my_listings(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """فهرست آگهی‌های مشاور از املاک ثبت‌شده"""
    from app.services.property_service import PropertyService

    service = PropertyService(db)
    props = await service.list_my_properties(current_user.id)
    return {
        "listings": [
            {
                "id": str(p.id),
                "address": p.address,
                "property_type": p.property_type,
                "status": p.status,
                "area": p.area,
                "rooms": p.rooms,
                "rent_price": p.rent_price,
                "deposit_price": p.deposit_price,
                "sale_price": p.sale_price,
                "main_image": p.main_image,
                "city": p.city,
                "district": p.district,
            }
            for p in props
        ]
    }


# ─── Schemas ──────────────────────────────────────────────────────────────────

class TeamCreate(BaseModel):
    name: str
    description: Optional[str] = None
    listing_quota: int = 50
    requirement_quota: int = 100


class TeamUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    listing_quota: Optional[int] = None
    requirement_quota: Optional[int] = None


class CollaborationCreate(BaseModel):
    collaborator_id: uuid.UUID
    collaboration_type: CollaborationType
    item_id: str
    owner_share: int = 50
    can_edit: bool = False
    can_see_client: bool = False
    message: Optional[str] = None

    @field_validator("owner_share")
    @classmethod
    def validate_share(cls, v: int) -> int:
        if not 0 <= v <= 100:
            raise ValueError("سهم باید بین 0 تا 100 باشد")
        return v


# ─── Teams ────────────────────────────────────────────────────────────────────

@router.post("/agent/teams", status_code=status.HTTP_201_CREATED)
async def create_team(
    body: TeamCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    team = AgentTeam(
        name=body.name,
        leader_id=current_user.id,
        description=body.description,
        monthly_listing_quota=body.listing_quota,
        monthly_requirement_quota=body.requirement_quota,
    )
    db.add(team)
    await db.flush()

    # leader رو به عنوان اولین عضو اضافه کن
    db.add(TeamMember(team_id=team.id, user_id=current_user.id, role="leader"))
    await db.flush()
    await db.refresh(team)
    return {"id": str(team.id), "name": team.name, "listing_quota": team.monthly_listing_quota}


@router.get("/agent/teams/my")
async def get_my_teams(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AgentTeam)
        .join(TeamMember, AgentTeam.id == TeamMember.team_id)
        .where(and_(TeamMember.user_id == current_user.id, TeamMember.is_active == True))
    )
    teams = result.scalars().all()
    return {"teams": [
        {"id": str(t.id), "name": t.name, "leader_id": str(t.leader_id),
         "listing_quota": t.monthly_listing_quota, "is_active": t.is_active}
        for t in teams
    ]}


@router.get("/agent/teams/{team_id}")
async def get_team(
    team_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(AgentTeam).where(AgentTeam.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(status_code=404, detail="تیم یافت نشد")
    return {
        "id": str(team.id), "name": team.name, "description": team.description,
        "leader_id": str(team.leader_id), "is_active": team.is_active,
        "listing_quota": team.monthly_listing_quota,
        "requirement_quota": team.monthly_requirement_quota,
    }


@router.put("/agent/teams/{team_id}")
async def update_team(
    team_id: uuid.UUID,
    body: TeamUpdate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(AgentTeam).where(AgentTeam.id == team_id))
    team = result.scalar_one_or_none()
    if not team or team.leader_id != current_user.id:
        raise HTTPException(status_code=403, detail="فقط رهبر تیم می‌تواند ویرایش کند")

    if body.name is not None:
        team.name = body.name
    if body.description is not None:
        team.description = body.description
    if body.listing_quota is not None:
        team.monthly_listing_quota = body.listing_quota
    if body.requirement_quota is not None:
        team.monthly_requirement_quota = body.requirement_quota

    await db.flush()
    return {"message": "تیم به‌روزرسانی شد"}


@router.post("/agent/teams/{team_id}/members")
async def add_team_member(
    team_id: uuid.UUID,
    user_id: uuid.UUID,
    role: str = Query("member", regex="^(admin|member|viewer)$"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(AgentTeam).where(AgentTeam.id == team_id))
    team = result.scalar_one_or_none()
    if not team or team.leader_id != current_user.id:
        raise HTTPException(status_code=403, detail="فقط رهبر تیم می‌تواند عضو اضافه کند")

    existing = await db.execute(
        select(TeamMember).where(and_(TeamMember.team_id == team_id, TeamMember.user_id == user_id))
    )
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="این کاربر قبلاً عضو تیم است")

    member = TeamMember(team_id=team_id, user_id=user_id, role=role)
    db.add(member)
    await db.flush()

    # اطلاع‌رسانی
    notif_svc = UserNotificationService(db)
    await notif_svc.send_system(user_id, title="به تیم دعوت شدید",
                                body=f"شما به تیم «{team.name}» اضافه شدید.",
                                data={"team_id": str(team_id)})
    return {"message": "عضو اضافه شد", "role": role}


@router.get("/agent/teams/{team_id}/members")
async def get_team_members(
    team_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(TeamMember, User)
        .join(User, TeamMember.user_id == User.id)
        .where(and_(TeamMember.team_id == team_id, TeamMember.is_active == True))
        .order_by(TeamMember.joined_at)
    )
    rows = result.all()
    return {"members": [
        {"id": str(row.TeamMember.id), "user_id": str(row.User.id),
         "full_name": row.User.full_name, "mobile": row.User.mobile,
         "role": row.TeamMember.role, "joined_at": row.TeamMember.joined_at.isoformat()}
        for row in rows
    ], "total": len(rows)}


@router.delete("/agent/teams/{team_id}/members/{user_id}")
async def remove_team_member(
    team_id: uuid.UUID,
    user_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(AgentTeam).where(AgentTeam.id == team_id))
    team = result.scalar_one_or_none()
    if not team or team.leader_id != current_user.id:
        raise HTTPException(status_code=403, detail="فقط رهبر تیم می‌تواند عضو حذف کند")
    if user_id == current_user.id:
        raise HTTPException(status_code=400, detail="رهبر تیم نمی‌تواند خود را حذف کند")

    result = await db.execute(
        select(TeamMember).where(and_(TeamMember.team_id == team_id, TeamMember.user_id == user_id))
    )
    member = result.scalar_one_or_none()
    if not member:
        raise HTTPException(status_code=404, detail="عضو یافت نشد")
    member.is_active = False
    await db.flush()
    return {"message": "عضو از تیم حذف شد"}


# ─── Quota ────────────────────────────────────────────────────────────────────

@router.get("/agent/quota")
async def get_my_quota(
    year: int = Query(...),
    month: int = Query(..., ge=1, le=12),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(AgentQuota).where(and_(
            AgentQuota.user_id == current_user.id,
            AgentQuota.year == year,
            AgentQuota.month == month,
        ))
    )
    quota = result.scalar_one_or_none()

    if not quota:
        # سهمیه پیش‌فرض از تیم
        team_result = await db.execute(
            select(AgentTeam)
            .join(TeamMember, AgentTeam.id == TeamMember.team_id)
            .where(and_(TeamMember.user_id == current_user.id, TeamMember.is_active == True))
            .limit(1)
        )
        team = team_result.scalar_one_or_none()
        listing_q = team.monthly_listing_quota if team else 50
        req_q = team.monthly_requirement_quota if team else 100
        return {
            "user_id": str(current_user.id), "year": year, "month": month,
            "listing_quota": listing_q, "listing_used": 0, "listing_remaining": listing_q,
            "requirement_quota": req_q, "requirement_used": 0, "requirement_remaining": req_q,
            "source": "team_default",
        }

    return {
        "user_id": str(current_user.id), "year": year, "month": month,
        "listing_quota": quota.listing_quota, "listing_used": quota.listing_used,
        "listing_remaining": quota.listing_remaining,
        "requirement_quota": quota.requirement_quota, "requirement_used": quota.requirement_used,
        "requirement_remaining": quota.requirement_remaining,
        "source": "custom",
    }


@router.patch("/agent/teams/{team_id}/quota")
async def update_team_quota(
    team_id: uuid.UUID,
    listing_quota: Optional[int] = Query(None, ge=0),
    requirement_quota: Optional[int] = Query(None, ge=0),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(AgentTeam).where(AgentTeam.id == team_id))
    team = result.scalar_one_or_none()
    if not team or team.leader_id != current_user.id:
        raise HTTPException(status_code=403, detail="فقط رهبر تیم می‌تواند سهمیه را تغییر دهد")

    if listing_quota is not None:
        team.monthly_listing_quota = listing_quota
    if requirement_quota is not None:
        team.monthly_requirement_quota = requirement_quota
    await db.flush()
    return {"message": "سهمیه به‌روزرسانی شد",
            "listing_quota": team.monthly_listing_quota,
            "requirement_quota": team.monthly_requirement_quota}


# ─── Collaborations ───────────────────────────────────────────────────────────

@router.post("/agent/collaborations", status_code=status.HTTP_201_CREATED)
async def create_collaboration(
    body: CollaborationCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    # در production این validation فعال می‌شود
    # if body.collaborator_id == current_user.id:
    #     raise HTTPException(status_code=400, detail="نمی‌توانید با خودتان همکاری کنید")
    collab = AgentCollaboration(
        owner_agent_id=current_user.id,
        collaborator_agent_id=body.collaborator_id,
        collaboration_type=body.collaboration_type,
        item_id=body.item_id,
        owner_share_percent=body.owner_share,
        collaborator_share_percent=100 - body.owner_share,
        can_edit=body.can_edit,
        can_see_client=body.can_see_client,
        message=body.message,
    )
    db.add(collab)
    await db.flush()
    await db.refresh(collab)

    # اطلاع‌رسانی به همکار
    notif_svc = UserNotificationService(db)
    await notif_svc.send_system(
        body.collaborator_id,
        title="درخواست همکاری جدید",
        body=f"یک مشاور درخواست همکاری در {body.collaboration_type.value} ارسال کرد.",
        data={"collaboration_id": str(collab.id), "type": body.collaboration_type.value},
    )
    return {"id": str(collab.id), "status": collab.status,
            "owner_share": collab.owner_share_percent,
            "collaborator_share": collab.collaborator_share_percent}


@router.get("/agent/collaborations")
async def get_my_collaborations(
    collab_status: Optional[CollaborationStatus] = Query(None, alias="status"),
    collab_type: Optional[CollaborationType] = Query(None, alias="type"),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(AgentCollaboration).where(
        or_(
            AgentCollaboration.owner_agent_id == current_user.id,
            AgentCollaboration.collaborator_agent_id == current_user.id,
        )
    )
    if collab_status:
        q = q.where(AgentCollaboration.status == collab_status)
    if collab_type:
        q = q.where(AgentCollaboration.collaboration_type == collab_type)

    result = await db.execute(q.order_by(AgentCollaboration.created_at.desc()))
    collabs = result.scalars().all()
    return {"collaborations": [
        {"id": str(c.id), "owner_agent_id": str(c.owner_agent_id),
         "collaborator_agent_id": str(c.collaborator_agent_id),
         "type": c.collaboration_type, "item_id": c.item_id,
         "status": c.status, "owner_share": c.owner_share_percent,
         "collaborator_share": c.collaborator_share_percent,
         "can_edit": c.can_edit, "can_see_client": c.can_see_client,
         "accepted_at": c.accepted_at.isoformat() if c.accepted_at else None}
        for c in collabs
    ], "total": len(collabs)}


@router.patch("/agent/collaborations/{collab_id}/accept")
async def accept_collaboration(
    collab_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(AgentCollaboration).where(AgentCollaboration.id == collab_id))
    collab = result.scalar_one_or_none()
    if not collab or collab.collaborator_agent_id != current_user.id:
        raise HTTPException(status_code=403, detail="دسترسی مجاز نیست")
    if collab.status != CollaborationStatus.PENDING:
        raise HTTPException(status_code=400, detail="این درخواست قبلاً پردازش شده است")

    collab.status = CollaborationStatus.ACTIVE
    collab.accepted_at = datetime.now(timezone.utc)
    await db.flush()

    # اطلاع‌رسانی به مالک
    notif_svc = UserNotificationService(db)
    await notif_svc.send_system(
        collab.owner_agent_id,
        title="درخواست همکاری پذیرفته شد",
        body="مشاور همکاری شما را پذیرفت.",
        data={"collaboration_id": str(collab_id)},
    )
    return {"message": "همکاری آغاز شد", "status": collab.status}


@router.patch("/agent/collaborations/{collab_id}/reject")
async def reject_collaboration(
    collab_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(AgentCollaboration).where(AgentCollaboration.id == collab_id))
    collab = result.scalar_one_or_none()
    if not collab or collab.collaborator_agent_id != current_user.id:
        raise HTTPException(status_code=403, detail="دسترسی مجاز نیست")
    if collab.status != CollaborationStatus.PENDING:
        raise HTTPException(status_code=400, detail="این درخواست قبلاً پردازش شده است")

    collab.status = CollaborationStatus.REJECTED
    await db.flush()
    return {"message": "درخواست رد شد"}


@router.get("/agent/collaborations/shared-with-me")
async def get_shared_with_me(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    """آیتم‌های به اشتراک گذاشته شده با من"""
    result = await db.execute(
        select(AgentCollaboration).where(and_(
            AgentCollaboration.collaborator_agent_id == current_user.id,
            AgentCollaboration.status == CollaborationStatus.ACTIVE,
        ))
    )
    collabs = result.scalars().all()
    return {
        "shared_items": [
            {
                "collaboration_id": str(c.id),
                "item_id": c.item_id,
                "type": c.collaboration_type,
                "owner_agent_id": str(c.owner_agent_id),
                "my_share": c.collaborator_share_percent,
                "owner_share": c.owner_share_percent,
                "can_edit": c.can_edit,
                "can_see_client": c.can_see_client,
                "accepted_at": c.accepted_at.isoformat() if c.accepted_at else None,
            }
            for c in collabs
        ],
        "total": len(collabs),
    }


@router.patch("/agent/collaborations/{collab_id}/complete")
async def complete_collaboration(
    collab_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(AgentCollaboration).where(AgentCollaboration.id == collab_id))
    collab = result.scalar_one_or_none()
    if not collab or collab.owner_agent_id != current_user.id:
        raise HTTPException(status_code=403, detail="فقط مالک می‌تواند همکاری را تکمیل کند")
    if collab.status != CollaborationStatus.ACTIVE:
        raise HTTPException(status_code=400, detail="همکاری فعال نیست")

    collab.status = CollaborationStatus.COMPLETED
    collab.completed_at = datetime.now(timezone.utc)
    await db.flush()
    return {"message": "همکاری تکمیل شد"}
