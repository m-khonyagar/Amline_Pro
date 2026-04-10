"""
سرویس پیامک با fallback بین providers
Provider 1: کاوه‌نگار
Provider 2: قاصدک
"""
import httpx
from abc import ABC, abstractmethod
from dataclasses import dataclass
from app.core.config import get_settings


@dataclass
class SmsResult:
    success: bool
    provider: str
    message_id: str = ""
    error: str = ""


class AbstractSmsProvider(ABC):
    @abstractmethod
    async def send(self, mobile: str, text: str) -> SmsResult:
        pass

    @abstractmethod
    async def send_otp(self, mobile: str, code: str, template: str = "verify") -> SmsResult:
        pass


class KavenegarProvider(AbstractSmsProvider):
    BASE = "https://api.kavenegar.com/v1"

    def __init__(self, api_key: str):
        self.api_key = api_key

    async def send(self, mobile: str, text: str) -> SmsResult:
        async with httpx.AsyncClient(timeout=10) as client:
            try:
                resp = await client.post(
                    f"{self.BASE}/{self.api_key}/sms/send.json",
                    data={"receptor": mobile, "message": text, "sender": "10008663"},
                )
                data = resp.json()
                if data.get("return", {}).get("status") == 200:
                    entries = data.get("entries", [{}])
                    return SmsResult(success=True, provider="kavenegar", message_id=str(entries[0].get("messageid", "")))
                return SmsResult(success=False, provider="kavenegar", error=str(data.get("return", {}).get("message", "")))
            except Exception as e:
                return SmsResult(success=False, provider="kavenegar", error=str(e))

    async def send_otp(self, mobile: str, code: str, template: str = "verify") -> SmsResult:
        async with httpx.AsyncClient(timeout=10) as client:
            try:
                resp = await client.post(
                    f"{self.BASE}/{self.api_key}/verify/lookup.json",
                    data={"receptor": mobile, "token": code, "template": template},
                )
                data = resp.json()
                if data.get("return", {}).get("status") == 200:
                    return SmsResult(success=True, provider="kavenegar")
                return SmsResult(success=False, provider="kavenegar", error=str(data.get("return", {}).get("message", "")))
            except Exception as e:
                return SmsResult(success=False, provider="kavenegar", error=str(e))


class GhasedakProvider(AbstractSmsProvider):
    BASE = "https://api.ghasedak.me/v2"

    def __init__(self, api_key: str):
        self.api_key = api_key

    def _headers(self) -> dict:
        return {"apikey": self.api_key, "Content-Type": "application/x-www-form-urlencoded"}

    async def send(self, mobile: str, text: str) -> SmsResult:
        async with httpx.AsyncClient(timeout=10) as client:
            try:
                resp = await client.post(
                    f"{self.BASE}/sms/send/simple",
                    data={"receptor": mobile, "message": text, "linenumber": "3000****"},
                    headers=self._headers(),
                )
                data = resp.json()
                if data.get("result", {}).get("code") == 200:
                    return SmsResult(success=True, provider="ghasedak", message_id=str(data.get("items", [{}])[0].get("messageid", "")))
                return SmsResult(success=False, provider="ghasedak", error=str(data.get("result", {}).get("message", "")))
            except Exception as e:
                return SmsResult(success=False, provider="ghasedak", error=str(e))

    async def send_otp(self, mobile: str, code: str, template: str = "verify") -> SmsResult:
        async with httpx.AsyncClient(timeout=10) as client:
            try:
                resp = await client.post(
                    f"{self.BASE}/verification/send/simple",
                    data={"receptor": mobile, "type": 1, "template": template, "param1": code},
                    headers=self._headers(),
                )
                data = resp.json()
                if data.get("result", {}).get("code") == 200:
                    return SmsResult(success=True, provider="ghasedak")
                return SmsResult(success=False, provider="ghasedak", error=str(data.get("result", {}).get("message", "")))
            except Exception as e:
                return SmsResult(success=False, provider="ghasedak", error=str(e))


class MockSmsProvider(AbstractSmsProvider):
    async def send(self, mobile: str, text: str) -> SmsResult:
        print(f"[MOCK SMS] → {mobile}: {text[:80]}")
        return SmsResult(success=True, provider="mock", message_id="MOCK-001")

    async def send_otp(self, mobile: str, code: str, template: str = "verify") -> SmsResult:
        print(f"[MOCK OTP] → {mobile}: code={code}")
        return SmsResult(success=True, provider="mock", message_id="MOCK-OTP-001")


class SmsService:
    """سرویس پیامک با fallback خودکار بین providers"""

    def __init__(self):
        s = get_settings()
        self.providers: list[AbstractSmsProvider] = []

        if s.is_development:
            self.providers = [MockSmsProvider()]
            return

        if s.kavenegar_api_key:
            self.providers.append(KavenegarProvider(s.kavenegar_api_key))
        if s.ghasedak_api_key:
            self.providers.append(GhasedakProvider(s.ghasedak_api_key))
        if not self.providers:
            self.providers = [MockSmsProvider()]

    async def send_sms(self, mobile: str, text: str) -> bool:
        for provider in self.providers:
            result = await provider.send(mobile, text)
            if result.success:
                return True
        return False

    async def send_otp(self, mobile: str, code: str, template: str = "verify") -> bool:
        for provider in self.providers:
            result = await provider.send_otp(mobile, code, template)
            if result.success:
                return True
        return False
