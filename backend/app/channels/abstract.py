from abc import ABC, abstractmethod
from typing import Any, Optional
from pydantic import BaseModel


class IncomingWebhookPayload(BaseModel):
    channel: str          # bale, telegram, eitaa
    chat_id: str
    raw_data: dict
    user_id_on_platform: Optional[str] = None
    text: Optional[str] = None


class ChannelAuthPayload(BaseModel):
    channel: str
    init_data: str        # platform-specific auth data


class ChannelUserInfo(BaseModel):
    platform_user_id: str
    name: Optional[str] = None
    username: Optional[str] = None


class AbstractChannelAdapter(ABC):

    @abstractmethod
    async def parse_webhook(self, raw_data: dict) -> Optional[IncomingWebhookPayload]:
        """تبدیل payload خام به ساختار یکپارچه"""
        pass

    @abstractmethod
    async def validate_auth(self, auth_data: ChannelAuthPayload) -> Optional[ChannelUserInfo]:
        """اعتبارسنجی init_data مینی‌اپ"""
        pass

    @abstractmethod
    async def send_message(self, chat_id: str, text: str, buttons: Optional[list] = None):
        """ارسال پیام متنی با دکمه‌های اختیاری"""
        pass

    @abstractmethod
    async def send_menu(self, chat_id: str):
        """ارسال منوی اصلی ربات"""
        pass
