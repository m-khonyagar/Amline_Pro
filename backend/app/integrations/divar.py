"""
کلاینت دیوار/شیپور - انتشار و همگام‌سازی آگهی
"""
import httpx
from typing import Optional
from app.core.config import get_settings


class DivarClient:
    BASE = "https://api.divar.ir/v1"

    def __init__(self):
        self.settings = get_settings()
        self.api_key = self.settings.divar_api_key
        self._mock = self.settings.is_development or not self.api_key

    def _headers(self) -> dict:
        return {"x-api-key": self.api_key, "Content-Type": "application/json"}

    async def publish_listing(self, listing_data: dict) -> dict:
        """انتشار آگهی در دیوار"""
        if self._mock:
            import uuid
            return {
                "success": True,
                "external_id": f"DIVAR-{uuid.uuid4().hex[:8].upper()}",
                "url": "https://divar.ir/v/mock-listing",
                "message": "[MOCK] آگهی منتشر شد",
            }

        async with httpx.AsyncClient(timeout=20) as client:
            try:
                resp = await client.post(
                    f"{self.BASE}/open-platform/listings",
                    json=listing_data,
                    headers=self._headers(),
                )
                resp.raise_for_status()
                return resp.json()
            except httpx.HTTPStatusError as e:
                return {"success": False, "error": e.response.text}

    async def sync_listing_status(self, external_id: str) -> dict:
        """همگام‌سازی وضعیت آگهی"""
        if self._mock:
            return {"external_id": external_id, "status": "active", "views": 42, "message": "[MOCK]"}

        async with httpx.AsyncClient(timeout=15) as client:
            try:
                resp = await client.get(
                    f"{self.BASE}/open-platform/listings/{external_id}",
                    headers=self._headers(),
                )
                resp.raise_for_status()
                return resp.json()
            except httpx.HTTPStatusError as e:
                return {"success": False, "error": e.response.text}

    async def delete_listing(self, external_id: str) -> bool:
        """حذف آگهی از دیوار"""
        if self._mock:
            return True

        async with httpx.AsyncClient(timeout=15) as client:
            try:
                resp = await client.delete(
                    f"{self.BASE}/open-platform/listings/{external_id}",
                    headers=self._headers(),
                )
                return resp.status_code in (200, 204)
            except Exception:
                return False


class ShipurClient:
    """کلاینت شیپور - ساختار مشابه دیوار"""
    BASE = "https://api.sheypoor.com/api/v1"

    def __init__(self):
        self.settings = get_settings()
        self.api_key = self.settings.divar_api_key  # می‌توان key جداگانه اضافه کرد
        self._mock = self.settings.is_development or not self.api_key

    async def publish_listing(self, listing_data: dict) -> dict:
        if self._mock:
            import uuid
            return {"success": True, "external_id": f"SHIPUR-{uuid.uuid4().hex[:8].upper()}", "message": "[MOCK]"}
        # TODO: پیاده‌سازی واقعی
        return {"success": False, "error": "not implemented"}
