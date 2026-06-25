from contextlib import asynccontextmanager
from typing import Any, AsyncIterator

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.model import model
from app.schemas import PredictionInput, PredictionOutput

import os

# ---------------------------------------------------------------------------
# Lifespan (replaces deprecated @app.on_event("startup"))
# ---------------------------------------------------------------------------


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Load (or train) the model once at startup; clean up on shutdown."""
    model.load_or_train()
    yield
    # Add any teardown logic here (e.g. closing DB connections)


# ---------------------------------------------------------------------------
# App factory
# ---------------------------------------------------------------------------

app = FastAPI(
    title="QuantForge Score AI Service",
    version="0.1.0",
    description="XGBoost and SHAP scoring service for alternative credit intelligence.",
    lifespan=lifespan,
)

# ---------------------------------------------------------------------------
# CORS
# Fix: allow_origins=["*"] + allow_credentials=True is rejected by browsers.
# Load allowed origins from an env var (comma-separated) per environment.
# ---------------------------------------------------------------------------

_raw_origins = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000")
ALLOWED_ORIGINS: list[str] = [o.strip() for o in _raw_origins.split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------


@app.get("/health", tags=["ops"])
async def health() -> dict[str, str]:
    """
    Liveness + readiness probe.
    Reports whether the model is loaded so orchestrators (k8s, ECS …)
    can distinguish 'server up' from 'model ready'.
    """
    ready = model.is_ready()
    return {
        "status": "ok",
        "service": "QuantForge Score AI Service",
        "model_ready": str(ready),
    }


@app.post("/predict", response_model=PredictionOutput, tags=["scoring"])
async def predict(payload: PredictionInput) -> PredictionOutput:
    """
    Score a borrower and return a trust score with SHAP explanations.

    Raises 503 if the model is not yet loaded, 500 for unexpected errors.
    """
    if not model.is_ready():
        raise HTTPException(
            status_code=503,
            detail="Model is not ready. Please retry in a moment.",
        )
    try:
        result: dict[str, Any] = model.predict(payload)
        return PredictionOutput(**result)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail="An unexpected error occurred during scoring.",
        ) from exc