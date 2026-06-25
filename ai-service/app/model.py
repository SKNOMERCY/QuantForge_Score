from __future__ import annotations

import json
import logging
import os
import pickle
from pathlib import Path
from typing import TYPE_CHECKING, Any, cast

import numpy as np
import pandas as pd

# Runtime imports (no type stubs available in standard environments)
import shap  # type: ignore
from xgboost import XGBRegressor  # type: ignore

from app.schemas import PredictionInput

logger = logging.getLogger(__name__)

# ---------------------------------------------------------------------------
# Feature registry
# ---------------------------------------------------------------------------

FEATURES: list[str] = [
    "income",
    "expenses",
    "savings",
    "upi_transactions",
    "business_age",
    "weather_score",
]

LABELS: dict[str, str] = {
    "income": "Stable Income",
    "expenses": "Expense Discipline",
    "savings": "Savings Buffer",
    "upi_transactions": "Transaction Consistency",
    "business_age": "Business Vintage",
    "weather_score": "Regional Weather Stability",
}

# Typed aliases for the dicts we return — keeps signatures readable.
StatsDict = dict[str, Any]
FactorDict = dict[str, Any]
ImportanceDict = dict[str, Any]
LoanDict = dict[str, Any]

# Protocols for type checking (only exist during static analysis)
if TYPE_CHECKING:
    class _XGBRegressorProtocol:
        def fit(self, X: Any, y: Any, **kwargs: Any) -> Any: ...
        def predict(self, X: Any, **kwargs: Any) -> np.ndarray[Any, Any]: ...
        def save_model(self, fname: str, **kwargs: Any) -> None: ...
        def load_model(self, fname: str, **kwargs: Any) -> None: ...

    class _TreeExplainerProtocol:
        def shap_values(self, X: Any) -> Any: ...
else:
    _XGBRegressorProtocol = Any
    _TreeExplainerProtocol = Any

# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def clamp(value: float, lower: float, upper: float) -> float:
    return min(upper, max(lower, value))

def generate_synthetic_dataset(rows: int = 10_000, seed: int = 42) -> pd.DataFrame:
    rng = np.random.default_rng(seed)

    income = rng.lognormal(mean=10.55, sigma=0.45, size=rows).clip(8_000, 180_000)
    expenses_ratio = rng.normal(0.62, 0.16, size=rows).clip(0.2, 1.25)
    expenses = income * expenses_ratio
    savings = (income * rng.beta(2.2, 5.5, size=rows)).clip(0, 80_000)
    upi_transactions = rng.poisson(lam=68, size=rows).clip(0, 260)
    business_age = rng.gamma(shape=2.0, scale=2.3, size=rows).clip(0, 30)
    weather_score = rng.normal(67, 18, size=rows).clip(0, 100)

    savings_rate = savings / np.maximum(income, 1)
    expense_ratio = expenses / np.maximum(income, 1)
    weather_penalty = (100 - weather_score) / 100

    logit = (
        -0.25
        + expense_ratio * 2.6
        - np.log1p(income) * 0.12
        - savings_rate * 2.2
        - np.log1p(upi_transactions) * 0.22
        - business_age * 0.09
        + weather_penalty * 1.15
        + rng.normal(0, 0.18, size=rows)
    )
    default_probability = 1 / (1 + np.exp(-logit))

    return pd.DataFrame(
        {
            "income": income.round(2),
            "expenses": expenses.round(2),
            "savings": savings.round(2),
            "upi_transactions": upi_transactions,
            "business_age": business_age.round(2),
            "weather_score": weather_score.round(2),
            "default_probability": default_probability.clip(0.02, 0.95),
        }
    )

# ---------------------------------------------------------------------------
# Model
# ---------------------------------------------------------------------------

class QuantForgeModel:
    def __init__(self) -> None:
        self.model: _XGBRegressorProtocol | None = None
        self.explainer: _TreeExplainerProtocol | None = None
        self.metrics: dict[str, Any] | None = None
        self.feature_importance: dict[str, Any] | None = None
        self.model_metadata: dict[str, Any] | None = None

        self.artifact_path = Path(
            os.getenv("MODEL_ARTIFACT_PATH", "artifacts/xgb_trust_score_model.json")
        )
        self.explainer_path = self.artifact_path.parent / "shap_explainer.pkl"
        self.metrics_path = self.artifact_path.parent / "model_metrics.json"
        self.importance_path = self.artifact_path.parent / "feature_importance.json"
        self.metadata_path = self.artifact_path.parent / "model_metadata.json"

    def load_or_train(self) -> None:
        self.artifact_path.parent.mkdir(parents=True, exist_ok=True)
        if self._can_load_artifacts():
            self._load_artifacts()
            logger.info("✓ Loaded pre-trained model and artifacts")
        else:
            logger.warning("⚠️  Artifacts not found; training new model")
            self._train_new_model()

    def is_ready(self) -> bool:
        return self.model is not None and self.explainer is not None

    def get_model_stats(self) -> StatsDict:
        return {
            "has_metrics": self.metrics is not None,
            "metrics": self.metrics or {},
            "feature_importance": self.feature_importance or {},
            "metadata": self.model_metadata or {},
        }

    def _can_load_artifacts(self) -> bool:
        required = [self.artifact_path, self.explainer_path, self.metrics_path]
        return all(p.exists() for p in required)

    def _load_artifacts(self) -> None:
        # Cast to Any to avoid "Unknown Member" errors during instantiation
        xgb_instance = cast(Any, XGBRegressor())
        xgb_instance.load_model(str(self.artifact_path))
        self.model = cast(_XGBRegressorProtocol, xgb_instance)

        with open(self.explainer_path, "rb") as f:
            self.explainer = cast(_TreeExplainerProtocol, pickle.load(f))

        if self.metrics_path.exists():
            with open(self.metrics_path) as f:
                self.metrics = cast(dict[str, Any], json.load(f))

        if self.importance_path.exists():
            with open(self.importance_path) as f:
                self.feature_importance = cast(dict[str, Any], json.load(f))

        if self.metadata_path.exists():
            with open(self.metadata_path) as f:
                self.model_metadata = cast(dict[str, Any], json.load(f))

    def _train_new_model(self) -> None:
        logger.warning("Training model from scratch — this may take a moment …")
        rows = int(os.getenv("TRAINING_ROWS", "10000"))
        dataset = generate_synthetic_dataset(rows)

        xgb_instance = cast(Any, XGBRegressor(
            n_estimators=120,
            max_depth=4,
            learning_rate=0.06,
            subsample=0.9,
            colsample_bytree=0.9,
            objective="reg:squarederror",
            random_state=42,
        ))
        
        xgb_instance.fit(dataset[FEATURES], dataset["default_probability"])
        xgb_instance.save_model(str(self.artifact_path))
        self.model = cast(_XGBRegressorProtocol, xgb_instance)

        rng = np.random.default_rng(42)
        bg_size = min(100, len(dataset) // 10)
        bg_idx = rng.choice(len(dataset), size=bg_size, replace=False)
        background_data = dataset.iloc[bg_idx][FEATURES]

        # Use cast(Any, ...) to call shap.TreeExplainer safely
        explainer_instance = cast(Any, shap).TreeExplainer(
            self.model, data=background_data, model_output="raw"
        )
        self.explainer = cast(_TreeExplainerProtocol, explainer_instance)

        with open(self.explainer_path, "wb") as f:
            pickle.dump(self.explainer, f)

        logger.info("✓ Trained and saved new model to %s", self.artifact_path)

    def predict(self, payload: PredictionInput) -> dict[str, Any]:
        if not self.is_ready():
            self.load_or_train()

        if not self.is_ready():
            raise RuntimeError("Model or explainer could not be initialised.")

        # Type guards for Pylance
        assert self.model is not None
        assert self.explainer is not None

        frame = self._frame(payload)

        # Core scoring
        raw_preds = self.model.predict(frame)
        raw_prob = float(raw_preds[0])
        default_prob = clamp(raw_prob, 0.02, 0.95)
        trust_score = int(round(clamp(900 - default_prob * 600, 300, 900)))
        approval_prob = round(clamp(1 - default_prob, 0.05, 0.98), 3)

        if trust_score >= 701:
            risk_category, recommendation = "Low Risk", "Approve with standard monitoring"
        elif trust_score >= 501:
            risk_category, recommendation = "Medium Risk", "Approve smaller ticket or route to manual review"
        else:
            risk_category, recommendation = "High Risk", "Manual review recommended before lending"

        row_values = self._extract_shap_row(frame)
        positive_factors, negative_factors = self._factor_lists(row_values)

        return {
            "trust_score": trust_score,
            "risk_category": risk_category,
            "approval_probability": approval_prob,
            "default_probability": round(default_prob, 4),
            "recommendation": recommendation,
            "loan_recommendation": self._loan_recommendation(
                payload, trust_score, approval_prob, risk_category
            ),
            "positive_factors": positive_factors,
            "negative_factors": negative_factors,
            "feature_importance": self._importance(row_values),
        }

    def _frame(self, payload: PredictionInput) -> pd.DataFrame:
        return pd.DataFrame([{f: getattr(payload, f) for f in FEATURES}])

    def _extract_shap_row(self, frame: pd.DataFrame) -> np.ndarray[Any, Any]:
        assert self.explainer is not None
        raw: Any = self.explainer.shap_values(frame)

        if isinstance(raw, list):
            arr = np.array(raw[0], dtype=float)
        else:
            arr = np.array(raw, dtype=float)

        if arr.ndim == 2:
            arr = arr[0]
            
        if arr.shape[0] != len(FEATURES):
            raise RuntimeError(f"SHAP mismatch: got {arr.shape[0]}, expected {len(FEATURES)}.")

        return arr

    def _factor_lists(
        self, shap_values: np.ndarray[Any, Any]
    ) -> tuple[list[FactorDict], list[FactorDict]]:
        factors: list[dict[str, Any]] = []
        for idx, feature in enumerate(FEATURES):
            shap_v = float(shap_values[idx])
            direction = "positive" if shap_v < 0 else "negative"
            factors.append({
                "feature": feature,
                "label": LABELS[feature],
                "impact": round(abs(shap_v) * 100, 2),
                "direction": direction,
            })

        def _top3(direction: str) -> list[FactorDict]:
            subset = [f for f in factors if f["direction"] == direction]
            return [
                {k: v for k, v in f.items() if k != "direction"}
                for f in sorted(subset, key=lambda f: float(f["impact"]), reverse=True)
            ][:3]

        return _top3("positive"), _top3("negative")

    def _importance(self, shap_values: np.ndarray[Any, Any]) -> list[ImportanceDict]:
        absolute = np.abs(shap_values)
        total = float(np.sum(absolute)) or 1.0
        data: list[ImportanceDict] = [
            {
                "feature": feature,
                "label": LABELS[feature],
                "importance": round(float(absolute[idx] / total), 3),
            }
            for idx, feature in enumerate(FEATURES)
        ]
        return sorted(data, key=lambda x: float(x["importance"]), reverse=True)

    def _loan_recommendation(
        self,
        payload: PredictionInput,
        trust_score: int,
        approval_probability: float,
        risk_category: str,
    ) -> LoanDict:
        monthly_capacity = max(0.0, payload.income * 0.28 + payload.savings * 0.08)
        multiplier = 10 if risk_category == "Low Risk" else 6 if risk_category == "Medium Risk" else 3
        cap = int(round(monthly_capacity * multiplier))
        requested = int(payload.desired_loan_amount or cap)

        if risk_category == "Low Risk":
            amount, interest, tenure = max(10_000, min(requested, cap, 600_000)), 11.5, 24
        elif risk_category == "Medium Risk":
            amount, interest, tenure = max(10_000, min(requested, cap, 250_000)), 16.5, 18
        else:
            amount, interest, tenure = max(5_000, min(requested, cap, 75_000)), 23.5, 9

        rationale = (
            "Strong alternative-data profile supports growth capital." if trust_score >= 701
            else "Moderate profile supports cautious smaller-ticket lending." if trust_score >= 501
            else "High-risk profile should be reviewed manually."
        )

        return {
            "loan_amount": amount,
            "interest_rate": interest,
            "tenure": tenure,
            "confidence": approval_probability,
            "rationale": rationale,
        }

model = QuantForgeModel()