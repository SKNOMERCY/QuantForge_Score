import bcrypt from "bcryptjs";

import { pool, query, transaction } from "../db.js";

const names = [
  "Asha Patil",
  "Ravi Kumar",
  "Meena Devi",
  "Farhan Shaikh",
  "Sita Yadav",
  "Arjun Reddy",
  "Kavita Pawar",
  "Imran Khan",
  "Nisha Das",
  "Manoj Singh"
];
const states = ["Maharashtra", "Karnataka", "Tamil Nadu", "Gujarat", "Rajasthan", "Bihar"];
const districts = ["Pune", "Mandya", "Madurai", "Surat", "Ajmer", "Gaya"];
const businessTypes = ["Kirana Store", "Dairy", "Tailoring", "Mobile Repair", "Agri Trading", "Food Cart"];

function pick(items, index) {
  return items[index % items.length];
}

function randomBetween(min, max, index) {
  const value = Math.sin(index * 999) * 10_000;
  const fraction = value - Math.floor(value);
  return Math.round(min + fraction * (max - min));
}

function scoreFor({ income, expenses, savings, upi_transactions, business_age }) {
  const expenseRatio = expenses / Math.max(income, 1);
  const score = Math.max(
    300,
    Math.min(
      900,
      Math.round(
        520 +
          income / 1300 +
          savings / 900 +
          upi_transactions * 1.1 +
          business_age * 18 -
          expenseRatio * 140
      )
    )
  );
  const risk = score >= 701 ? "Low Risk" : score >= 501 ? "Medium Risk" : "High Risk";
  return {
    score,
    risk,
    approval: Number(Math.max(0.05, Math.min(0.96, (score - 300) / 600)).toFixed(3))
  };
}

await transaction(async (client) => {
  const passwordHash = await bcrypt.hash("password123", 12);

  await client.query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, 'lender')
     ON CONFLICT (email) DO NOTHING`,
    ["Demo Lender", "lender@quantforge.demo", passwordHash]
  );

  for (let index = 1; index <= 500; index += 1) {
    const name = `${pick(names, index)} ${index}`;
    const userResult = await client.query(
      `INSERT INTO users (name, email, password_hash, role)
       VALUES ($1, $2, $3, 'borrower')
       ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      [name, `borrower${index}@quantforge.demo`, passwordHash]
    );

    const income = randomBetween(18_000, 95_000, index);
    const expenses = randomBetween(8_000, Math.max(9_000, income * 0.85), index + 7);
    const savings = randomBetween(1_000, Math.max(2_000, income * 0.35), index + 13);
    const upi = randomBetween(15, 180, index + 19);
    const businessAge = randomBetween(1, 15, index + 23);
    const borrowerResult = await client.query(
      `INSERT INTO borrowers (
        user_id, name, age, gender, occupation, business_type, business_age,
        monthly_revenue, income, expenses, savings, upi_transactions, state, district, pincode
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      ON CONFLICT (user_id) DO UPDATE SET income = EXCLUDED.income
      RETURNING id`,
      [
        userResult.rows[0].id,
        name,
        randomBetween(22, 58, index + 29),
        index % 3 === 0 ? "Female" : index % 3 === 1 ? "Male" : "Other",
        "Micro Entrepreneur",
        pick(businessTypes, index),
        businessAge,
        income + randomBetween(5_000, 60_000, index + 31),
        income,
        expenses,
        savings,
        upi,
        pick(states, index),
        pick(districts, index),
        String(400000 + index).slice(0, 6)
      ]
    );

    for (let assessmentIndex = 0; assessmentIndex < 2; assessmentIndex += 1) {
      const adjustedIncome = income + assessmentIndex * randomBetween(500, 3500, index + 37);
      const score = scoreFor({
        income: adjustedIncome,
        expenses,
        savings,
        upi_transactions: upi,
        business_age: businessAge
      });
      const assessmentResult = await client.query(
        `INSERT INTO assessments (
          borrower_id, trust_score, risk_category, approval_probability, recommendation,
          positive_factors, negative_factors, feature_importance, regional_risk
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING id`,
        [
          borrowerResult.rows[0].id,
          score.score,
          score.risk,
          score.approval,
          score.risk === "Low Risk"
            ? "Approve with standard monitoring"
            : score.risk === "Medium Risk"
              ? "Manual review for structured credit"
              : "Reject or request guarantor",
          JSON.stringify([
            { label: "Stable Income", impact: 24 },
            { label: "Transaction Consistency", impact: 18 }
          ]),
          JSON.stringify([{ label: "Expense Pressure", impact: 16 }]),
          JSON.stringify([
            { label: "Stable Income", importance: 0.31 },
            { label: "Savings Buffer", importance: 0.24 },
            { label: "Expense Discipline", importance: 0.2 }
          ]),
          JSON.stringify({ weather_risk: randomBetween(20, 70, index), agricultural_risk: 42 })
        ]
      );

      await client.query(
        `INSERT INTO recommendations (assessment_id, loan_amount, interest_rate, tenure, rationale)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          assessmentResult.rows[0].id,
          score.risk === "Low Risk" ? 180000 : score.risk === "Medium Risk" ? 85000 : 25000,
          score.risk === "Low Risk" ? 11.5 : score.risk === "Medium Risk" ? 16.5 : 23.5,
          score.risk === "Low Risk" ? 24 : score.risk === "Medium Risk" ? 18 : 9,
          "Seeded recommendation based on trust score band."
        ]
      );
    }
  }
});

await query("ANALYZE");
await pool.end();
console.log("Seeded 500 borrowers and 1000 assessments.");
