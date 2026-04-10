"""
سرویس استعلام‌ها - قرارداد، چک، سند، ملک
"""
import httpx
import logging
from enum import Enum
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.core.config import get_settings

logger = logging.getLogger(__name__)
settings = get_settings()


class InquiryType(str, Enum):
    CONTRACT = "contract"
    CHECK = "check"
    DOCUMENT = "document"
    PROPERTY = "property"


class InquiryService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # ─── Contract ─────────────────────────────────────────────────────────────

    async def inquiry_contract(self, contract_number: str) -> dict:
        """استعلام وضعیت قرارداد از پایگاه داده داخلی"""
        from app.models.contract import Contract
        result = await self.db.execute(
            select(Contract).where(Contract.contract_number == contract_number)
        )
        contract = result.scalar_one_or_none()
        if not contract:
            return {"status": "not_found", "message": "قرارداد با این شماره یافت نشد"}

        return {
            "status": contract.status.value,
            "contract_number": contract.contract_number,
            "tracking_code": contract.tracking_code,
            "rent_amount": contract.rent_amount,
            "deposit_amount": contract.deposit_amount,
            "start_date": str(contract.start_date),
            "end_date": str(contract.end_date),
            "signed_at": contract.signed_at.isoformat() if contract.signed_at else None,
            "created_at": contract.created_at.isoformat(),
        }

    async def inquiry_contract_by_tracking(self, tracking_code: str) -> dict:
        """استعلام قرارداد با کد رهگیری"""
        from app.models.contract import Contract
        result = await self.db.execute(
            select(Contract).where(Contract.tracking_code == tracking_code)
        )
        contract = result.scalar_one_or_none()
        if not contract:
            return {"status": "not_found", "message": "کد رهگیری یافت نشد"}

        return {
            "status": contract.status.value,
            "contract_number": contract.contract_number,
            "tracking_code": contract.tracking_code,
            "property_address": contract.property_address,
            "rent_amount": contract.rent_amount,
            "start_date": str(contract.start_date),
            "end_date": str(contract.end_date),
        }

    # ─── Check ────────────────────────────────────────────────────────────────

    async def inquiry_check(self, check_number: str, sheba: Optional[str] = None) -> dict:
        """
        استعلام وضعیت چک.
        در محیط dev: mock response
        در prod: اتصال به سامانه استعلام چک بانک مرکزی
        """
        # بررسی در اقساط داخلی
        from app.models.contract_installment import ContractInstallment
        result = await self.db.execute(
            select(ContractInstallment).where(ContractInstallment.check_number == check_number)
        )
        installment = result.scalar_one_or_none()

        if installment:
            return {
                "source": "internal",
                "check_number": check_number,
                "status": installment.status.value,
                "amount": installment.amount,
                "due_date": str(installment.due_date),
                "paid_at": installment.paid_at.isoformat() if installment.paid_at else None,
                "check_bank": installment.check_bank,
            }

        if settings.is_development:
            return {
                "source": "mock",
                "check_number": check_number,
                "status": "unknown",
                "message": "[MOCK] استعلام چک از سامانه بانک مرکزی در محیط dev در دسترس نیست",
            }

        # اتصال به API بانک مرکزی (placeholder)
        try:
            async with httpx.AsyncClient(timeout=10) as client:
                resp = await client.get(
                    "https://api.cbi.ir/check/inquiry",
                    params={"check_number": check_number, "sheba": sheba},
                    headers={"Authorization": f"Bearer {getattr(settings, 'cbi_api_key', '')}"},
                )
                if resp.status_code == 200:
                    return {"source": "cbi", **resp.json()}
        except Exception as e:
            logger.warning(f"CBI check inquiry failed: {e}")

        return {"source": "unavailable", "check_number": check_number, "status": "unknown",
                "message": "سامانه استعلام چک در دسترس نیست"}

    # ─── Document ─────────────────────────────────────────────────────────────

    async def inquiry_document(self, document_id: str) -> dict:
        """
        استعلام وضعیت سند ملک از سامانه ثبت اسناد.
        در محیط dev: mock response
        """
        if settings.is_development:
            return {
                "source": "mock",
                "document_id": document_id,
                "status": "registered",
                "document_type": "six_column",
                "registration_date": "1402-01-01",
                "owner_name": "[MOCK] نام مالک",
                "address": "[MOCK] آدرس ملک",
                "area": 85.5,
                "message": "[MOCK] استعلام سند از ثبت اسناد در محیط dev",
            }

        try:
            async with httpx.AsyncClient(timeout=15) as client:
                resp = await client.get(
                    "https://api.ssaa.ir/document/inquiry",
                    params={"document_id": document_id},
                    headers={"Authorization": f"Bearer {getattr(settings, 'ssaa_api_key', '')}"},
                )
                if resp.status_code == 200:
                    return {"source": "ssaa", **resp.json()}
        except Exception as e:
            logger.warning(f"SSAA document inquiry failed: {e}")

        return {"source": "unavailable", "document_id": document_id, "status": "unknown",
                "message": "سامانه ثبت اسناد در دسترس نیست"}

    # ─── Property ─────────────────────────────────────────────────────────────

    async def inquiry_property(self, property_id: str) -> dict:
        """استعلام اطلاعات ملک از پایگاه داده داخلی"""
        from app.models.property import Property
        try:
            import uuid
            pid = uuid.UUID(property_id)
        except ValueError:
            return {"status": "invalid_id", "message": "شناسه ملک نامعتبر است"}

        result = await self.db.execute(select(Property).where(Property.id == pid))
        prop = result.scalar_one_or_none()
        if not prop:
            return {"status": "not_found", "message": "ملک یافت نشد"}

        return {
            "status": "found",
            "id": str(prop.id),
            "address": prop.address,
            "city": prop.city,
            "district": prop.district,
            "area": prop.area,
            "rooms": prop.rooms,
            "floor": prop.floor,
            "property_type": prop.property_type,
            "property_status": prop.status,
            "rent_price": prop.rent_price,
            "deposit_price": prop.deposit_price,
            "parking": prop.parking,
            "elevator": prop.elevator,
            "main_image": prop.main_image,
        }

    # ─── Batch ────────────────────────────────────────────────────────────────

    async def batch_inquiry(self, inquiries: list[dict]) -> list[dict]:
        """استعلام دسته‌ای"""
        results = []
        for item in inquiries:
            itype = item.get("type")
            value = item.get("value", "")
            try:
                if itype == InquiryType.CONTRACT:
                    result = await self.inquiry_contract(value)
                elif itype == InquiryType.CHECK:
                    result = await self.inquiry_check(value, item.get("sheba"))
                elif itype == InquiryType.DOCUMENT:
                    result = await self.inquiry_document(value)
                elif itype == InquiryType.PROPERTY:
                    result = await self.inquiry_property(value)
                else:
                    result = {"status": "unknown_type"}
            except Exception as e:
                result = {"status": "error", "message": str(e)}
            results.append({"type": itype, "value": value, "result": result})
        return results
