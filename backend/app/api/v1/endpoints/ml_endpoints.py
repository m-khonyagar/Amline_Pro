from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from typing import Optional

from app.core.database import get_db
from app.core.deps import get_current_active_user, get_current_admin
from app.core.metrics import get_metrics_response
from app.models.user import User
from app.ml.pricing_engine import pricing_engine
from app.ml.recommendation import recommendation_engine

router = APIRouter(tags=["ML & Metrics"])


# ─── Metrics ──────────────────────────────────────────────────────────────────

@router.get("/metrics")
async def prometheus_metrics():
    return get_metrics_response()


# ─── Pricing ──────────────────────────────────────────────────────────────────

class PricingRequest(BaseModel):
    area: float
    rooms: int = 2
    city: str = "Tehran"
    deposit: int = 0
    property_type: str = "apartment"


@router.post("/ml/predict-price")
async def predict_price(
    body: PricingRequest,
    current_user: User = Depends(get_current_active_user),
):
    result = await pricing_engine.predict(body.model_dump())
    return result


@router.post("/ml/train-pricing")
async def train_pricing_model(
    current_user: User = Depends(get_current_admin),
    db: AsyncSession = Depends(get_db),
):
    result = await pricing_engine.train(db)
    return result


# ─── Recommendations ──────────────────────────────────────────────────────────

@router.get("/ml/recommend/properties")
async def recommend_properties(
    limit: int = Query(10, ge=1, le=50),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    results = await recommendation_engine.recommend_properties(str(current_user.id), db, limit)
    return {"recommendations": results, "total": len(results)}


@router.get("/ml/recommend/agents")
async def recommend_agents(
    limit: int = Query(5, ge=1, le=20),
    current_user: User = Depends(get_current_active_user),
    db: AsyncSession = Depends(get_db),
):
    results = await recommendation_engine.recommend_agents(str(current_user.id), db, limit)
    return {"recommendations": results, "total": len(results)}
