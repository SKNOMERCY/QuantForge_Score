import { Router } from "express";
import { z } from "zod";

import { asyncHandler } from "../middleware/errorHandler.js";
import { calculateEmi } from "../services/recommendationEngine.js";

const router = Router();

const simulatorSchema = z.object({
  monthly_income: z.coerce.number().min(0),
  business_age: z.coerce.number().min(0),
  savings: z.coerce.number().min(0),
  desired_loan_amount: z.coerce.number().min(1000)
});

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

router.post(
  "/",
  asyncHandler(async (req, res) => {
    const payload = simulatorSchema.parse(req.body);
    const strength =
      payload.monthly_income / 1200 + payload.business_age * 16 + payload.savings / 900;
    const trustScore = Math.round(clamp(420 + strength, 300, 900));
    const riskCategory =
      trustScore >= 701 ? "Low Risk" : trustScore >= 501 ? "Medium Risk" : "High Risk";
    const approvalProbability = Number(clamp((trustScore - 300) / 600, 0.05, 0.96).toFixed(3));
    const interestRate =
      riskCategory === "Low Risk" ? 11.5 : riskCategory === "Medium Risk" ? 16.5 : 23.5;
    const tenure = riskCategory === "Low Risk" ? 24 : riskCategory === "Medium Risk" ? 18 : 9;

    res.json({
      approval_probability: approvalProbability,
      suggested_emi: calculateEmi(payload.desired_loan_amount, interestRate, tenure),
      risk_category: riskCategory,
      suggested_terms: {
        amount: payload.desired_loan_amount,
        interest_rate: interestRate,
        tenure
      }
    });
  })
);

export default router;
