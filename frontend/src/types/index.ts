export type Role = "borrower" | "lender";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
};

export type Factor = {
  feature?: string;
  label: string;
  impact?: number;
  importance?: number;
};

export type Assessment = {
  id: string;
  borrower_id?: string;
  borrower_name?: string;
  trust_score: number;
  risk_category: "Low Risk" | "Medium Risk" | "High Risk";
  approval_probability: number;
  recommendation: string;
  positive_factors?: Factor[];
  negative_factors?: Factor[];
  feature_importance?: Factor[];
  loan_amount?: number;
  interest_rate?: number;
  tenure?: number;
  rationale?: string;
  created_at?: string;
};

export type BorrowerDashboardData = {
  borrower: Record<string, unknown> | null;
  latest_assessment: Assessment | null;
  assessments: Assessment[];
  monthly_income_trend: { month: string; income: number }[];
  transaction_activity: { month: string; transactions: number }[];
};

export type LenderDashboardData = {
  metrics: {
    total_applicants: number;
    approved: number;
    rejected: number;
    average_trust_score: number;
    average_approval_probability: number;
  };
  applicants: Assessment[];
  risk_distribution: { name: string; value: number }[];
  trust_score_distribution: { bucket: string; applicants: number }[];
  monthly_applications: { month: string; applications: number }[];
};
