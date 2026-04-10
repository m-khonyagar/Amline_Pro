"""
ML Pricing Engine - پیش‌بینی قیمت ملک
از RandomForest استفاده می‌کند با fallback به rule-based
نصب: pip install scikit-learn joblib numpy
"""
import os
import logging
from typing import Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

logger = logging.getLogger(__name__)

MODELS_DIR = os.path.join(os.path.dirname(__file__), "models")
os.makedirs(MODELS_DIR, exist_ok=True)


class MLPricingEngine:
    def __init__(self):
        self.model = None
        self.scaler = None
        self.is_trained = False
        self._try_load_model()

    def _try_load_model(self):
        try:
            import joblib
            model_path = os.path.join(MODELS_DIR, "pricing_model.pkl")
            scaler_path = os.path.join(MODELS_DIR, "scaler.pkl")
            if os.path.exists(model_path) and os.path.exists(scaler_path):
                self.model = joblib.load(model_path)
                self.scaler = joblib.load(scaler_path)
                self.is_trained = True
                logger.info("ML pricing model loaded from disk")
        except Exception as e:
            logger.info(f"Could not load ML model: {e}")

    async def train(self, db: AsyncSession) -> dict:
        """آموزش مدل با داده‌های تاریخی قراردادها"""
        try:
            import numpy as np
            from sklearn.ensemble import RandomForestRegressor
            from sklearn.preprocessing import StandardScaler
            from sklearn.model_selection import train_test_split
            import joblib
        except ImportError:
            return {"status": "error", "message": "scikit-learn not installed"}

        from app.models.contract import Contract, ContractStatus
        result = await db.execute(
            select(Contract).where(
                Contract.status.in_([ContractStatus.SIGNED, ContractStatus.ACTIVE]),
                Contract.rent_amount > 0,
            ).limit(10000)
        )
        contracts = result.scalars().all()

        if len(contracts) < 50:
            return {"status": "not_enough_data", "samples": len(contracts)}

        X, y = [], []
        for c in contracts:
            area = c.property_area or 80
            rooms = c.property_rooms or 2
            X.append([area, rooms, c.deposit_amount or 0])
            y.append(c.rent_amount / max(area, 1))  # قیمت به ازای متر

        X = np.array(X, dtype=float)
        y = np.array(y, dtype=float)

        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

        self.scaler = StandardScaler()
        X_train_s = self.scaler.fit_transform(X_train)
        X_test_s = self.scaler.transform(X_test)

        self.model = RandomForestRegressor(n_estimators=100, random_state=42, n_jobs=-1)
        self.model.fit(X_train_s, y_train)
        score = self.model.score(X_test_s, y_test)

        joblib.dump(self.model, os.path.join(MODELS_DIR, "pricing_model.pkl"))
        joblib.dump(self.scaler, os.path.join(MODELS_DIR, "scaler.pkl"))
        self.is_trained = True

        logger.info(f"ML model trained: R²={score:.3f}, samples={len(contracts)}")
        return {"status": "trained", "samples": len(contracts), "r2_score": round(score, 3)}

    async def predict(self, features: dict) -> dict:
        """پیش‌بینی قیمت اجاره ملک"""
        area = features.get("area", 80)
        rooms = features.get("rooms", 2)
        deposit = features.get("deposit", 0)

        if self.is_trained:
            try:
                import numpy as np
                X = np.array([[area, rooms, deposit]], dtype=float)
                X_s = self.scaler.transform(X)
                price_per_meter = float(self.model.predict(X_s)[0])
                estimated = int(price_per_meter * area)
                return {
                    "estimated_rent": estimated,
                    "price_per_meter": int(price_per_meter),
                    "confidence": 0.82,
                    "method": "ml_random_forest",
                }
            except Exception as e:
                logger.warning(f"ML prediction failed: {e}, falling back to rule-based")

        return await self._rule_based_predict(features)

    async def _rule_based_predict(self, features: dict) -> dict:
        """پیش‌بینی rule-based بر اساس متوسط بازار"""
        area = features.get("area", 80)
        rooms = features.get("rooms", 2)
        city = features.get("city", "Tehran")

        # قیمت پایه به ازای متر (ریال) - تقریبی
        base_rates = {
            "Tehran": 3_500_000,
            "Isfahan": 2_000_000,
            "Mashhad": 1_800_000,
            "Shiraz": 1_700_000,
        }
        base = base_rates.get(city, 1_500_000)
        room_factor = 1 + (rooms - 2) * 0.05
        estimated = int(base * area * room_factor)

        return {
            "estimated_rent": estimated,
            "price_per_meter": base,
            "confidence": 0.55,
            "method": "rule_based",
        }


# singleton
pricing_engine = MLPricingEngine()
