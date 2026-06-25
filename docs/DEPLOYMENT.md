# Deployment Architecture

## Local MVP

```text
Browser
  -> React/Vite frontend
  -> Node/Express API
  -> PostgreSQL
  -> Python FastAPI AI service
```

Docker Compose runs all services locally:

- `frontend`: React app on port 5173
- `backend`: Express API on port 4000
- `postgres`: PostgreSQL on port 5432
- `ai-service`: FastAPI + XGBoost + SHAP on port 8000

## Production Shape

```text
CDN / static hosting
  -> React build
API gateway / reverse proxy
  -> Node API containers
  -> Python AI scoring containers
Managed PostgreSQL
Object storage for model artifacts
Centralized logs and metrics
```

Recommended production upgrades:

- Managed PostgreSQL with backups and read replicas
- HTTPS termination through a load balancer
- Secret manager for JWT and database credentials
- Background job queue for large scoring batches
- Model registry and artifact storage
- Audit logging for assessment access and lender exports
- Observability for API latency, scoring failures, and model drift
