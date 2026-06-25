# QuantForge Score

**Unlocking Credit for the Underserved Through Explainable AI**

QuantForge Score is a B2B Alternative Credit Intelligence Platform for lenders. It is not a bank, lending platform, or loan marketplace. It provides Trust Scores, risk assessments, explainable AI insights, and lending recommendations to MFIs, NBFCs, FinTech lenders, rural banks, cooperatives, and government loan programs.

## Stack

- Frontend: React, TypeScript, Tailwind CSS, shadcn-style UI primitives, Recharts
- API: Node.js, Express.js, JWT auth
- Database: PostgreSQL
- AI microservice: Python, FastAPI, Scikit-Learn ecosystem, XGBoost, SHAP
- Runtime: Docker Compose

## Folder Structure

```text
.
├─ frontend/          React + TypeScript app
├─ backend/           Node/Express API
├─ ai-service/        Python FastAPI scoring service
├─ database/          PostgreSQL schema
├─ docs/              API and deployment notes
└─ docker-compose.yml
```

## Quick Start


### Docker (Recommended)
```bash
# Start all services
docker compose up --build

# In another terminal: migrate and seed
docker compose exec backend npm run migrate
docker compose exec backend npm run seed

```bash
docker compose up --build
```

Then apply schema and seed data in another terminal:

```bash
docker compose exec backend npm run migrate
docker compose exec backend npm run seed
```

Open:

- Frontend: http://localhost:5173
- Node API: http://localhost:4000/api/docs
- AI API: http://localhost:8000/docs

Demo credentials after seeding:

- Borrower: `borrower1@quantforge.demo` / `password123`
- Lender: `lender@quantforge.demo` / `password123`

## Local Development

Backend:

```bash
cd backend
npm install
cp .env.example .env
npm run migrate
npm run seed
npm run dev
```

AI service:

```bash
cd ai-service
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

## Core Capabilities

- JWT login/register with borrower and lender roles
- Borrower dashboard with Trust Score, approval probability, stability indicators, and charts
- Borrower application form that calls the AI scoring API
- Trust Score result page with gauge chart, recommendation, factors, and PDF export
- AI loan simulator with dynamic probability, EMI, risk category, and terms
- Lender dashboard with portfolio metrics, charts, searchable applicant table, and CSV export
- Explainability dashboard with SHAP contributors and feature importance
- Regional risk intelligence with mock weather, agricultural, economic, and heatmap data

## Trust Score Bands

- High Risk: 300-500
- Medium Risk: 501-700
- Low Risk: 701-900

## Notes

The Node API calls the Python AI service at `POST /predict`. If the AI service is unavailable and `ALLOW_AI_FALLBACK=true`, the API uses a deterministic fallback scorer so the hackathon demo remains usable.
