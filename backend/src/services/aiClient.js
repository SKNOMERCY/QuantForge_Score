import axios from "axios";

import { config } from "../config.js";
import { buildLoanRecommendation } from "./recommendationEngine.js";

const LABELS = {
  income: "Stable Income",
  expenses: "Expense Discipline",
  savings: "Savings Buffer",
  upi_transactions: "Transaction Consistency",
  business_age: "Business Vintage",
  weather_score: "Regional Weather Stability"
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function fallbackScore(payload) {
  const income = Number(payload.income || 0);
  const expenses = Number(payload.expenses || 0);
  const savings = Number(payload.savings || 0);
  const upi = Number(payload.upi_transactions || 0);
  const age = Number(payload.business_age || 0);
  const weather = Number(payload.weather_score || 55);

  const savingsRate = income > 0 ? savings / income : 0;
  const expenseRatio = income > 0 ? expenses / income : 1;

  const raw =
    530 +
    clamp(income / 1200, 0, 120) +
    clamp(savingsRate * 150, 0, 100) +
    clamp(upi * 1.25, 0, 120) +
    clamp(age * 18, 0, 90) +
    clamp((weather - 50) * 2.2, -90, 90) -
    clamp(expenseRatio * 150, 0, 190);

  const trust_score = Math.round(clamp(raw, 300, 900));
  const risk_category =
    trust_score >= 701 ? "Low Risk" : trust_score >= 501 ? "Medium Risk" : "High Risk";
  const approval_probability = Number(
    clamp((trust_score - 300) / 600 + (weather - 50) / 500, 0.05, 0.96).toFixed(3)
  );

  const directional = [
    { key: "income", value: income / 1000 },
    { key: "savings", value: savingsRate * 40 },
    { key: "upi_transactions", value: upi / 4 },
    { key: "business_age", value: age * 3 },
    { key: "weather_score", value: (weather - 50) / 2 },
    { key: "expenses", value: -expenseRatio * 30 }
  ];

  const positive_factors = directional
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, 3)
    .map((item) => ({ feature: item.key, label: LABELS[item.key], impact: Number(item.value.toFixed(2)) }));

  const negative_factors = directional
    .filter((item) => item.value < 0)
    .sort((a, b) => a.value - b.value)
    .slice(0, 3)
    .map((item) => ({
      feature: item.key,
      label: LABELS[item.key],
      impact: Number(Math.abs(item.value).toFixed(2))
    }));

  const loan_recommendation = buildLoanRecommendation({
    trust_score,
    approval_probability,
    risk_category,
    income,
    savings,
    desired_loan_amount: payload.desired_loan_amount
  });

  return {
    trust_score,
    risk_category,
    approval_probability,
    recommendation:
      risk_category === "Low Risk"
        ? "Approve with standard monitoring"
        : risk_category === "Medium Risk"
          ? "Approve smaller ticket or route to manual review"
          : "Manual review recommended before lending",
    loan_recommendation,
    positive_factors,
    negative_factors,
    feature_importance: directional
      .map((item) => ({ feature: item.key, label: LABELS[item.key], importance: Math.abs(item.value) }))
      .sort((a, b) => b.importance - a.importance)
  };
}

export async function scoreBorrower(payload) {
  try {
    const { data } = await axios.post(`${config.aiServiceUrl}/predict`, payload, {
      timeout: 15_000
    });
    return data;
  } catch (error) {
    if (!config.allowAiFallback) {
      error.statusCode = 502;
      error.message = "AI scoring service unavailable";
      throw error;
    }

    return fallbackScore(payload);
  }
}
