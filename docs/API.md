# API Documentation

Base URL: `http://localhost:4000/api`

## Auth

- `POST /auth/register`
- `POST /auth/login`
- `GET /auth/me`

Login/register body:

```json
{
  "name": "Asha Patil",
  "email": "borrower1@quantforge.demo",
  "password": "password123",
  "role": "borrower"
}
```

## Borrower

- `GET /borrower/dashboard`
- `POST /borrower/applications`

Application body:

```json
{
  "name": "Asha Patil",
  "age": 34,
  "gender": "Female",
  "occupation": "Micro Entrepreneur",
  "business_type": "Kirana Store",
  "business_age": 6,
  "monthly_revenue": 78000,
  "income": 52000,
  "expenses": 31000,
  "savings": 9000,
  "upi_transactions": 124,
  "state": "Maharashtra",
  "district": "Pune",
  "pincode": "411001",
  "desired_loan_amount": 180000
}
```

## Assessments

- `GET /assessments/:id`
- `GET /assessments/:id/explainability`

## Lender

- `GET /lender/dashboard`
- `GET /lender/export.csv`

Query params:

- `search`
- `risk`

## Intelligence

- `POST /simulator`
- `GET /regional-risk?state=Maharashtra&district=Pune`

## AI Microservice

Base URL: `http://localhost:8000`

- `GET /health`
- `POST /predict`

The AI response includes Trust Score, risk category, approval probability, loan recommendation, positive factors, negative factors, and feature importance.
