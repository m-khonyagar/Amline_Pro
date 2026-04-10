import uuid
from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from pydantic import BaseModel

from app.core.database import get_db
from app.core.deps import get_current_active_user
from app.models.user import User
from app.collaboration.document import Document, DocumentPermission
from app.collaboration.chat import Chat, ChatMember, ChatMessage, ChatType, MessageReaction
from app.websocket.manager import manager

router = APIRouter(tags=["Collaboration"])


# ─── Schemas ──────────────────────────────────────────────────────────────────

class DocumentCreate(BaseModel):
    title: str
    doc_type: str = "text"
    is_public: bool = False


class DocumentShareRequest(BaseModel):
    user_id: uuid.UUID
    permission: str = "edit"  # view | edit | admin


class ChatCreate(BaseModel):
    name: Optional[str] = None
    type: ChatType = ChatType.GROUP
    member_ids: List[uuid.UUID] = []
    description: Optional[str] = None
    is_public: bool = False


class MessageOut(BaseModel):
    id: uuid.UUID
    sender_id: uuid.UUID
    content: str
    message_type: str
    created_at: datetime
    is_edited: bool
    reply_to_id: Optional[uuid.UUID] = None

    model_config = {"from_attributes": True}


# ─── Documents ────────────────────────────────────────────────────────────────

@router.post("/documents", status_code=status.HTTP_201_CREATED)
async def create_document(
    body: DocumentCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    doc = Document(
        title=body.title,
        owner_id=current_user.id,
        doc_type=body.doc_type,
        is_public=body.is_public,
    )
    db.add(doc)
    await db.flush()
    await db.refresh(doc)
    return {"id": str(doc.id), "title": doc.title, "version": doc.version, "doc_type": doc.doc_type}


@router.get("/documents")
async def list_documents(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    # اسناد خودم + اسنادی که دسترسی دارم
    owned = await db.execute(select(Document).where(Document.owner_id == current_user.id))
    shared_perms = await db.execute(
        select(DocumentPermission).where(DocumentPermission.user_id == current_user.id)
    )
    shared_ids = [p.document_id for p in shared_perms.scalars().all()]
    shared_docs = []
    if shared_ids:
        r = await db.execute(select(Document).where(Document.id.in_(shared_ids)))
        shared_docs = list(r.scalars().all())

    all_docs = list(owned.scalars().all()) + shared_docs
    return {"documents": [{"id": str(d.id), "title": d.title, "version": d.version, "owner_id": str(d.owner_id)} for d in all_docs]}


@router.get("/documents/{doc_id}")
async def get_document(
    doc_id: uuid.UUID,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=404, detail="سند یافت نشد")

    # بررسی دسترسی
    if doc.owner_id != current_user.id and not doc.is_public:
        perm = await db.execute(
            select(DocumentPermission).where(
                and_(DocumentPermission.document_id == doc_id, DocumentPermission.user_id == current_user.id)
            )
        )
        if not perm.scalar_one_or_none():
            raise HTTPException(status_code=403, detail="دسترسی مجاز نیست")

    online_users = manager.get_room_users(f"doc:{doc_id}")
    return {
        "id": str(doc.id), "title": doc.title, "content": doc.content,
        "version": doc.version, "doc_type": doc.doc_type,
        "online_users": online_users,
    }


@router.post("/documents/{doc_id}/share")
async def share_document(
    doc_id: uuid.UUID,
    body: DocumentShareRequest,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Document).where(Document.id == doc_id))
    doc = result.scalar_one_or_none()
    if not doc or doc.owner_id != current_user.id:
        raise HTTPException(status_code=403, detail="فقط مالک می‌تواند اشتراک‌گذاری کند")

    # upsert permission
    existing = await db.execute(
        select(DocumentPermission).where(
            and_(DocumentPermission.document_id == doc_id, DocumentPermission.user_id == body.user_id)
        )
    )
    perm = existing.scalar_one_or_none()
    if perm:
        perm.permission = body.permission
    else:
        perm = DocumentPermission(document_id=doc_id, user_id=body.user_id, permission=body.permission)
        db.add(perm)
    await db.flush()

    # اطلاع‌رسانی real-time
    await manager.send_to_user(str(body.user_id), {
        "type": "doc_shared",
        "doc_id": str(doc_id),
        "title": doc.title,
        "permission": body.permission,
    })
    return {"message": "اشتراک‌گذاری انجام شد", "permission": body.permission}


# ─── Chats ────────────────────────────────────────────────────────────────────

@router.post("/chats", status_code=status.HTTP_201_CREATED)
async def create_chat(
    body: ChatCreate,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    chat = Chat(
        name=body.name,
        type=body.type,
        owner_id=current_user.id,
        description=body.description,
        is_public=body.is_public,
        invite_link=Chat.generate_invite_link(),
    )
    db.add(chat)
    await db.flush()

    # اضافه کردن owner
    db.add(ChatMember(chat_id=chat.id, user_id=current_user.id, role="admin"))

    # اضافه کردن اعضا
    for mid in body.member_ids:
        if mid != current_user.id:
            db.add(ChatMember(chat_id=chat.id, user_id=mid, role="member"))

    await db.flush()
    await db.refresh(chat)
    return {
        "id": str(chat.id), "name": chat.name, "type": chat.type,
        "invite_link": chat.invite_link, "member_count": len(body.member_ids) + 1,
    }


@router.get("/chats")
async def list_chats(
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Chat).join(ChatMember, Chat.id == ChatMember.chat_id)
        .where(ChatMember.user_id == current_user.id)
    )
    chats = result.scalars().all()
    return {"chats": [{"id": str(c.id), "name": c.name, "type": c.type} for c in chats]}


@router.get("/chats/{chat_id}/messages")
async def get_messages(
    chat_id: uuid.UUID,
    limit: int = Query(50, ge=1, le=200),
    before_id: Optional[uuid.UUID] = None,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    # بررسی عضویت
    member = await db.execute(
        select(ChatMember).where(and_(ChatMember.chat_id == chat_id, ChatMember.user_id == current_user.id))
    )
    if not member.scalar_one_or_none():
        raise HTTPException(status_code=403, detail="عضو این چت نیستید")

    query = select(ChatMessage).where(
        and_(ChatMessage.chat_id == chat_id, ChatMessage.is_deleted == False)
    )
    if before_id:
        sub = await db.execute(select(ChatMessage.created_at).where(ChatMessage.id == before_id))
        ts = sub.scalar_one_or_none()
        if ts:
            query = query.where(ChatMessage.created_at < ts)

    query = query.order_by(ChatMessage.created_at.desc()).limit(limit)
    result = await db.execute(query)
    msgs = list(reversed(result.scalars().all()))

    return {"messages": [
        {"id": str(m.id), "sender_id": str(m.sender_id), "content": m.content,
         "message_type": m.message_type, "created_at": m.created_at.isoformat(),
         "is_edited": m.is_edited, "reply_to_id": str(m.reply_to_id) if m.reply_to_id else None}
        for m in msgs
    ]}


@router.post("/chats/{chat_id}/join")
async def join_chat_by_link(
    chat_id: uuid.UUID,
    invite_link: str,
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Chat).where(and_(Chat.id == chat_id, Chat.invite_link == invite_link))
    )
    chat = result.scalar_one_or_none()
    if not chat:
        raise HTTPException(status_code=404, detail="لینک دعوت نامعتبر است")

    existing = await db.execute(
        select(ChatMember).where(and_(ChatMember.chat_id == chat_id, ChatMember.user_id == current_user.id))
    )
    if existing.scalar_one_or_none():
        return {"message": "قبلاً عضو هستید"}

    db.add(ChatMember(chat_id=chat_id, user_id=current_user.id, role="member"))
    await db.flush()

    await manager.broadcast_to_room(f"chat:{chat_id}", {
        "type": "member_joined", "user_id": str(current_user.id)
    })
    return {"message": "به چت پیوستید", "chat_id": str(chat_id)}


@router.get("/ws/stats")
async def websocket_stats(current_user: User = Depends(get_current_active_user)):
    """آمار اتصالات WebSocket"""
    return {
        "total_connections": manager.total_connections,
        "active_rooms": len(manager.active_connections),
        "user_online": manager.is_user_online(str(current_user.id)),
    }
