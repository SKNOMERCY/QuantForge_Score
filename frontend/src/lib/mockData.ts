import type { BorrowerDashboardData, LenderDashboardData } from "../types";

export const sampleAssessment = {
  id: "demo-assessment",
  borrower_name: "Asha Patil",
  trust_score: 742,
  risk_category: "Low Risk" as const,
  approval_probability: 0.82,
  recommendation: "Approve with standard monitoring",
  positive_factors: [
    { label: "Stable Income", impact: 31 },
    { label: "Strong Transaction History", impact: 26 },
    { label: "Long Business Age", impact: 18 }
  ],
  negative_factors: [
    { label: "Seasonal Revenue", impact: 14 },
    { label: "Weather Risk", impact: 11 }
  ],
  feature_importance: [
    { label: "Stable Income", importance: 0.31 },
    { label: "Savings Buffer", importance: 0.24 },
    { label: "Transaction Consistency", importance: 0.18 },
    { label: "Business Vintage", importance: 0.15 },
    { label: "Regional Weather Stability", importance: 0.12 }
  ],
  loan_amount: 180000,
  interest_rate: 11.5,
  tenure: 24,
  rationale: "Strong alternative-data profile supports growth capital."
};

export const borrowerDashboardMock: BorrowerDashboardData = {
  borrower: { name: "Asha Patil", income: 52000, upi_transactions: 124 },
  latest_assessment: sampleAssessment,
  assessments: [
    sampleAssessment,
    { ...sampleAssessment, id: "demo-2", trust_score: 704, approval_probability: 0.76 }
  ],
  monthly_income_trend: [
    { month: "Jan", income: 41000 },
    { month: "Feb", income: 44500 },
    { month: "Mar", income: 46200 },
    { month: "Apr", income: 50100 },
    { month: "May", income: 51800 },
    { month: "Jun", income: 52600 }
  ],
  transaction_activity: [
    { month: "Jan", transactions: 82 },
    { month: "Feb", transactions: 94 },
    { month: "Mar", transactions: 103 },
    { month: "Apr", transactions: 117 },
    { month: "May", transactions: 121 },
    { month: "Jun", transactions: 129 }
  ]
};

export const lenderDashboardMock: LenderDashboardData = {
  metrics: {
    total_applicants: 1000,
    approved: 418,
    rejected: 164,
    average_trust_score: 681,
    average_approval_probability: 72.6
  },
  applicants: [
    sampleAssessment,
    {
      ...sampleAssessment,
      id: "applicant-2",
      borrower_name: "Ravi Kumar",
      trust_score: 638,
      risk_category: "Medium Risk",
      approval_probability: 0.61,
      recommendation: "Approve smaller ticket or route to manual review"
    },
    {
      ...sampleAssessment,
      id: "applicant-3",
      borrower_name: "Meena Devi",
      trust_score: 486,
      risk_category: "High Risk",
      approval_probability: 0.34,
      recommendation: "Manual review recommended before lending"
    }
  ],
  risk_distribution: [
    { name: "Low Risk", value: 418 },
    { name: "Medium Risk", value: 418 },
    { name: "High Risk", value: 164 }
  ],
  trust_score_distribution: [
    { bucket: "300-500", applicants: 164 },
    { bucket: "501-700", applicants: 418 },
    { bucket: "701-900", applicants: 418 }
  ],
  monthly_applications: [
    { month: "Jan", applications: 92 },
    { month: "Feb", applications: 128 },
    { month: "Mar", applications: 164 },
    { month: "Apr", applications: 181 },
    { month: "May", applications: 206 },
    { month: "Jun", applications: 229 }
  ]
};
