"""
کلاینت خودنویس - سامانه ثبت قراردادهای اجاره
https://khodnevis.ir
"""
import httpx
from typing import Optional
from app.core.config import get_settings


class KhodnevisError(Exception):
    def __init__(self, message: str, status_code: int = 0):
        self.message = message
        self.status_code = status_code
        super().__init__(message)


class KhodnevisClient:
    def __init__(self):
        self.settings = get_settings()
        self.base_url = self.settings.khodnevis_base_url
        self.api_key = self.settings.khodnevis_api_key
        self._mock = self.settings.is_development or not self.api_key

    def _headers(self) -> dict:
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
        }

    async def request_tracking_code(self, contract_data: dict) -> dict:
        """درخواست کد رهگیری از خودنویس"""
        if self._mock:
            return self._mock_tracking_response(contract_data)

        async with httpx.AsyncClient(timeout=30) as client:
            try:
                resp = await client.post(
                    f"{self.base_url}/tracking-code",
                    json=contract_data,
                    headers=self._headers(),
                )
                resp.raise_for_status()
                return resp.json()
            except httpx.HTTPStatusError as e:
                raise KhodnevisError(f"خطای خودنویس: {e.response.text}", e.response.status_code)
            except httpx.RequestError as e:
                raise KhodnevisError(f"خطای اتصال به خودنویس: {str(e)}")

    async def check_tracking_status(self, tracking_code: str) -> dict:
        """بررسی وضعیت کد رهگیری"""
        if self._mock:
            return {"tracking_code": tracking_code, "status": "registered", "registered_at": "2024-01-01T00:00:00Z"}

        async with httpx.AsyncClient(timeout=15) as client:
            try:
                resp = await client.get(
                    f"{self.base_url}/tracking-code/{tracking_code}",
                    headers=self._headers(),
                )
                resp.raise_for_status()
                return resp.json()
            except httpx.HTTPStatusError as e:
                raise KhodnevisError(f"خطای خودنویس: {e.response.text}", e.response.status_code)

    def _mock_tracking_response(self, contract_data: dict) -> dict:
        import random, string
        code = "KHD-" + "".join(random.choices(string.digits, k=12))
        return {
            "success": True,
            "tracking_code": code,
            "registered_at": "2024-01-01T00:00:00Z",
            "message": "[MOCK] کد رهگیری صادر شد",
        }
