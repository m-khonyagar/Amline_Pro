from fastapi import APIRouter, Request, HTTPException, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from pydantic import BaseModel

from app.core.database import get_db
from app.core.security import create_access_token
from app.core.config import get_settings
from app.models.user import User
from app.channels.abstract import ChannelAuthPayload
from app.channels.factory import get_bale_adapter, get_telegram_adapter, get_eitaa_adapter

router = APIRouter(tags=["Channels"])
settings = get_settings()


# ─── helpers ────────────────────────────────────────────────────────────────

async def _find_or_create_by_platform(
    db: AsyncSession,
    field: str,
    platform_id: str,
    name: str | None = None,
) -> User:
    """پیدا کردن کاربر بر اساس platform_id یا ساخت کاربر جدید."""
    result = await db.execute(select(User).where(getattr(User, field) == platform_id))
    user = result.scalar_one_or_none()
    if not user:
        user = User(**{field: platform_id, "full_name": name})
        db.add(user)
        await db.flush()
        await db.refresh(user)
    elif name and not user.full_name:
        user.full_name = name
        await db.flush()
    return user


# ─── Bale ────────────────────────────────────────────────────────────────────

@router.post("/bale/webhook")
async def bale_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    raw_data = await request.json()
    adapter = get_bale_adapter()

    payload = await adapter.parse_webhook(raw_data)
    if not payload:
        return {"ok": True}

    text = (payload.text or "").strip()

    if text in ("/start", "شروع"):
        await adapter.send_menu(payload.chat_id)
    elif text == "📄 قراردادهای من":
        await adapter.send_message(payload.chat_id, "📄 برای مشاهده قراردادها وارد اپ شوید.")
    elif text == "💰 کیف پول":
        await adapter.send_message(payload.chat_id, "💰 برای مشاهده کیف پول وارد اپ شوید.")
    elif text == "👤 پروفایل":
        await adapter.send_message(payload.chat_id, "👤 برای مشاهده پروفایل وارد اپ شوید.")
    elif text == "📞 پشتیبانی":
        await adapter.send_message(payload.chat_id, "📞 پشتیبانی: support@amline.ir")
    else:
        await adapter.send_menu(payload.chat_id)

    return {"ok": True}


class BaleAuthRequest(BaseModel):
    init_data: str


@router.post("/bale/auth")
async def bale_auth(body: BaleAuthRequest, db: AsyncSession = Depends(get_db)):
    adapter = get_bale_adapter()
    user_info = await adapter.validate_auth(
        ChannelAuthPayload(channel="bale", init_data=body.init_data)
    )
    if not user_info or not user_info.platform_user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="احراز هویت ناموفق")

    user = await _find_or_create_by_platform(
        db, "bale_user_id", user_info.platform_user_id, user_info.name
    )
    token = create_access_token({"sub": str(user.id), "mobile": user.mobile or "", "role": user.role.value})
    return {"access_token": token, "token_type": "bearer", "user_id": str(user.id)}


# ─── Telegram ────────────────────────────────────────────────────────────────

@router.post("/telegram/webhook")
async def telegram_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    raw_data = await request.json()
    adapter = get_telegram_adapter()

    payload = await adapter.parse_webhook(raw_data)
    if not payload:
        return {"ok": True}

    text = (payload.text or "").strip()

    if text in ("/start", "شروع"):
        await adapter.send_menu(payload.chat_id)
    elif text == "📄 قراردادهای من":
        await adapter.send_message(payload.chat_id, "📄 برای مشاهده قراردادها وارد اپ شوید.")
    elif text == "💰 کیف پول":
        await adapter.send_message(payload.chat_id, "💰 برای مشاهده کیف پول وارد اپ شوید.")
    else:
        await adapter.send_menu(payload.chat_id)

    return {"ok": True}


class TelegramAuthRequest(BaseModel):
    init_data: str


@router.post("/telegram/auth")
async def telegram_auth(body: TelegramAuthRequest, db: AsyncSession = Depends(get_db)):
    adapter = get_telegram_adapter()
    user_info = await adapter.validate_auth(
        ChannelAuthPayload(channel="telegram", init_data=body.init_data)
    )
    if not user_info or not user_info.platform_user_id:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="احراز هویت ناموفق")

    user = await _find_or_create_by_platform(
        db, "telegram_user_id", int(user_info.platform_user_id), user_info.name
    )
    token = create_access_token({"sub": str(user.id), "mobile": user.mobile or "", "role": user.role.value})
    return {"access_token": token, "token_type": "bearer", "user_id": str(user.id)}


# ─── Eitaa ───────────────────────────────────────────────────────────────────

@router.post("/eitaa/webhook")
async def eitaa_webhook(request: Request, db: AsyncSession = Depends(get_db)):
    raw_data = await request.json()
    adapter = get_eitaa_adapter()

    payload = await adapter.parse_webhook(raw_data)
    if not payload:
        return {"ok": True}

    text = (payload.text or "").strip()
    if text in ("/start", "شروع"):
        await adapter.send_menu(payload.chat_id)
    else:
        await adapter.send_menu(payload.chat_id)

    return {"ok": True}


# ─── Mock endpoint برای تست محلی ─────────────────────────────────────────────

@router.post("/mock/{channel}/webhook")
async def mock_webhook(channel: str, request: Request, db: AsyncSession = Depends(get_db)):
    """فقط در محیط development برای تست بدون ربات واقعی"""
    if not settings.is_development:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND)

    raw_data = await request.json()
    from app.channels.factory import get_adapter
    try:
        adapter = get_adapter(channel)
    except ValueError:
        raise HTTPException(status_code=400, detail=f"Channel '{channel}' not supported")

    payload = await adapter.parse_webhook(raw_data)
    return {
        "ok": True,
        "parsed": payload.model_dump() if payload else None,
        "channel": channel,
    }
