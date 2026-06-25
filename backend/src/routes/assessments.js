// Assessment CRUD routes with explainability, filtering, and role-based access.

import { Router } from "express";
import { z } from "zod";

import { query, transaction } from "../db.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { requireRole } from "../middleware/requireRole.js";
import { getLogger } from "../lib/logger.js";

const router = Router();
const logger = getLogger("assessment-routes");

// ============================================================================
// SCHEMAS
// ============================================================================

const assessmentFilterSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sort_by: z.enum(["created_at", "trust_score", "risk_category"]).default("created_at"),
  sort_order: z.enum(["ASC", "DESC"]).default("DESC"),
  risk_category: z.enum(["Low Risk", "Medium Risk", "High Risk"]).optional(),
  min_score: z.coerce.number().int().min(300).max(900).optional(),
  max_score: z.coerce.number().int().min(300).max(900).optional(),
});

// ============================================================================
// BORROWER ROUTES (GET own assessment)
// ============================================================================

router.get(
  "/:id",
  authenticate,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    // Validate ID format
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ 
        error: "Invalid assessment ID", 
        details: "ID must be a number" 
      });
    }

    const { rows } = await query(
      `SELECT
        a.*,
        b.id AS borrower_id,
        b.name AS borrower_name,
        b.income,
        b.expenses,
        b.savings,
        b.upi_transactions,
        b.business_age,
        b.business_type,
        b.state,
        b.district,
        r.loan_amount,
        r.interest_rate,
        r.tenure,
        r.rationale,
        r.id AS recommendation_id
       FROM assessments a
       JOIN borrowers b ON b.id = a.borrower_id
       LEFT JOIN recommendations r ON r.assessment_id = a.id
       WHERE a.id = $1`,
      [id]
    );

    const assessment = rows[0];
    if (!assessment) {
      return res.status(404).json({ 
        error: "Assessment not found",
        details: `No assessment with ID ${id}` 
      });
    }

    // Authorization: borrowers can only see own, lenders can see all
    if (req.user.role === "borrower") {
      const owner = await query(
        "SELECT user_id FROM borrowers WHERE id = $1", 
        [assessment.borrower_id]
      );
      if (owner.rows[0]?.user_id !== req.user.sub) {
        return res.status(403).json({ 
          error: "Insufficient permissions",
          details: "You can only view your own assessments" 
        });
      }
    }

    // Parse JSON fields
    const responseData = {
      ...assessment,
      positive_factors: assessment.positive_factors ? JSON.parse(assessment.positive_factors) : [],
      negative_factors: assessment.negative_factors ? JSON.parse(assessment.negative_factors) : [],
      feature_importance: assessment.feature_importance ? JSON.parse(assessment.feature_importance) : [],
      regional_risk: assessment.regional_risk ? JSON.parse(assessment.regional_risk) : {},
    };

    logger.info(`Assessment retrieved (id=${id}, user=${req.user.sub})`);
    return res.json(responseData);
  })
);

router.get(
  "/:id/explainability",
  authenticate,
  asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    if (!/^\d+$/.test(id)) {
      return res.status(400).json({ 
        error: "Invalid assessment ID" 
      });
    }

    const { rows } = await query(
      `SELECT 
        id, 
        trust_score, 
        risk_category, 
        approval_probability,
        default_probability,
        positive_factors, 
        negative_factors, 
        feature_importance,
        regional_risk,
        created_at
       FROM assessments
       WHERE id = $1`,
      [id]
    );

    if (!rows[0]) {
      return res.status(404).json({ 
        error: "Assessment not found" 
      });
    }

    const assessment = rows[0];
    
    // Authorization check
    if (req.user.role === "borrower") {
      const borrower = await query(
        "SELECT borrower_id FROM assessments WHERE id = $1", 
        [id]
      );
      const owner = await query(
        "SELECT user_id FROM borrowers WHERE id = $1", 
        [borrower.rows[0].borrower_id]
      );
      if (owner.rows[0]?.user_id !== req.user.sub) {
        return res.status(403).json({ 
          error: "Insufficient permissions" 
        });
      }
    }

    const responseData = {
      ...assessment,
      positive_factors: assessment.positive_factors ? JSON.parse(assessment.positive_factors) : [],
      negative_factors: assessment.negative_factors ? JSON.parse(assessment.negative_factors) : [],
      feature_importance: assessment.feature_importance ? JSON.parse(assessment.feature_importance) : [],
      regional_risk: assessment.regional_risk ? JSON.parse(assessment.regional_risk) : {},
    };

    logger.info(`Explainability data retrieved (id=${id}, user=${req.user.sub})`);
    res.json(responseData);
  })
);

// ============================================================================
// LENDER ROUTES (GET assessments with filtering + pagination)
// ============================================================================

router.get(
  "/",
  authenticate,
  requireRole("lender"),
  asyncHandler(async (req, res) => {
    const filters = assessmentFilterSchema.parse(req.query);
    
    const offset = (filters.page - 1) * filters.limit;

    // Build WHERE clause
    let whereClause = "WHERE 1=1";
    const params = [];
    
    if (filters.risk_category) {
      whereClause += " AND a.risk_category = $" + (params.length + 1);
      params.push(filters.risk_category);
    }
    
    if (filters.min_score) {
      whereClause += " AND a.trust_score >= $" + (params.length + 1);
      params.push(filters.min_score);
    }
    
    if (filters.max_score) {
      whereClause += " AND a.trust_score <= $" + (params.length + 1);
      params.push(filters.max_score);
    }

    // Get total count
    const countResult = await query(
      `SELECT COUNT(*) FROM assessments a ${whereClause}`,
      params
    );
    const total = parseInt(countResult.rows[0].count, 10);

    // Get paginated results
    params.push(filters.limit);
    params.push(offset);
    
    const { rows } = await query(
      `SELECT
        a.id,
        a.trust_score,
        a.risk_category,
        a.approval_probability,
        a.recommendation,
        a.created_at,
        b.id AS borrower_id,
        b.name AS borrower_name,
        b.state,
        b.district,
        r.loan_amount,
        r.interest_rate
       FROM assessments a
       JOIN borrowers b ON b.id = a.borrower_id
       LEFT JOIN recommendations r ON r.assessment_id = a.id
       ${whereClause}
       ORDER BY a.${filters.sort_by} ${filters.sort_order}
       LIMIT $${params.length - 1} OFFSET $${params.length}`,
      params
    );

    logger.info(`Assessments list retrieved (lender=${req.user.sub}, count=${rows.length})`);
    
    res.json({
      assessments: rows,
      pagination: {
        page: filters.page,
        limit: filters.limit,
        total,
        total_pages: Math.ceil(total / filters.limit),
      },
    });
  })
);

// ============================================================================
// LENDER ROUTES (GET export as CSV)
// ============================================================================

router.get(
  "/export/csv",
  authenticate,
  requireRole("lender"),
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT
        a.id,
        b.name,
        b.state,
        b.district,
        a.trust_score,
        a.risk_category,
        a.approval_probability,
        r.loan_amount,
        r.interest_rate,
        r.tenure,
        a.created_at
       FROM assessments a
       JOIN borrowers b ON b.id = a.borrower_id
       LEFT JOIN recommendations r ON r.assessment_id = a.id
       ORDER BY a.created_at DESC`
    );

    // Build CSV
    const headers = ["ID", "Borrower Name", "State", "District", "Trust Score", 
                     "Risk Category", "Approval Probability", "Loan Amount", 
                     "Interest Rate", "Tenure (months)", "Created At"];
    const csv = [
      headers.join(","),
      ...rows.map(row => [
        row.id,
        `"${row.name}"`,
        row.state,
        row.district,
        row.trust_score,
        row.risk_category,
        row.approval_probability,
        row.loan_amount || "N/A",
        row.interest_rate || "N/A",
        row.tenure || "N/A",
        row.created_at,
      ].join(","))
    ].join("\n");

    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", 'attachment; filename="assessments.csv"');
    res.send(csv);
    
    logger.info(`Assessments exported to CSV (lender=${req.user.sub}, rows=${rows.length})`);
  })
);

export default router;
