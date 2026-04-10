from typing import Optional
import httpx
from .abstract import (
    AbstractChannelAdapter,
    IncomingWebhookPayload,
    ChannelAuthPayload,
    ChannelUserInfo,
)

EITAA_API_BASE = "https://eitaayar.ir/api"

MAIN_MENU_BUTTONS = [
    [{"text": "📄 قراردادهای من"}],
    [{"text": "💰 کیف پول"}, {"text": "👤 پروفایل"}],
    [{"text": "📞 پشتیبانی"}],
]


class EitaaAdapter(AbstractChannelAdapter):
    def __init__(self, bot_token: str):
        self.bot_token = bot_token
        self._api = f"{EITAA_API_BASE}/{bot_token}"

    async def parse_webhook(self, raw_data: dict) -> Optional[IncomingWebhookPayload]:
        try:
            message = raw_data.get("message", {})
            if not message:
                return None

            chat_id = str(message.get("chat", {}).get("id", ""))
            if not chat_id:
                return None

            sender = message.get("from", {})
            user_id = str(sender.get("id", "")) if sender else None
            text = message.get("text")

            return IncomingWebhookPayload(
                channel="eitaa",
                chat_id=chat_id,
                raw_data=raw_data,
                user_id_on_platform=user_id,
                text=text,
            )
        except Exception:
            return None

    async def validate_auth(self, auth_data: ChannelAuthPayload) -> Optional[ChannelUserInfo]:
        """
        ایتا فعلاً WebApp auth استاندارد ندارد.
        این متد برای آینده placeholder است.
        """
        return None

    async def send_message(self, chat_id: str, text: str, buttons: Optional[list] = None):
        payload: dict = {
            "chat_id": chat_id,
            "text": text,
        }
        if buttons:
            payload["reply_markup"] = {"keyboard": buttons, "resize_keyboard": True}
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                await client.post(f"{self._api}/sendMessage", json=payload)
        except Exception as e:
            print(f"[Eitaa] send_message error: {e}")

    async def send_menu(self, chat_id: str):
        await self.send_message(
            chat_id,
            "🏠 منوی اصلی\nیک گزینه انتخاب کنید:",
            buttons=MAIN_MENU_BUTTONS,
        )
