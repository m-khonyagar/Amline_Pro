import uuid
from datetime import datetime, timezone
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user, get_current_admin
from app.models.user import User
from app.models.support import SupportTicket, TicketMessage, TicketPriority, TicketStatus
from app.services.user_notification import UserNotificationService
from app.websocket.manager import manager

router = APIRouter(tags=["Support"])


class TicketCreate(BaseModel):
    title: str
    description: str
    category: str = "general"
    priority: TicketPriority = TicketPriority.MEDIUM


class MessageCreate(BaseModel):
    message: str


# ─── User endpoints ───────────────────────────────────────────────────────────

@router.post("/tickets", status_code=status.HTTP_201_CREATED)
async def create_ticket(
    body: TicketCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    ticket = SupportTicket(
        user_id=current_user.id,
        title=body.title,
        description=body.description,
        category=body.category,
        priority=body.priority,
    )
    db.add(ticket)
    await db.flush()
    await db.refresh(ticket)

    # اطلاع‌رسانی real-time به ادمین‌ها
    await manager.broadcast_to_room("admin:support", {
        "type": "new_ticket",
        "ticket_id": str(ticket.id),
        "user_id": str(current_user.id),
        "priority": ticket.priority.value,
        "title": ticket.title,
    })

    return {"id": str(ticket.id), "status": ticket.status, "priority": ticket.priority}


@router.get("/tickets")
async def get_my_tickets(
    ticket_status: Optional[TicketStatus] = Query(None, alias="status"),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=50),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    q = select(SupportTicket).where(SupportTicket.user_id == current_user.id)
    if ticket_status:
        q = q.where(SupportTicket.status == ticket_status)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(SupportTicket.created_at.desc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    tickets = result.scalars().all()

    return {
        "tickets": [
            {"id": str(t.id), "title": t.title, "category": t.category,
             "priority": t.priority, "status": t.status,
             "created_at": t.created_at.isoformat()}
            for t in tickets
        ],
        "total": total, "page": page,
    }


@router.get("/tickets/{ticket_id}")
async def get_ticket_detail(
    ticket_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket or ticket.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="تیکت یافت نشد")

    msgs_result = await db.execute(
        select(TicketMessage).where(TicketMessage.ticket_id == ticket_id)
        .order_by(TicketMessage.created_at.asc())
    )
    messages = msgs_result.scalars().all()

    return {
        "ticket": {"id": str(ticket.id), "title": ticket.title, "description": ticket.description,
                   "category": ticket.category, "priority": ticket.priority, "status": ticket.status,
                   "created_at": ticket.created_at.isoformat(),
                   "resolved_at": ticket.resolved_at.isoformat() if ticket.resolved_at else None},
        "messages": [
            {"id": str(m.id), "message": m.message, "is_staff": m.is_staff,
             "user_id": str(m.user_id), "created_at": m.created_at.isoformat()}
            for m in messages
        ],
    }


@router.post("/tickets/{ticket_id}/messages")
async def add_message(
    ticket_id: uuid.UUID,
    body: MessageCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket or ticket.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="تیکت یافت نشد")
    if ticket.status == TicketStatus.CLOSED:
        raise HTTPException(status_code=400, detail="تیکت بسته شده است")

    msg = TicketMessage(ticket_id=ticket_id, user_id=current_user.id, message=body.message, is_staff=False)
    db.add(msg)
    ticket.status = TicketStatus.IN_PROGRESS
    await db.flush()
    return {"message": "پیام ارسال شد", "id": str(msg.id)}


@router.post("/tickets/{ticket_id}/close")
async def close_ticket(
    ticket_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket or ticket.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="تیکت یافت نشد")
    ticket.status = TicketStatus.CLOSED
    ticket.resolved_at = datetime.now(timezone.utc)
    await db.flush()
    return {"message": "تیکت بسته شد"}


# ─── Admin endpoints ──────────────────────────────────────────────────────────

@router.get("/admin/tickets")
async def admin_list_tickets(
    ticket_status: Optional[TicketStatus] = Query(None, alias="status"),
    priority: Optional[TicketPriority] = None,
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    q = select(SupportTicket)
    if ticket_status:
        q = q.where(SupportTicket.status == ticket_status)
    if priority:
        q = q.where(SupportTicket.priority == priority)

    total = (await db.execute(select(func.count()).select_from(q.subquery()))).scalar_one()
    q = q.order_by(SupportTicket.priority.desc(), SupportTicket.created_at.asc()).offset((page - 1) * limit).limit(limit)
    result = await db.execute(q)
    tickets = result.scalars().all()

    return {
        "tickets": [
            {"id": str(t.id), "title": t.title, "user_id": str(t.user_id),
             "category": t.category, "priority": t.priority, "status": t.status,
             "created_at": t.created_at.isoformat()}
            for t in tickets
        ],
        "total": total,
    }


@router.post("/admin/tickets/{ticket_id}/reply")
async def admin_reply(
    ticket_id: uuid.UUID,
    body: MessageCreate,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="تیکت یافت نشد")

    msg = TicketMessage(ticket_id=ticket_id, user_id=current_user.id, message=body.message, is_staff=True)
    db.add(msg)
    ticket.status = TicketStatus.WAITING_CUSTOMER
    ticket.assigned_to = current_user.id
    await db.flush()

    # اطلاع‌رسانی به کاربر
    notif_svc = UserNotificationService(db)
    await notif_svc.send_ticket_response(ticket.user_id, ticket_id)

    return {"message": "پاسخ ارسال شد"}


@router.post("/admin/tickets/{ticket_id}/resolve")
async def admin_resolve(
    ticket_id: uuid.UUID,
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(SupportTicket).where(SupportTicket.id == ticket_id))
    ticket = result.scalar_one_or_none()
    if not ticket:
        raise HTTPException(status_code=404, detail="تیکت یافت نشد")
    ticket.status = TicketStatus.RESOLVED
    ticket.resolved_at = datetime.now(timezone.utc)
    await db.flush()
    return {"message": "تیکت حل شد", "resolved_at": ticket.resolved_at.isoformat()}
