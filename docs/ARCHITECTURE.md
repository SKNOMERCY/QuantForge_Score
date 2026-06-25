# QuantForge Score Architecture

QuantForge Score is split into three runtime layers:

1. React frontend for borrower and lender workflows.
2. Node/Express API for authentication, RBAC, persistence, and orchestration.
3. Python FastAPI AI service for XGBoost scoring and SHAP explainability.

## Data Flow

```text
Borrower submits application
  -> Node API validates payload
  -> Node API enriches with regional risk
  -> Node API calls AI /predict
  -> AI returns score, factors, feature importance, recommendation
  -> Node API persists borrower, assessment, recommendation
  -> Frontend renders result and PDF export
```

## Database

Core tables:

- `users`
- `borrowers`
- `assessments`
- `recommendations`

The schema is defined in `database/schema.sql`.

## AI Layer

The AI service generates 10,000 synthetic borrower records when no model artifact exists. It trains an XGBoost regressor to estimate default probability, converts that probability into a 300-900 Trust Score, and uses SHAP TreeExplainer to identify positive and negative contributors.
