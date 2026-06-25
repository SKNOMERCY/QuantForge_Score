import { Router } from "express";

import { query } from "../db.js";
import { authenticate } from "../middleware/auth.js";
import { asyncHandler } from "../middleware/errorHandler.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

router.use(authenticate, requireRole("lender"));

router.get(
  "/dashboard",
  asyncHandler(async (req, res) => {
    const search = `%${String(req.query.search || "").toLowerCase()}%`;
    const risk = req.query.risk ? String(req.query.risk) : null;

    const metrics = await query(
      `SELECT
        COUNT(*)::int AS total_applicants,
        COUNT(*) FILTER (WHERE a.risk_category = 'Low Risk')::int AS approved,
        COUNT(*) FILTER (WHERE a.risk_category = 'High Risk')::int AS rejected,
        ROUND(AVG(a.trust_score))::int AS average_trust_score,
        ROUND(AVG(a.approval_probability) * 100, 1)::float AS average_approval_probability
       FROM assessments a`
    );

    const applicants = await query(
      `SELECT
        a.id,
        b.name AS applicant_name,
        a.trust_score,
        a.risk_category,
        a.approval_probability,
        a.recommendation,
        r.loan_amount,
        r.interest_rate,
        r.tenure,
        a.created_at
       FROM assessments a
       JOIN borrowers b ON b.id = a.borrower_id
       LEFT JOIN recommendations r ON r.assessment_id = a.id
       WHERE LOWER(b.name) LIKE $1
         AND ($2::text IS NULL OR a.risk_category = $2)
       ORDER BY a.created_at DESC
       LIMIT 100`,
      [search, risk]
    );

    const riskDistribution = await query(
      `SELECT risk_category AS name, COUNT(*)::int AS value
       FROM assessments
       GROUP BY risk_category
       ORDER BY risk_category`
    );

    const scoreDistribution = await query(
      `SELECT
        CASE
          WHEN trust_score < 501 THEN '300-500'
          WHEN trust_score < 701 THEN '501-700'
          ELSE '701-900'
        END AS bucket,
        COUNT(*)::int AS applicants
       FROM assessments
       GROUP BY bucket
       ORDER BY bucket`
    );

    const monthlyApplications = await query(
      `SELECT TO_CHAR(created_at, 'Mon') AS month, COUNT(*)::int AS applications
       FROM assessments
       WHERE created_at >= NOW() - INTERVAL '6 months'
       GROUP BY DATE_TRUNC('month', created_at), month
       ORDER BY DATE_TRUNC('month', created_at)`
    );

    res.json({
      metrics: metrics.rows[0],
      applicants: applicants.rows,
      risk_distribution: riskDistribution.rows,
      trust_score_distribution: scoreDistribution.rows,
      monthly_applications: monthlyApplications.rows
    });
  })
);

router.get(
  "/export.csv",
  asyncHandler(async (req, res) => {
    const { rows } = await query(
      `SELECT
        b.name AS applicant_name,
        a.trust_score,
        a.risk_category,
        ROUND(a.approval_probability * 100, 1) AS approval_probability,
        a.recommendation,
        r.loan_amount,
        r.interest_rate,
        r.tenure
       FROM assessments a
       JOIN borrowers b ON b.id = a.borrower_id
       LEFT JOIN recommendations r ON r.assessment_id = a.id
       ORDER BY a.created_at DESC`
    );

    const headers = [
      "Applicant Name",
      "Trust Score",
      "Risk Level",
      "Approval Probability",
      "Recommendation",
      "Suggested Amount",
      "Interest Rate",
      "Tenure"
    ];
    const lines = rows.map((row) =>
      [
        row.applicant_name,
        row.trust_score,
        row.risk_category,
        row.approval_probability,
        row.recommendation,
        row.loan_amount,
        row.interest_rate,
        row.tenure
      ]
        .map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`)
        .join(",")
    );

    res.header("Content-Type", "text/csv");
    res.attachment("quantforge-assessments.csv");
    res.send([headers.join(","), ...lines].join("\n"));
  })
);

export default router;
