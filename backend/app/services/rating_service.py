import uuid
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, update
from fastapi import HTTPException, status
from app.models.rating import Rating
from app.models.contract import Contract, ContractStatus
from app.models.user import User


def _calc_overall(scores: dict) -> float:
    keys = ["communication", "professionalism", "expertise", "timeliness"]
    vals = [float(scores.get(k, 5)) for k in keys]
    return round(sum(vals) / len(vals), 2)


class RatingService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def submit_rating(
        self,
        contract_id: uuid.UUID,
        reviewer_id: uuid.UUID,
        reviewee_id: uuid.UUID,
        scores: dict,
    ) -> Rating:
        # بررسی قرارداد
        result = await self.db.execute(select(Contract).where(Contract.id == contract_id))
        contract = result.scalar_one_or_none()
        if not contract:
            raise HTTPException(status_code=404, detail="قرارداد یافت نشد")
        if contract.status not in (ContractStatus.SIGNED, ContractStatus.ACTIVE):
            raise HTTPException(status_code=400, detail="امتیازدهی فقط برای قراردادهای امضا شده امکان‌پذیر است")
        if reviewer_id not in (contract.owner_id, contract.tenant_id):
            raise HTTPException(status_code=403, detail="فقط طرفین قرارداد می‌توانند امتیاز دهند")

        # بررسی تکراری نبودن
        existing = await self.db.execute(
            select(Rating).where(Rating.contract_id == contract_id, Rating.reviewer_id == reviewer_id)
        )
        if existing.scalar_one_or_none():
            raise HTTPException(status_code=400, detail="قبلاً امتیاز داده‌اید")

        rating = Rating(
            contract_id=contract_id,
            reviewer_id=reviewer_id,
            reviewee_id=reviewee_id,
            communication_score=float(scores.get("communication", 5)),
            professionalism_score=float(scores.get("professionalism", 5)),
            expertise_score=float(scores.get("expertise", 5)),
            timeliness_score=float(scores.get("timeliness", 5)),
            overall_score=_calc_overall(scores),
            comment=scores.get("comment"),
        )
        self.db.add(rating)
        await self.db.flush()
        await self.update_agent_score(reviewee_id)
        return rating

    async def update_agent_score(self, agent_id: uuid.UUID):
        result = await self.db.execute(
            select(func.avg(Rating.overall_score), func.count(Rating.id))
            .where(Rating.reviewee_id == agent_id, Rating.is_verified == True)
        )
        avg, count = result.one()
        if avg is not None:
            await self.db.execute(
                update(User).where(User.id == agent_id).values(trust_score=round(float(avg), 2))
            )

    async def get_agent_reviews(self, agent_id: uuid.UUID, page: int = 1, limit: int = 20) -> dict:
        offset = (page - 1) * limit
        result = await self.db.execute(
            select(Rating)
            .where(Rating.reviewee_id == agent_id, Rating.is_public == True)
            .order_by(Rating.created_at.desc())
            .offset(offset).limit(limit)
        )
        ratings = result.scalars().all()

        avg_result = await self.db.execute(
            select(func.avg(Rating.overall_score), func.count(Rating.id))
            .where(Rating.reviewee_id == agent_id, Rating.is_verified == True)
        )
        avg, total = avg_result.one()

        return {
            "average_score": round(float(avg or 0), 2),
            "total_reviews": total or 0,
            "reviews": [
                {
                    "id": str(r.id),
                    "overall_score": r.overall_score,
                    "communication_score": r.communication_score,
                    "professionalism_score": r.professionalism_score,
                    "expertise_score": r.expertise_score,
                    "timeliness_score": r.timeliness_score,
                    "comment": r.comment,
                    "created_at": r.created_at.isoformat(),
                }
                for r in ratings
            ],
        }
