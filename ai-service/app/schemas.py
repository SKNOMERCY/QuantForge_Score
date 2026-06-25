"""
Pydantic v2 schemas for request / response validation.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# REQUEST
# ---------------------------------------------------------------------------


class PredictionInput(BaseModel):
    """Borrower application data for trust scoring."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "income": 45000,
                "expenses": 28000,
                "savings": 25000,
                "upi_transactions": 87,
                "business_age": 3.5,
                "weather_score": 72,
                "desired_loan_amount": 200000,
            }
        }
    )

    income: float = Field(ge=0, description="Monthly income (₹)")
    expenses: float = Field(ge=0, description="Monthly expenses (₹)")
    savings: float = Field(ge=0, description="Total savings (₹)")
    upi_transactions: int = Field(ge=0, description="Monthly UPI transactions")
    business_age: float = Field(ge=0, description="Years in business")
    weather_score: float = Field(ge=0, le=100, description="Regional weather stability (0–100)")
    desired_loan_amount: float | None = Field(
        default=None,
        ge=0,
        description="Requested loan amount (₹, optional)",
    )


# ---------------------------------------------------------------------------
# RESPONSE — sub-models
# ---------------------------------------------------------------------------


class Factor(BaseModel):
    """Feature contribution to the trust score (positive or negative)."""

    feature: str = Field(description="Feature name (e.g. 'income')")
    label: str = Field(description="Human-readable label")
    impact: float = Field(
        ge=0,
        description=(
            "Absolute SHAP contribution scaled to percentage points "
            "(abs(shap_value) × 100). Higher = stronger influence."
        ),
    )


class FeatureImportance(BaseModel):
    """Normalised feature importance (sums to 1.0 across all features)."""

    feature: str = Field(description="Feature name")
    label: str = Field(description="Human-readable label")
    importance: float = Field(ge=0, le=1, description="Importance share (0–1)")


class LoanRecommendation(BaseModel):
    """Recommended loan terms derived from risk tier and repayment capacity."""

    loan_amount: int = Field(gt=0, description="Recommended loan amount (₹)")
    interest_rate: float = Field(gt=0, description="Annual interest rate (%)")
    tenure: int = Field(gt=0, description="Loan tenure (months)")
    confidence: float = Field(ge=0, le=1, description="Approval confidence (0–1)")
    rationale: str = Field(description="Plain-language rationale for these terms")


# ---------------------------------------------------------------------------
# RESPONSE — root model
# ---------------------------------------------------------------------------


class PredictionOutput(BaseModel):
    """Complete trust-scoring output with explainability."""

    model_config = ConfigDict(
        json_schema_extra={
            "example": {
                "trust_score": 720,
                "risk_category": "Low Risk",
                "approval_probability": 0.82,
                "default_probability": 0.18,
                "recommendation": "Approve with standard monitoring",
                "loan_recommendation": {
                    "loan_amount": 300000,
                    "interest_rate": 11.5,
                    "tenure": 24,
                    "confidence": 0.82,
                    "rationale": "Strong alternative-data profile supports growth capital.",
                },
                "positive_factors": [
                    {"feature": "income", "label": "Stable Income", "impact": 35.0},
                    {"feature": "savings", "label": "Savings Buffer", "impact": 28.0},
                    {"feature": "business_age", "label": "Business Vintage", "impact": 12.0},
                ],
                "negative_factors": [
                    {"feature": "weather_score", "label": "Regional Weather Stability", "impact": 8.0},
                ],
                "feature_importance": [
                    {"feature": "income", "label": "Stable Income", "importance": 0.35},
                    {"feature": "savings", "label": "Savings Buffer", "importance": 0.28},
                    {"feature": "expenses", "label": "Expense Discipline", "importance": 0.22},
                    {"feature": "upi_transactions", "label": "Transaction Consistency", "importance": 0.10},
                    {"feature": "business_age", "label": "Business Vintage", "importance": 0.03},
                    {"feature": "weather_score", "label": "Regional Weather Stability", "importance": 0.02},
                ],
            }
        }
    )

    # Core score
    trust_score: int = Field(ge=300, le=900, description="Trust Score (300–900, higher = safer)")
    risk_category: str = Field(description="Risk tier: 'Low Risk', 'Medium Risk', or 'High Risk'")

    # Probabilities
    approval_probability: float = Field(ge=0, le=1, description="Probability of repayment (0–1)")
    default_probability: float = Field(ge=0, le=1, description="Probability of default (0–1)")

    # Recommendations
    recommendation: str = Field(description="Short lending recommendation")
    loan_recommendation: LoanRecommendation

    # Explainability
    positive_factors: list[Factor] = Field(
        description="Top factors improving the score (up to 3, highest impact first)"
    )
    negative_factors: list[Factor] = Field(
        description="Top factors reducing the score (up to 3, highest impact first)"
    )
    feature_importance: list[FeatureImportance] = Field(
        description="All features ranked by normalised SHAP importance"
    )