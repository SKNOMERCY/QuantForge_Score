import { Router } from "express";
import { z } from "zod";

import { query, transaction } from "../db.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { requireRole } from "../middleware/requireRole.js";
import { scoreBorrower } from "../services/aiClient.js";
import { getRegionalRisk } from "../services/regionalRisk.js";
import { getLogger } from "../lib/logger.js";

const router = Router();
const logger = getLogger("borrower-routes");

const applicationSchema = z.object({
  name: z.string().min(2).max(120).trim(),
  age: z.coerce.number().int().min(18).max(80),
  gender: z.string().min(1).max(40).trim(),
  occupation: z.string().min(2).max(120).trim(),
  business_type: z.string().min(2).max(120).trim(),
  business_age: z.coerce.number().min(0).max(60),
  monthly_revenue: z.coerce.number().min(0),
  income: z.coerce.number().min(0),
  expenses: z.coerce.number().min(0),
  savings: z.coerce.number().min(0),
  upi_transactions: z.coerce.number().int().min(0),
  state: z.string().min(2).max(80).trim(),
  district: z.string().min(2).max(80).trim(),
  pincode: z.string().regex(/^[1-9][0-9]{5}$/),
  desired_loan_amount: z.coerce.number().min(0).optional()
}).strict();

router.use(authenticate, requireRole("borrower"));

router.get(
  "/dashboard",
  asyncHandler(async (req, res) => {
    logger.info(`Dashboard requested by user=${req.user.sub}`);
    
    const borrowerResult = await query("SELECT * FROM borrowers WHERE user_id = $1", [
      req.user.sub
    ]);
    const borrower = borrowerResult.rows[0] || null;

    if (!borrower) {
      logger.debug(`No borrower profile found for user=${req.user.sub}`);
      return res.json({
        borrower: null,
        latest_assessment: null,
        assessments: [],
        monthly_income_trend: [],
        transaction_activity: []
      });
    }

    const assessments = await query(
      `SELECT a.*, r.loan_amount, r.interest_rate, r.tenure
       FROM assessments a
       LEFT JOIN recommendations r ON r.assessment_id = a.id
       WHERE a.borrower_id = $1
       ORDER BY a.created_at DESC
       LIMIT 10`,
      [borrower.id]
    );

    const latest = assessments.rows[0] || null;
    const baseIncome = Number(borrower.income || 0);
    const baseTransactions = Number(borrower.upi_transactions || 0);
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];

    logger.info(`Dashboard data fetched (borrower_id=${borrower.id}, assessments=${assessments.rows.length})`);

    res.json({
      borrower,
      latest_assessment: latest,
      assessments: assessments.rows,
      monthly_income_trend: months.map((month, index) => ({
        month,
        income: Math.round(baseIncome * (0.82 + index * 0.04))
      })),
      transaction_activity: months.map((month, index) => ({
        month,
        transactions: Math.max(0, Math.round(baseTransactions * (0.74 + index * 0.05)))
      }))
    });
  })
);

router.post(
  "/applications",
  asyncHandler(async (req, res) => {
    // Validate input
    let payload;
    try {
      payload = applicationSchema.parse(req.body);
    } catch (error) {
      logger.warn(`Input validation failed: ${error.message}`);
      return res.status(400).json({
        error: "Invalid application data",
        details: error.errors.map(e => ({
          field: e.path.join("."),
          message: e.message,
        })),
      });
    }

    logger.info(`Application submitted by user=${req.user.sub}`);

    // Get regional risk
    const regionalRisk = getRegionalRisk({
      state: payload.state,
      district: payload.district
    });

    // Score with AI service
    let aiResult;
    try {
      logger.debug(`Calling AI service for user=${req.user.sub}`);
      aiResult = await scoreBorrower({
        ...payload,
        weather_score: regionalRisk.weather_score
      });
      logger.debug(`AI scoring completed: score=${aiResult.trust_score}, risk=${aiResult.risk_category}`);
    } catch (error) {
      logger.error(`AI service error: ${error.message}`);
      return res.status(502).json({
        error: "Scoring service temporarily unavailable",
        details: "Please try again later",
      });
    }

    // Validate AI response
    try {
      if (!aiResult || typeof aiResult.trust_score !== "number") {
        throw new Error("Invalid AI response: missing trust_score");
      }
      if (!["Low Risk", "Medium Risk", "High Risk"].includes(aiResult.risk_category)) {
        throw new Error(`Invalid risk category: ${aiResult.risk_category}`);
      }
    } catch (error) {
      logger.error(`AI response validation failed: ${error.message}`);
      return res.status(502).json({
        error: "Invalid response from scoring service",
        details: "Please contact support",
      });
    }

    // Database transaction
    let result;
    try {
      result = await transaction(async (client) => {
        // Upsert borrower
        const borrowerResult = await client.query(
          `INSERT INTO borrowers (
            user_id, name, age, gender, occupation, business_type, business_age,
            monthly_revenue, income, expenses, savings, upi_transactions, state, district, pincode
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
          ON CONFLICT (user_id) DO UPDATE SET
            name = EXCLUDED.name,
            age = EXCLUDED.age,
            gender = EXCLUDED.gender,
            occupation = EXCLUDED.occupation,
            business_type = EXCLUDED.business_type,
            business_age = EXCLUDED.business_age,
            monthly_revenue = EXCLUDED.monthly_revenue,
            income = EXCLUDED.income,
            expenses = EXCLUDED.expenses,
            savings = EXCLUDED.savings,
            upi_transactions = EXCLUDED.upi_transactions,
            state = EXCLUDED.state,
            district = EXCLUDED.district,
            pincode = EXCLUDED.pincode,
            updated_at = NOW()
          RETURNING *`,
          [
            req.user.sub,
            payload.name,
            payload.age,
            payload.gender,
            payload.occupation,
            payload.business_type,
            payload.business_age,
            payload.monthly_revenue,
            payload.income,
            payload.expenses,
            payload.savings,
            payload.upi_transactions,
            payload.state,
            payload.district,
            payload.pincode
          ]
        );

        const borrower = borrowerResult.rows[0];
        if (!borrower) {
          throw new Error("Failed to create/update borrower");
        }

        // Create assessment
        const assessmentResult = await client.query(
          `INSERT INTO assessments (
            borrower_id, trust_score, risk_category, approval_probability, default_probability,
            recommendation, positive_factors, negative_factors, feature_importance, regional_risk
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
          RETURNING *`,
          [
            borrower.id,
            aiResult.trust_score,
            aiResult.risk_category,
            aiResult.approval_probability,
            aiResult.default_probability || (1 - aiResult.approval_probability),
            aiResult.recommendation,
            JSON.stringify(aiResult.positive_factors || []),
            JSON.stringify(aiResult.negative_factors || []),
            JSON.stringify(aiResult.feature_importance || []),
            JSON.stringify(regionalRisk)
          ]
        );

        const assessment = assessmentResult.rows[0];
        if (!assessment) {
          throw new Error("Failed to create assessment");
        }

        // Create recommendation
        const recommendation = aiResult.loan_recommendation;
        const recommendationResult = await client.query(
          `INSERT INTO recommendations (assessment_id, loan_amount, interest_rate, tenure, rationale)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING *`,
          [
            assessment.id,
            recommendation.loan_amount,
            recommendation.interest_rate,
            recommendation.tenure,
            recommendation.rationale
          ]
        );

        return {
          borrower,
          assessment,
          recommendation: recommendationResult.rows[0],
          regional_risk: regionalRisk
        };
      });

      logger.info(`Assessment created successfully: assessment_id=${result.assessment.id}, borrower_id=${result.borrower.id}`);
      res.status(201).json(result);

    } catch (error) {
      logger.error(`Database transaction failed: ${error.message}`);
      return res.status(500).json({
        error: "Failed to create assessment",
        details: "Please try again or contact support",
      });
    }
  })
);

export default router;
