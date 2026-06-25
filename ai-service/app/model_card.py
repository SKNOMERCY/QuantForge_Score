"""
QuantForge Score - Model Card

Generates a comprehensive model card for transparency and auditability.
Reference: https://modelcards.withgoogle.com/
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

# Typed alias — the model card is a free-form nested structure.
ModelCardDict = dict[str, Any]


def _load_json(path: Path) -> dict[str, Any]:
    """Load a JSON file; return an empty dict if the file is missing."""
    if not path.exists():
        return {}
    with open(path) as f:
        result: dict[str, Any] = json.load(f)
        return result


# ---------------------------------------------------------------------------
# Card generation
# ---------------------------------------------------------------------------


def generate_model_card(artifacts_dir: str = "artifacts") -> ModelCardDict:
    """Return a model-card dict populated from saved artifact files."""
    artifact_path = Path(artifacts_dir)

    metrics: dict[str, Any] = _load_json(artifact_path / "model_metrics.json")
    feature_importance: dict[str, Any] = _load_json(artifact_path / "feature_importance.json")
    metadata: dict[str, Any] = _load_json(artifact_path / "model_metadata.json")

    # Use timezone-aware UTC timestamp (datetime.utcnow() is deprecated in Python 3.12+)
    fallback_ts: str = datetime.now(tz=timezone.utc).isoformat()

    return {
        "model_details": {
            "name": "QuantForge Trust Score Model",
            "type": "XGBoost Regressor (outputs default probability)",
            "version": "1.0.0",
            "description": (
                "Alternative credit scoring model that predicts default probability (0–1) "
                "and converts it to a Trust Score (300–900)."
            ),
            "created": metadata.get("timestamp", fallback_ts),
            "framework": "XGBoost",
            "hyperparameters": metadata.get("hyperparameters", {}),
        },
        "model_purpose": {
            "goal": (
                "Provide explainable credit scores for underserved borrowers "
                "using alternative data."
            ),
            "use_cases": [
                "Alternative credit scoring for MFIs and NBFCs",
                "Risk assessment for rural and underserved populations",
                "Loan underwriting with transparency via SHAP",
            ],
            "out_of_scope": [
                "Traditional credit scoring (use FICO/Experian for the prime market)",
                "Legal/regulatory compliance decisions (must be reviewed manually)",
                "Identity verification (use a dedicated KYC system)",
            ],
        },
        "training_data": {
            "data_source": "Synthetically generated from realistic behavioral patterns",
            "data_size": f"{metadata.get('rows', 10_000):,} samples",
            "features": metadata.get("features", []),
            "target": "default_probability (clipped to 0.02–0.95)",
            "preprocessing": [
                "Log-normal income distribution (realistic for emerging markets)",
                "Beta-distributed expense ratios",
                "Poisson-distributed transaction counts",
                "Gaussian noise injection for realistic variance",
            ],
            "imbalance": "Baseline default rate ~35–50% (tunable via random seed)",
        },
        "model_performance": {
            "test_metrics": metrics,
            "interpretation": (
                "Model targets ~85–90% accuracy with balanced precision/recall. "
                "Generalisation quality depends on how well synthetic distributions "
                "match production data — monitor closely after deployment."
            ),
            "performance_by_risk_category": {
                "low_risk": "High recall — maximise identification of creditworthy borrowers",
                "high_risk": "High precision — minimise false positives before manual review",
                "medium_risk": "Moderate performance — interpretability is most critical here",
            },
        },
        "explainability": {
            "method": "SHAP (SHapley Additive exPlanations)",
            "approach": "TreeExplainer for XGBoost (fast, exact, consistent)",
            "background_data_size": metadata.get("background_samples", 100),
            "sign_convention": (
                "Model output is default_probability. "
                "Negative SHAP → lower default risk → positive for borrower. "
                "Positive SHAP → higher default risk → negative for borrower."
            ),
            "interpretation": {
                "positive_factors": "Features that lower default risk (improve Trust Score)",
                "negative_factors": "Features that raise default risk (reduce Trust Score)",
                "feature_importance": feature_importance,
            },
            "compliance": (
                "SHAP values support interpretability requirements under "
                "EU AI Act, RBI guidelines, and similar frameworks."
            ),
        },
        "bias_and_fairness": {
            "potential_biases": [
                "Income-skewed: heavy reliance on income may disadvantage informal workers",
                "Geographic: weather score may proxy for regional socioeconomic factors",
                "Digital divide: UPI transaction count favours digitally-active users",
            ],
            "mitigations": [
                "Business age and savings behaviour add signals less correlated with demographics",
                "SHAP transparency enables auditing for discriminatory feature influence",
                "Stratified evaluation across gender, age, and region recommended before production",
            ],
            "fairness_testing": (
                "Recommended: compute Equal Opportunity Difference and Demographic Parity "
                "across gender, age band, and geographic region."
            ),
        },
        "limitations": [
            "Synthetic training data: real-world performance may differ significantly",
            "Potential feature leakage: income-savings correlation is learned from the generation process",
            "No temporal dynamics: assumes static borrower profiles (no lifecycle modelling)",
            "Sparse geographic signal: weather score is the only regional indicator",
            "Missing data types: no employment verification, collateral, or credit-bureau data",
        ],
        "recommendations": [
            "Collect real, anonymised, consent-based borrower data before production deployment",
            "Require manual review for high-value decisions (above a configurable loan threshold)",
            "Monitor prediction drift monthly; retrain if real default rates shift by >5 pp",
            "Run quarterly bias audits stratified by region, gender, and age",
            "A/B test against a baseline model; track approval rate and realised default rate",
        ],
        "contact": {
            "model_developer": "QuantForge AI Team",
            "support_email": "support@quantforge.demo",
            "documentation": "See docs/ARCHITECTURE.md for system design",
        },
    }


# ---------------------------------------------------------------------------
# Output helpers
# ---------------------------------------------------------------------------


def print_model_card(artifacts_dir: str = "artifacts") -> None:
    """Pretty-print the model card to stdout."""
    card = generate_model_card(artifacts_dir)
    separator = "=" * 80
    print(f"\n{separator}\nQUANTFORGE SCORE — MODEL CARD\n{separator}\n")
    print(json.dumps(card, indent=2, default=str))
    print(f"\n{separator}\nEND MODEL CARD\n{separator}\n")


def export_model_card_json(artifacts_dir: str = "artifacts") -> Path:
    """
    Serialise the model card to JSON and write it to the artifacts directory.

    Returns the output path so callers can log or display it.
    """
    card = generate_model_card(artifacts_dir)
    output_path = Path(artifacts_dir) / "model_card.json"
    output_path.parent.mkdir(parents=True, exist_ok=True)

    with open(output_path, "w") as f:
        json.dump(card, f, indent=2, default=str)

    print(f"✓ Model card exported to {output_path}")
    return output_path


# ---------------------------------------------------------------------------
# CLI entry point
# ---------------------------------------------------------------------------

if __name__ == "__main__":
    print_model_card()
    export_model_card_json()