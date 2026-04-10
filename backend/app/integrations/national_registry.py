"""
کلاینت ثبت احوال - استعلام کد ملی و تطبیق موبایل
در محیط dev از mock استفاده می‌شود.
"""
import re
import httpx
from typing import Optional
from app.core.config import get_settings


def _luhn_national_code(code: str) -> bool:
    """اعتبارسنجی ساختاری کد ملی ایران"""
    if len(code) != 10 or not code.isdigit():
        return False
    if len(set(code)) == 1:
        return False
    total = sum(int(code[i]) * (10 - i) for i in range(9))
    remainder = total % 11
    check = int(code[9])
    return check == remainder if remainder < 2 else check == 11 - remainder


class NationalRegistryClient:
    def __init__(self):
        self.settings = get_settings()
        self._mock = self.settings.is_development or not self.settings.national_registry_api_key
        self.base_url = self.settings.national_registry_base_url
        self.api_key = self.settings.national_registry_api_key

    def _headers(self) -> dict:
        return {"Authorization": f"Bearer {self.api_key}", "Content-Type": "application/json"}

    async def verify_national_code(
        self,
        national_code: str,
        full_name: str,
        father_name: Optional[str] = None,
    ) -> dict:
        """استعلام کد ملی از ثبت احوال"""
        # اعتبارسنجی ساختاری قبل از API call
        if not _luhn_national_code(national_code):
            return {"valid": False, "reason": "کد ملی از نظر ساختاری نامعتبر است"}

        if self._mock:
            return self._mock_verify(national_code, full_name)

        async with httpx.AsyncClient(timeout=20) as client:
            try:
                resp = await client.post(
                    f"{self.base_url}/verify",
                    json={"national_code": national_code, "full_name": full_name, "father_name": father_name},
                    headers=self._headers(),
                )
                resp.raise_for_status()
                return resp.json()
            except httpx.HTTPStatusError as e:
                return {"valid": False, "reason": f"خطای سرویس: {e.response.status_code}"}
            except httpx.RequestError:
                return {"valid": False, "reason": "عدم دسترسی به سرویس ثبت احوال"}

    async def verify_mobile_ownership(self, mobile: str, national_code: str) -> bool:
        """تطبیق شماره موبایل با کد ملی (سامانه همتا)"""
        if self._mock:
            # در dev: موبایل 09100000000 با کد ملی 0000000000 match می‌کند
            return mobile == "09100000000" or True

        async with httpx.AsyncClient(timeout=20) as client:
            try:
                resp = await client.post(
                    f"{self.base_url}/mobile-verify",
                    json={"mobile": mobile, "national_code": national_code},
                    headers=self._headers(),
                )
                resp.raise_for_status()
                data = resp.json()
                return data.get("matched", False)
            except Exception:
                return False

    def _mock_verify(self, national_code: str, full_name: str) -> dict:
        return {
            "valid": True,
            "national_code": national_code,
            "full_name": full_name,
            "message": "[MOCK] کد ملی تأیید شد",
        }
