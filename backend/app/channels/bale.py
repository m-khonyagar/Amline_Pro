import hmac
import hashlib
import json
import urllib.parse
from typing import Optional
import httpx
from .abstract import (
    AbstractChannelAdapter,
    IncomingWebhookPayload,
    ChannelAuthPayload,
    ChannelUserInfo,
)

BALE_API_BASE = "https://tapi.bale.ai/bot"

MAIN_MENU_BUTTONS = [
    [{"text": "📄 قراردادهای من"}],
    [{"text": "💰 کیف پول"}, {"text": "👤 پروفایل"}],
    [{"text": "📞 پشتیبانی"}],
]


class BaleAdapter(AbstractChannelAdapter):
    def __init__(self, bot_token: str, bot_secret: str = ""):
        self.bot_token = bot_token
        self.bot_secret = bot_secret
        self._api = f"{BALE_API_BASE}{bot_token}"

    async def parse_webhook(self, raw_data: dict) -> Optional[IncomingWebhookPayload]:
        try:
            message = raw_data.get("message") or raw_data.get("callback_query", {}).get("message")
            if not message:
                return None

            chat = message.get("chat") or raw_data.get("chat", {})
            chat_id = str(chat.get("id", ""))
            if not chat_id:
                return None

            sender = message.get("from") or raw_data.get("from", {})
            user_id = str(sender.get("id", "")) if sender else None
            text = message.get("text") or raw_data.get("callback_query", {}).get("data")

            return IncomingWebhookPayload(
                channel="bale",
                chat_id=chat_id,
                raw_data=raw_data,
                user_id_on_platform=user_id,
                text=text,
            )
        except Exception:
            return None

    async def validate_auth(self, auth_data: ChannelAuthPayload) -> Optional[ChannelUserInfo]:
        """
        اعتبارسنجی init_data مینی‌اپ بله.
        فرمت: key=value&key=value&hash=HASH
        """
        try:
            params = dict(urllib.parse.parse_qsl(auth_data.init_data, keep_blank_values=True))
            received_hash = params.pop("hash", None)
            if not received_hash:
                return None

            # ساخت data-check-string
            data_check = "\n".join(f"{k}={v}" for k, v in sorted(params.items()))

            # کلید HMAC از bot_token
            secret_key = hmac.new(
                b"WebAppData", self.bot_token.encode(), hashlib.sha256
            ).digest()
            expected_hash = hmac.new(secret_key, data_check.encode(), hashlib.sha256).hexdigest()

            if not hmac.compare_digest(expected_hash, received_hash):
                return None

            user_raw = params.get("user", "{}")
            user_data = json.loads(user_raw) if isinstance(user_raw, str) else user_raw
            return ChannelUserInfo(
                platform_user_id=str(user_data.get("id", "")),
                name=f"{user_data.get('first_name', '')} {user_data.get('last_name', '')}".strip(),
                username=user_data.get("username"),
            )
        except Exception:
            return None

    async def send_message(self, chat_id: str, text: str, buttons: Optional[list] = None):
        payload: dict = {"chat_id": chat_id, "text": text, "parse_mode": "Markdown"}
        if buttons:
            payload["reply_markup"] = {"keyboard": buttons, "resize_keyboard": True}
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                await client.post(f"{self._api}/sendMessage", json=payload)
        except Exception as e:
            print(f"[Bale] send_message error: {e}")

    async def send_menu(self, chat_id: str):
        await self.send_message(
            chat_id,
            "🏠 *منوی اصلی*\nیک گزینه انتخاب کنید:",
            buttons=MAIN_MENU_BUTTONS,
        )
