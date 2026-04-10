"""
WebSocket endpoints برای real-time collaboration
"""
import logging
from datetime import datetime, timezone
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Query, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from app.core.database import AsyncSessionLocal
from app.core.security import verify_token
from app.websocket.manager import manager
from app.collaboration.document import Document, DocumentOperation, Operation, apply_operation, transform
from app.collaboration.chat import Chat, ChatMember, ChatMessage

logger = logging.getLogger(__name__)
router = APIRouter(tags=["WebSocket"])


async def _get_user_from_token(token: str) -> str | None:
    """استخراج user_id از JWT token برای WebSocket"""
    try:
        payload = verify_token(token, token_type="access")
        return payload.get("sub")
    except Exception:
        return None


# ─── Document WebSocket ───────────────────────────────────────────────────────

@router.websocket("/ws/document/{doc_id}")
async def document_websocket(
    websocket: WebSocket,
    doc_id: str,
    token: str = Query(...),
):
    user_id = await _get_user_from_token(token)
    if not user_id:
        await websocket.close(code=4001, reason="Unauthorized")
        return

    await manager.connect(websocket, user_id, f"doc:{doc_id}")

    # اطلاع‌رسانی به دیگران
    await manager.broadcast_to_room(f"doc:{doc_id}", {
        "type": "user_joined",
        "user_id": user_id,
        "online_users": manager.get_room_users(f"doc:{doc_id}"),
    }, exclude=websocket)

    try:
        async with AsyncSessionLocal() as db:
            # ارسال محتوای فعلی سند به کاربر جدید
            result = await db.execute(select(Document).where(Document.id == doc_id))
            doc = result.scalar_one_or_none()
            if doc:
                await websocket.send_json({
                    "type": "doc_init",
                    "content": doc.content,
                    "version": doc.version,
                    "title": doc.title,
                })

        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type == "operation":
                async with AsyncSessionLocal() as db:
                    result = await db.execute(select(Document).where(Document.id == doc_id))
                    doc = result.scalar_one_or_none()
                    if not doc:
                        continue

                    op = Operation(
                        type=data.get("op_type", "insert"),
                        position=data.get("position", 0),
                        content=data.get("content", ""),
                        length=data.get("length", 0),
                        user_id=user_id,
                        timestamp=datetime.now(timezone.utc),
                        version=data.get("version", doc.version),
                    )

                    # اعمال operation
                    doc.content = apply_operation(doc.content, op)
                    doc.version += 1

                    # ذخیره operation
                    db_op = DocumentOperation(
                        document_id=doc.id,
                        operation_data=op.model_dump(mode="json"),
                        user_id=user_id,
                        sequence=doc.version,
                    )
                    db.add(db_op)
                    await db.commit()

                # broadcast به دیگران
                await manager.broadcast_to_room(f"doc:{doc_id}", {
                    "type": "operation",
                    "op_type": op.type,
                    "position": op.position,
                    "content": op.content,
                    "length": op.length,
                    "user_id": user_id,
                    "version": doc.version,
                }, exclude=websocket)

            elif msg_type == "cursor":
                await manager.broadcast_to_room(f"doc:{doc_id}", {
                    "type": "cursor",
                    "user_id": user_id,
                    "position": data.get("position", 0),
                }, exclude=websocket)

            elif msg_type == "ping":
                await websocket.send_json({"type": "pong"})

    except WebSocketDisconnect:
        manager.disconnect(websocket, user_id, f"doc:{doc_id}")
        await manager.broadcast_to_room(f"doc:{doc_id}", {
            "type": "user_left",
            "user_id": user_id,
            "online_users": manager.get_room_users(f"doc:{doc_id}"),
        })


# ─── Chat WebSocket ───────────────────────────────────────────────────────────

@router.websocket("/ws/chat/{chat_id}")
async def chat_websocket(
    websocket: WebSocket,
    chat_id: str,
    token: str = Query(...),
):
    user_id = await _get_user_from_token(token)
    if not user_id:
        await websocket.close(code=4001, reason="Unauthorized")
        return

    # بررسی عضویت در چت
    async with AsyncSessionLocal() as db:
        result = await db.execute(
            select(ChatMember).where(
                ChatMember.chat_id == chat_id,
                ChatMember.user_id == user_id,
            )
        )
        member = result.scalar_one_or_none()
        if not member:
            await websocket.close(code=4003, reason="Not a member")
            return

    room_id = f"chat:{chat_id}"
    await manager.connect(websocket, user_id, room_id)

    # اطلاع‌رسانی online status
    await manager.broadcast_to_room(room_id, {
        "type": "user_online",
        "user_id": user_id,
    }, exclude=websocket)

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type")

            if msg_type == "message":
                async with AsyncSessionLocal() as db:
                    msg = ChatMessage(
                        chat_id=chat_id,
                        sender_id=user_id,
                        content=data.get("content", ""),
                        message_type=data.get("message_type", "text"),
                        reply_to_id=data.get("reply_to_id"),
                        file_url=data.get("file_url"),
                    )
                    db.add(msg)
                    await db.flush()
                    await db.refresh(msg)
                    await db.commit()

                await manager.broadcast_to_room(room_id, {
                    "type": "message",
                    "id": str(msg.id),
                    "chat_id": chat_id,
                    "sender_id": user_id,
                    "content": msg.content,
                    "message_type": msg.message_type,
                    "reply_to_id": str(msg.reply_to_id) if msg.reply_to_id else None,
                    "created_at": msg.created_at.isoformat(),
                })

            elif msg_type == "typing":
                await manager.broadcast_to_room(room_id, {
                    "type": "typing",
                    "user_id": user_id,
                    "is_typing": data.get("is_typing", True),
                }, exclude=websocket)

            elif msg_type == "reaction":
                async with AsyncSessionLocal() as db:
                    from app.collaboration.chat import MessageReaction
                    reaction = MessageReaction(
                        message_id=data.get("message_id"),
                        user_id=user_id,
                        emoji=data.get("emoji", "👍"),
                    )
                    db.add(reaction)
                    try:
                        await db.commit()
                        await manager.broadcast_to_room(room_id, {
                            "type": "reaction",
                            "message_id": data.get("message_id"),
                            "user_id": user_id,
                            "emoji": data.get("emoji"),
                        })
                    except Exception:
                        await db.rollback()

            elif msg_type == "read":
                async with AsyncSessionLocal() as db:
                    from app.collaboration.chat import MessageReadReceipt
                    receipt = MessageReadReceipt(
                        message_id=data.get("message_id"),
                        user_id=user_id,
                    )
                    db.add(receipt)
                    try:
                        await db.commit()
                    except Exception:
                        await db.rollback()

            elif msg_type == "ping":
                await websocket.send_json({"type": "pong"})

    except WebSocketDisconnect:
        manager.disconnect(websocket, user_id, room_id)
        await manager.broadcast_to_room(room_id, {
            "type": "user_offline",
            "user_id": user_id,
        })
