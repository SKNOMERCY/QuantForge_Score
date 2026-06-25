from __future__ import annotations

"""
QuantForge Score - Model Training Pipeline

Generates synthetic borrower data, trains XGBoost Trust Score model,
validates performance, computes SHAP explanations, and exports artifacts.

Usage:
    python train_model.py                    # Default: 10k rows, seed 42
    python train_model.py --rows 50000       # Custom dataset size
    python train_model.py --seed 123         # Custom random seed
    python train_model.py --no-validation    # Skip test set validation
"""

import argparse
import json
import logging
import pickle
import sys
import time
from collections.abc import Callable
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Protocol, cast

import numpy as np
import pandas as pd
import shap as _shap  # pyright: ignore[reportMissingImports, reportUnknownVariableType]
from numpy.typing import NDArray
from sklearn.metrics import (
    accuracy_score,
    auc,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_curve,
)
from sklearn.model_selection import (
    cross_val_score as _cross_val_score,  # pyright: ignore[reportUnknownVariableType]
    train_test_split as _train_test_split,  # pyright: ignore[reportUnknownVariableType]
)
from xgboost import XGBRegressor as _XGBRegressor  # pyright: ignore[reportMissingImports, reportUnknownVariableType]

from app.model import FEATURES, generate_synthetic_dataset

# ============================================================================
# TYPE HELPERS
# ============================================================================

FloatArray = NDArray[np.float64]
IntArray = NDArray[np.int_]
MetricValue = float | int
MetricsDict = dict[str, MetricValue]
AnyCallable = Callable[..., Any]


class XGBRegressorProtocol(Protocol):
    def fit(self, X: Any, y: Any, **kwargs: Any) -> Any: ...

    def predict(self, X: Any, **kwargs: Any) -> FloatArray: ...

    def save_model(self, fname: str, **kwargs: Any) -> None: ...


class TreeExplainerProtocol(Protocol):
    def shap_values(self, X: Any) -> Any: ...


_cross_val_score_fn: AnyCallable = cast(AnyCallable, _cross_val_score)
_train_test_split_fn: AnyCallable = cast(AnyCallable, _train_test_split)
_xgb_regressor_cls: AnyCallable = cast(AnyCallable, _XGBRegressor)
_shap_module: Any = cast(Any, _shap)


def _new_xgb_regressor(**kwargs: Any) -> XGBRegressorProtocol:
    """Create an XGBRegressor while shielding Pylance from untyped xgboost."""
    return cast(XGBRegressorProtocol, _xgb_regressor_cls(**kwargs))


def _typed_cross_val_score(
    estimator: Any,
    X: pd.DataFrame,
    y: FloatArray,
    *,
    cv: int,
    scoring: str,
    n_jobs: int,
) -> FloatArray:
    """Typed wrapper around sklearn.model_selection.cross_val_score."""
    raw_scores: Any = _cross_val_score_fn(
        estimator,
        X,
        y,
        cv=cv,
        scoring=scoring,
        n_jobs=n_jobs,
    )
    return np.asarray(raw_scores, dtype=float)


def _typed_train_test_split(
    X: pd.DataFrame,
    y: pd.Series,
    *,
    test_size: float,
    random_state: int,
) -> tuple[pd.DataFrame, pd.DataFrame, pd.Series, pd.Series]:
    """Typed wrapper around sklearn.model_selection.train_test_split."""
    raw_split: Any = _train_test_split_fn(
        X,
        y,
        test_size=test_size,
        random_state=random_state,
    )

    split_tuple = cast(tuple[Any, Any, Any, Any], tuple(raw_split))
    X_train, X_test, y_train, y_test = split_tuple

    return (
        cast(pd.DataFrame, X_train),
        cast(pd.DataFrame, X_test),
        cast(pd.Series, y_train),
        cast(pd.Series, y_test),
    )


# ============================================================================
# LOGGING CONFIGURATION
# ============================================================================

ARTIFACT_DIR = Path("artifacts")
ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(message)s",
    handlers=[
        logging.FileHandler(
            ARTIFACT_DIR / "training.log",
            mode="a",
            encoding="utf-8",
        ),
        logging.StreamHandler(sys.stdout),
    ],
)

logger = logging.getLogger(__name__)


# ============================================================================
# TRAINING PIPELINE
# ============================================================================


def validate_synthetic_data(df: pd.DataFrame) -> None:
    """Validate synthetic dataset quality."""
    logger.info("Validating synthetic data quality...")

    nan_count = int(df.isnull().sum().sum())
    if nan_count > 0:
        logger.warning("⚠️  Found %s NaN values in dataset", nan_count)

    for feature in FEATURES:
        min_val = float(df[feature].min())
        max_val = float(df[feature].max())
        logger.info("  %s: min=%.2f, max=%.2f", feature, min_val, max_val)

    default_prob_mean = float(df["default_probability"].mean())
    logger.info("  Average default probability: %.3f", default_prob_mean)

    if default_prob_mean < 0.1 or default_prob_mean > 0.9:
        logger.warning(
            "⚠️  Extreme default probability distribution: %.3f",
            default_prob_mean,
        )


def calculate_metrics(
    y_true: IntArray,
    y_pred_binary: IntArray,
    y_pred_proba: FloatArray,
) -> MetricsDict:
    """Calculate classification metrics."""
    accuracy = float(accuracy_score(y_true, y_pred_binary))
    precision = float(precision_score(y_true, y_pred_binary, zero_division=0))
    recall = float(recall_score(y_true, y_pred_binary, zero_division=0))
    f1 = float(f1_score(y_true, y_pred_binary, zero_division=0))

    roc_parts = cast(tuple[Any, Any, Any], roc_curve(y_true, y_pred_proba))
    fpr: FloatArray = np.asarray(roc_parts[0], dtype=float)
    tpr: FloatArray = np.asarray(roc_parts[1], dtype=float)
    roc_auc = float(auc(fpr, tpr))

    cm: IntArray = np.asarray(
        confusion_matrix(y_true, y_pred_binary, labels=[0, 1]),
        dtype=np.int_,
    )

    tn = int(cm[0, 0])
    fp = int(cm[0, 1])
    fn = int(cm[1, 0])
    tp = int(cm[1, 1])

    specificity = float(tn / (tn + fp)) if (tn + fp) > 0 else 0.0

    return {
        "accuracy": accuracy,
        "precision": precision,
        "recall": recall,
        "f1_score": f1,
        "roc_auc": roc_auc,
        "specificity": specificity,
        "true_negatives": tn,
        "false_positives": fp,
        "false_negatives": fn,
        "true_positives": tp,
    }


def train_and_validate(
    X_train: pd.DataFrame,
    y_train: pd.Series,
    X_test: pd.DataFrame,
    y_test: pd.Series,
    skip_validation: bool = False,
) -> tuple[XGBRegressorProtocol, dict[str, Any]]:
    """Train XGBoost model with cross-validation."""
    logger.info("=" * 70)
    logger.info("TRAINING XGBOOST MODEL")
    logger.info("=" * 70)

    xgb_model = _new_xgb_regressor(
        n_estimators=120,
        max_depth=4,
        learning_rate=0.06,
        subsample=0.9,
        colsample_bytree=0.9,
        objective="reg:squarederror",
        random_state=42,
        verbosity=0,
    )

    y_train_array: FloatArray = y_train.to_numpy(dtype=float)

    start_time = time.time()

    logger.info("Running 5-fold cross-validation...")
    cv_scores: FloatArray = _typed_cross_val_score(
        xgb_model,
        X_train,
        y_train_array,
        cv=5,
        scoring="neg_mean_squared_error",
        n_jobs=-1,
    )

    cv_rmse: FloatArray = np.asarray(np.sqrt(-cv_scores), dtype=float)
    cv_rmse_mean = float(cv_rmse.mean())
    cv_rmse_std = float(cv_rmse.std())

    logger.info("  CV RMSE: %.4f (+/- %.4f)", cv_rmse_mean, cv_rmse_std)

    logger.info("Training on full training set...")
    xgb_model.fit(X_train, y_train_array, verbose=False)

    training_time = time.time() - start_time
    logger.info("✓ Training completed in %.1fs", training_time)

    metrics: dict[str, Any] = {}

    if not skip_validation and len(X_test) > 0:
        logger.info("=" * 70)
        logger.info("VALIDATION METRICS")
        logger.info("=" * 70)

        y_test_array: FloatArray = y_test.to_numpy(dtype=float)

        raw_predictions: FloatArray = xgb_model.predict(X_test)
        y_pred_proba: FloatArray = np.asarray(raw_predictions, dtype=float).clip(
            0.02,
            0.95,
        )
        y_pred_binary: IntArray = (y_pred_proba > 0.5).astype(np.int_)
        y_test_binary: IntArray = (y_test_array > 0.5).astype(np.int_)

        metrics = dict(
            calculate_metrics(
                y_test_binary,
                y_pred_binary,
                y_pred_proba,
            )
        )

        logger.info("  Accuracy:     %.4f", float(metrics["accuracy"]))
        logger.info("  Precision:    %.4f", float(metrics["precision"]))
        logger.info("  Recall:       %.4f", float(metrics["recall"]))
        logger.info("  F1-Score:     %.4f", float(metrics["f1_score"]))
        logger.info("  ROC-AUC:      %.4f", float(metrics["roc_auc"]))
        logger.info("  Specificity:  %.4f", float(metrics["specificity"]))
        logger.info("  Confusion Matrix:")
        logger.info(
            "    TN=%s, FP=%s",
            int(metrics["true_negatives"]),
            int(metrics["false_positives"]),
        )
        logger.info(
            "    FN=%s, TP=%s",
            int(metrics["false_negatives"]),
            int(metrics["true_positives"]),
        )

    return xgb_model, metrics


def compute_shap_values(
    xgb_model: XGBRegressorProtocol,
    X_train: pd.DataFrame,
    X_test: pd.DataFrame,
    *,
    seed: int,
) -> tuple[TreeExplainerProtocol, FloatArray, pd.DataFrame]:
    """Compute SHAP values and save background data."""
    logger.info("=" * 70)
    logger.info("COMPUTING SHAP EXPLAINER")
    logger.info("=" * 70)

    rng = np.random.default_rng(seed)

    background_size = min(100, max(1, len(X_train) // 10))
    background_indices = rng.choice(
        len(X_train),
        size=background_size,
        replace=False,
    )

    background_data: pd.DataFrame = X_train.iloc[background_indices].copy()

    logger.info(
        "Creating TreeExplainer with %s background samples...",
        len(background_data),
    )

    explainer = cast(
        TreeExplainerProtocol,
        _shap_module.TreeExplainer(
            xgb_model,
            data=background_data,
            model_output="raw",
        ),
    )

    logger.info("Computing SHAP values for %s test samples...", len(X_test))

    raw_shap_values: Any = explainer.shap_values(X_test)

    if isinstance(raw_shap_values, list):
        shap_values: FloatArray = np.asarray(raw_shap_values[0], dtype=float)
    else:
        shap_values = np.asarray(raw_shap_values, dtype=float)

    if shap_values.ndim == 1:
        shap_values = shap_values.reshape(1, -1)

    if shap_values.ndim != 2:
        raise RuntimeError(
            f"Unexpected SHAP value shape {shap_values.shape}; expected 2D array."
        )

    background_data.to_csv(ARTIFACT_DIR / "shap_background_data.csv", index=False)
    logger.info("✓ Saved SHAP background data to artifacts/shap_background_data.csv")

    return explainer, shap_values, background_data


def compute_global_feature_importance(shap_values: FloatArray) -> dict[str, float]:
    """Compute global feature importance from SHAP values."""
    logger.info("Computing global feature importance...")

    importance: FloatArray = np.asarray(np.abs(shap_values).mean(axis=0), dtype=float)

    importance_dict: dict[str, float] = {
        feature: float(importance[i]) for i, feature in enumerate(FEATURES)
    }

    sorted_importance = sorted(
        importance_dict.items(),
        key=lambda item: item[1],
        reverse=True,
    )

    for feature, score in sorted_importance:
        logger.info("  %s: %.4f", feature, score)

    return importance_dict


def save_artifacts(
    xgb_model: XGBRegressorProtocol,
    explainer: TreeExplainerProtocol,
    metrics: dict[str, Any],
    feature_importance: dict[str, float],
    training_metadata: dict[str, Any],
) -> None:
    """Save all training artifacts."""
    logger.info("=" * 70)
    logger.info("SAVING ARTIFACTS")
    logger.info("=" * 70)

    ARTIFACT_DIR.mkdir(parents=True, exist_ok=True)

    model_path = ARTIFACT_DIR / "xgb_trust_score_model.json"
    xgb_model.save_model(str(model_path))
    logger.info("✓ Saved XGBoost model to %s", model_path)

    explainer_path = ARTIFACT_DIR / "shap_explainer.pkl"
    with open(explainer_path, "wb") as f:
        pickle.dump(explainer, f)
    logger.info("✓ Saved SHAP explainer to %s", explainer_path)

    metrics_path = ARTIFACT_DIR / "model_metrics.json"
    with open(metrics_path, "w", encoding="utf-8") as f:
        json.dump(metrics, f, indent=2)
    logger.info("✓ Saved metrics to %s", metrics_path)

    importance_path = ARTIFACT_DIR / "feature_importance.json"
    with open(importance_path, "w", encoding="utf-8") as f:
        json.dump(feature_importance, f, indent=2)
    logger.info("✓ Saved feature importance to %s", importance_path)

    metadata_path = ARTIFACT_DIR / "model_metadata.json"
    with open(metadata_path, "w", encoding="utf-8") as f:
        json.dump(training_metadata, f, indent=2)
    logger.info("✓ Saved metadata to %s", metadata_path)


def main() -> None:
    """Main training pipeline."""
    parser = argparse.ArgumentParser(
        description="Train QuantForge Score XGBoost model"
    )
    parser.add_argument(
        "--rows",
        type=int,
        default=10_000,
        help="Number of synthetic rows (default: 10,000)",
    )
    parser.add_argument(
        "--seed",
        type=int,
        default=42,
        help="Random seed for reproducibility (default: 42)",
    )
    parser.add_argument(
        "--test-size",
        type=float,
        default=0.2,
        help="Test set proportion (default: 0.2)",
    )
    parser.add_argument(
        "--no-validation",
        action="store_true",
        help="Skip test set validation",
    )

    args = cast(Any, parser.parse_args())

    rows = int(args.rows)
    seed = int(args.seed)
    test_size = float(args.test_size)
    no_validation = bool(args.no_validation)

    logger.info("=" * 70)
    logger.info("QUANTFORGE SCORE - MODEL TRAINING PIPELINE")
    logger.info("=" * 70)
    logger.info("Rows: %,d", rows)
    logger.info("Seed: %s", seed)
    logger.info("Test Size: %.1f%%", test_size * 100)

    pipeline_start = time.time()

    try:
        logger.info("=" * 70)
        logger.info("GENERATING SYNTHETIC DATA")
        logger.info("=" * 70)

        dataset = generate_synthetic_dataset(rows=rows, seed=seed)
        logger.info("✓ Generated %,d synthetic borrower records", len(dataset))

        validate_synthetic_data(dataset)

        csv_path = ARTIFACT_DIR / "synthetic_borrowers.csv"
        dataset.to_csv(csv_path, index=False)
        logger.info("✓ Saved synthetic data to %s", csv_path)

        logger.info("=" * 70)
        logger.info("SPLITTING DATA")
        logger.info("=" * 70)

        X: pd.DataFrame = dataset[FEATURES].copy()
        y: pd.Series[Any] = dataset["default_probability"]

        X_train, X_test, y_train, y_test = _typed_train_test_split(
            X,
            y,
            test_size=test_size,
            random_state=seed,
        )

        logger.info(
            "  Training set: %,d samples (%.0f%%)",
            len(X_train),
            (1 - test_size) * 100,
        )
        logger.info(
            "  Test set:     %,d samples (%.0f%%)",
            len(X_test),
            test_size * 100,
        )

        xgb_model, metrics = train_and_validate(
            X_train,
            y_train,
            X_test,
            y_test,
            skip_validation=no_validation,
        )

        explainer, shap_values, background_data = compute_shap_values(
            xgb_model,
            X_train,
            X_test,
            seed=seed,
        )

        feature_importance = compute_global_feature_importance(shap_values)

        training_metadata: dict[str, Any] = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "rows": rows,
            "seed": seed,
            "test_size": test_size,
            "hyperparameters": {
                "n_estimators": 120,
                "max_depth": 4,
                "learning_rate": 0.06,
                "subsample": 0.9,
                "colsample_bytree": 0.9,
                "objective": "reg:squarederror",
            },
            "features": list(FEATURES),
            "background_samples": len(background_data),
        }

        save_artifacts(
            xgb_model,
            explainer,
            metrics,
            feature_importance,
            training_metadata,
        )

        pipeline_time = time.time() - pipeline_start

        logger.info("=" * 70)
        logger.info("✓ TRAINING COMPLETE in %.1fs", pipeline_time)
        logger.info("=" * 70)

    except Exception as exc:
        logger.error("❌ TRAINING FAILED: %s", exc, exc_info=True)
        sys.exit(1)


if __name__ == "__main__":
    main()