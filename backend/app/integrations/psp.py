"""
درگاه‌های پرداخت ایرانی - Zarinpal, IDPay, NextPay
الگوی Strategy برای تعویض آسان provider
"""
import httpx
from abc import ABC, abstractmethod
from enum import Enum
from typing import Optional
from app.core.config import get_settings


class PSPProvider(str, Enum):
    ZARINPAL = "zarinpal"
    IDPAY = "idpay"
    NEXTPAY = "nextpay"


class PSPError(Exception):
    def __init__(self, message: str, code: int = 0):
        self.message = message
        self.code = code
        super().__init__(message)


class PaymentResult:
    def __init__(self, authority: str, payment_url: str, provider: str):
        self.authority = authority
        self.payment_url = payment_url
        self.provider = provider


class VerifyResult:
    def __init__(self, success: bool, ref_id: str = "", card_pan: str = ""):
        self.success = success
        self.ref_id = ref_id
        self.card_pan = card_pan


class AbstractPSP(ABC):
    @abstractmethod
    async def create_payment(self, amount: int, callback_url: str, description: str, mobile: Optional[str] = None) -> PaymentResult:
        pass

    @abstractmethod
    async def verify_payment(self, authority: str, amount: int) -> VerifyResult:
        pass


# ─── Zarinpal ────────────────────────────────────────────────────────────────

class ZarinpalPSP(AbstractPSP):
    BASE = "https://api.zarinpal.com/pg/v4/payment"
    GATE = "https://www.zarinpal.com/pg/StartPay"

    def __init__(self, merchant_id: str, sandbox: bool = False):
        self.merchant_id = merchant_id
        if sandbox:
            self.BASE = "https://sandbox.zarinpal.com/pg/v4/payment"
            self.GATE = "https://sandbox.zarinpal.com/pg/StartPay"

    async def create_payment(self, amount: int, callback_url: str, description: str, mobile: Optional[str] = None) -> PaymentResult:
        payload = {
            "merchant_id": self.merchant_id,
            "amount": amount,
            "callback_url": callback_url,
            "description": description,
        }
        if mobile:
            payload["metadata"] = {"mobile": mobile}

        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(f"{self.BASE}/request.json", json=payload)
            data = resp.json()

        if data.get("data", {}).get("code") != 100:
            raise PSPError(f"زرین‌پال: {data.get('errors', {})}", data.get("data", {}).get("code", -1))

        authority = data["data"]["authority"]
        return PaymentResult(authority=authority, payment_url=f"{self.GATE}/{authority}", provider="zarinpal")

    async def verify_payment(self, authority: str, amount: int) -> VerifyResult:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(f"{self.BASE}/verify.json", json={
                "merchant_id": self.merchant_id,
                "amount": amount,
                "authority": authority,
            })
            data = resp.json()

        code = data.get("data", {}).get("code", -1)
        if code in (100, 101):
            return VerifyResult(
                success=True,
                ref_id=str(data["data"].get("ref_id", "")),
                card_pan=data["data"].get("card_pan", ""),
            )
        raise PSPError(f"تأیید زرین‌پال ناموفق: code={code}", code)


# ─── IDPay ────────────────────────────────────────────────────────────────────

class IDPayPSP(AbstractPSP):
    BASE = "https://api.idpay.ir/v1.1"

    def __init__(self, api_key: str, sandbox: bool = False):
        self.api_key = api_key
        self.sandbox = sandbox

    def _headers(self) -> dict:
        h = {"X-API-KEY": self.api_key, "Content-Type": "application/json"}
        if self.sandbox:
            h["X-SANDBOX"] = "1"
        return h

    async def create_payment(self, amount: int, callback_url: str, description: str, mobile: Optional[str] = None) -> PaymentResult:
        payload = {"order_id": f"amline_{id(self)}", "amount": amount, "callback": callback_url, "desc": description}
        if mobile:
            payload["phone"] = mobile

        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(f"{self.BASE}/payment", json=payload, headers=self._headers())
            data = resp.json()

        if resp.status_code != 201:
            raise PSPError(f"آیدی‌پی: {data.get('error_message', '')}", data.get("error_code", -1))

        return PaymentResult(authority=data["id"], payment_url=data["link"], provider="idpay")

    async def verify_payment(self, authority: str, amount: int) -> VerifyResult:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(f"{self.BASE}/payment/verify",
                json={"id": authority, "order_id": authority},
                headers=self._headers())
            data = resp.json()

        if data.get("status") in (100, 101):
            return VerifyResult(success=True, ref_id=str(data.get("track_id", "")), card_pan=data.get("payment", {}).get("card_no", ""))
        raise PSPError(f"تأیید آیدی‌پی ناموفق: {data.get('error_message', '')}")


# ─── NextPay ─────────────────────────────────────────────────────────────────

class NextPayPSP(AbstractPSP):
    BASE = "https://nextpay.org/nx/gateway"

    def __init__(self, api_key: str):
        self.api_key = api_key

    async def create_payment(self, amount: int, callback_url: str, description: str, mobile: Optional[str] = None) -> PaymentResult:
        payload = {"api_key": self.api_key, "amount": amount, "order_id": f"amline_{id(self)}", "callback_uri": callback_url}
        if mobile:
            payload["customer_phone"] = mobile

        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(f"{self.BASE}/token", data=payload)
            data = resp.json()

        if data.get("code") != -1:
            raise PSPError(f"نکست‌پی: {data.get('code')}", data.get("code", -1))

        token = data["trans_id"]
        return PaymentResult(authority=token, payment_url=f"{self.BASE}/payment/{token}", provider="nextpay")

    async def verify_payment(self, authority: str, amount: int) -> VerifyResult:
        async with httpx.AsyncClient(timeout=15) as client:
            resp = await client.post(f"{self.BASE}/verify", data={"api_key": self.api_key, "trans_id": authority, "amount": amount})
            data = resp.json()

        if data.get("code") == 0:
            return VerifyResult(success=True, ref_id=str(data.get("Shaparak_Ref_Id", "")))
        raise PSPError(f"تأیید نکست‌پی ناموفق: code={data.get('code')}")


# ─── Mock PSP (dev) ───────────────────────────────────────────────────────────

class MockPSP(AbstractPSP):
    async def create_payment(self, amount: int, callback_url: str, description: str, mobile: Optional[str] = None) -> PaymentResult:
        import uuid
        authority = f"MOCK-{uuid.uuid4().hex[:16].upper()}"
        return PaymentResult(
            authority=authority,
            payment_url=f"http://localhost:8000/api/v1/integrations/payments/mock-redirect?authority={authority}&amount={amount}",
            provider="mock",
        )

    async def verify_payment(self, authority: str, amount: int) -> VerifyResult:
        return VerifyResult(success=True, ref_id=f"REF-{authority[:8]}", card_pan="6037-****-****-1234")


# ─── Factory ─────────────────────────────────────────────────────────────────

def get_psp(provider: PSPProvider) -> AbstractPSP:
    s = get_settings()
    if s.is_development or not s.zarinpal_merchant_id:
        return MockPSP()

    if provider == PSPProvider.ZARINPAL:
        return ZarinpalPSP(s.zarinpal_merchant_id, sandbox=s.is_development)
    elif provider == PSPProvider.IDPAY:
        return IDPayPSP(s.idpay_api_key, sandbox=s.is_development)
    elif provider == PSPProvider.NEXTPAY:
        return NextPayPSP(s.nextpay_api_key)
    return MockPSP()
