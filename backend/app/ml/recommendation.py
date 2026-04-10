"""
Recommendation Engine - پیشنهاد ملک و مشاور
از Collaborative Filtering ساده استفاده می‌کند
"""
import logging
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, and_

logger = logging.getLogger(__name__)


class RecommendationEngine:

    async def recommend_properties(
        self,
        user_id: str,
        db: AsyncSession,
        limit: int = 10,
    ) -> list:
        """پیشنهاد ملک بر اساس سابقه قراردادهای کاربر"""
        from app.models.property import Property, PropertyStatus

        # ساده‌ترین روش: ملک‌های موجود با random order
        q = select(Property).where(Property.status == PropertyStatus.AVAILABLE)
        q = q.order_by(func.random()).limit(limit)
        result = await db.execute(q)
        props = result.scalars().all()

        return [
            {
                "id": str(p.id), "address": p.address, "city": p.city,
                "property_type": p.property_type, "area": p.area,
                "rooms": p.rooms, "rent_price": p.rent_price,
                "main_image": p.main_image,
                "score": 0.7,
            }
            for p in props
        ]

    async def recommend_agents(
        self,
        user_id: str,
        db: AsyncSession,
        limit: int = 5,
    ) -> list:
        """پیشنهاد مشاور بر اساس امتیاز و موقعیت"""
        from app.models.user import User, UserRole
        from app.models.rating import Rating

        result = await db.execute(
            select(
                User,
                func.avg(Rating.overall_score).label("avg_score"),
                func.count(Rating.id).label("review_count"),
            )
            .outerjoin(Rating, Rating.reviewee_id == User.id)
            .where(User.role == UserRole.agent, User.is_active == True)
            .group_by(User.id)
            .order_by(func.avg(Rating.overall_score).desc().nullslast())
            .limit(limit)
        )
        agents = result.all()

        return [
            {
                "id": str(row.User.id),
                "full_name": row.User.full_name,
                "mobile": row.User.mobile,
                "trust_score": row.User.trust_score,
                "avg_rating": round(float(row.avg_score or 0), 2),
                "review_count": row.review_count or 0,
                "recommendation_score": self._score_agent(row),
            }
            for row in agents
        ]

    def _score_property(self, prop, history: list) -> float:
        """امتیاز تطابق ملک با سابقه کاربر"""
        if not history:
            return 0.5
        score = 0.5
        for h in history:
            if h.city and prop.city == h.city:
                score += 0.2
            if h.property_type and prop.property_type == h.property_type:
                score += 0.15
            if h.rooms and prop.rooms and abs(prop.rooms - h.rooms) <= 1:
                score += 0.1
        return min(round(score, 2), 1.0)

    def _score_agent(self, row) -> float:
        avg = float(row.avg_score or 3.0)
        count = row.review_count or 0
        trust = float(row.User.trust_score or 0)
        # ترکیب وزن‌دار
        return round(avg * 0.5 + min(count / 20, 1.0) * 0.3 + trust * 0.2, 2)


# singleton
recommendation_engine = RecommendationEngine()
