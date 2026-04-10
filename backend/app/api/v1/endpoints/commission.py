"""محاسبهٔ تقریبی کمیسیون — بر اساس نرخ ثابت و کدهای تخفیف ساده."""

from pydantic import BaseModel, Field

from fastapi import APIRouter

router = APIRouter()

# هم‌راستا با تنظیمات پیش‌فرض platform (درصد)
DEFAULT_COMMISSION_RATE = 0.5

# کدهای تخفیف نمونه: درصد تخفیف از روی کمیسیون پایه
DISCOUNT_CODES: dict[str, float] = {
    "AML10": 10.0,
    "AML20": 20.0,
}


class CommissionCalculateBody(BaseModel):
    contract_type: str = Field(..., description="rent | sale | exchange | ...")
    amount: int = Field(..., ge=0, description="مبلغ به ریال")
    discount_code: str | None = None


@router.post("/calculate")
async def calculate_commission(body: CommissionCalculateBody):
    base = body.amount
    rate = DEFAULT_COMMISSION_RATE
    base_commission = int(round(base * (rate / 100.0)))

    discount = 0
    if body.discount_code:
        key = body.discount_code.strip().upper()
        pct = DISCOUNT_CODES.get(key)
        if pct is not None:
            discount = int(round(base_commission * (pct / 100.0)))

    final_commission = max(0, base_commission - discount)

    return {
        "contract_type": body.contract_type,
        "commission_rate_percent": rate,
        "base_amount": base,
        "base_commission": base_commission,
        "discount": discount,
        "final_commission": final_commission,
    }
