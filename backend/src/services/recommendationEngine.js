export function buildLoanRecommendation({
  trust_score,
  approval_probability,
  risk_category,
  income,
  savings,
  desired_loan_amount
}) {
  const monthlyCapacity = Math.max(0, Number(income || 0) * 0.28 + Number(savings || 0) * 0.08);
  const scoreMultiplier =
    risk_category === "Low Risk" ? 10 : risk_category === "Medium Risk" ? 6 : 3;
  const cap = Math.round(monthlyCapacity * scoreMultiplier);
  const requestedAmount = Number(desired_loan_amount || 0);
  const suggestedAmount = Math.max(
    10_000,
    Math.min(requestedAmount || cap, cap, risk_category === "Low Risk" ? 600_000 : 250_000)
  );

  const interestRate =
    risk_category === "Low Risk" ? 11.5 : risk_category === "Medium Risk" ? 16.5 : 23.5;
  const tenure = risk_category === "Low Risk" ? 24 : risk_category === "Medium Risk" ? 18 : 9;

  return {
    loan_amount: suggestedAmount,
    interest_rate: interestRate,
    tenure,
    confidence: Number(approval_probability || 0),
    rationale:
      trust_score >= 701
        ? "Strong alternative-data profile supports growth capital."
        : trust_score >= 501
          ? "Moderate profile supports smaller-ticket lending with monitoring."
          : "High-risk profile is best suited for micro-ticket or manual review."
  };
}

export function calculateEmi(principal, annualRate, tenureMonths) {
  const monthlyRate = annualRate / 12 / 100;

  if (!principal || !tenureMonths) {
    return 0;
  }

  if (monthlyRate === 0) {
    return Math.round(principal / tenureMonths);
  }

  const emi =
    (principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths)) /
    (Math.pow(1 + monthlyRate, tenureMonths) - 1);

  return Math.round(emi);
}
