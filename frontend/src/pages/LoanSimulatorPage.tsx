import {
  AlertCircle,
  Calculator,
  ChevronDown,
  Loader,
  TrendingDown,
} from "lucide-react";
import { FormEvent, useState, useMemo } from "react";
import { LineChart, Line, BarChart, Bar, CartesianGrid, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { z } from "zod";
import { toast } from "sonner";

import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { api, getApiMessage } from "../lib/api";
import { formatCurrency, formatPercent } from "../lib/utils";

// ============================================================================
// TYPES & VALIDATION
// ============================================================================

const SimulatorInputSchema = z.object({
  monthly_income: z.coerce
    .number()
    .min(5000, "Monthly income must be at least ₹5,000")
    .max(2000000, "Monthly income cannot exceed ₹20,00,000"),
  business_age: z.coerce
    .number()
    .min(0.5, "Business age must be at least 6 months")
    .max(50, "Business age cannot exceed 50 years"),
  savings: z.coerce
    .number()
    .min(0, "Savings cannot be negative")
    .max(10000000, "Savings cannot exceed ₹1 Crore"),
  desired_loan_amount: z.coerce
    .number()
    .min(50000, "Loan amount must be at least ₹50,000")
    .max(5000000, "Loan amount cannot exceed ₹50,00,000"),
});

type SimulatorInput = z.infer<typeof SimulatorInputSchema>;

interface SimulatorOutput {
  approval_probability: number;
  risk_category: "Low Risk" | "Medium Risk" | "High Risk";
  suggested_terms: {
    amount: number;
    interest_rate: number;
    tenure: number;
  };
  recommended_emi: number;
}

interface AmortizationRow {
  month: number;
  principal: number;
  interest: number;
  balance: number;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const INITIAL_VALUES: SimulatorInput = {
  monthly_income: 52000,
  business_age: 6,
  savings: 9000,
  desired_loan_amount: 180000,
};

const FIELD_LABELS: Record<keyof SimulatorInput, { label: string; help: string }> = {
  monthly_income: {
    label: "Monthly Income",
    help: "Your average monthly income (₹5,000 - ₹20,00,000)",
  },
  business_age: {
    label: "Business Age (Years)",
    help: "How long your business has been running (0.5 - 50 years)",
  },
  savings: {
    label: "Savings (₹)",
    help: "Your current savings/reserves (₹0 - ₹1 Crore)",
  },
  desired_loan_amount: {
    label: "Desired Loan Amount (₹)",
    help: "Amount you want to borrow (₹50,000 - ₹50,00,000)",
  },
};

const RISK_TONE = {
  "Low Risk": "green" as const,
  "Medium Risk": "amber" as const,
  "High Risk": "red" as const,
};

// ============================================================================
// UTILITIES
// ============================================================================

/**
 * Calculate EMI using the standard formula:
 * EMI = (P × r × (1 + r)^n) / ((1 + r)^n - 1)
 * where P = principal, r = monthly interest rate, n = number of months
 */
function calculateEMI(principal: number, annualRate: number, monthsDuration: number): number {
  const monthlyRate = annualRate / 100 / 12;
  if (monthlyRate === 0) {
    return principal / monthsDuration;
  }
  const numerator = principal * monthlyRate * Math.pow(1 + monthlyRate, monthsDuration);
  const denominator = Math.pow(1 + monthlyRate, monthsDuration) - 1;
  return numerator / denominator;
}

/**
 * Generate amortization schedule
 */
function generateAmortizationSchedule(
  principal: number,
  annualRate: number,
  monthsDuration: number
): AmortizationRow[] {
  const monthlyRate = annualRate / 100 / 12;
  const emi = calculateEMI(principal, annualRate, monthsDuration);

  const schedule: AmortizationRow[] = [];
  let balance = principal;

  for (let month = 1; month <= monthsDuration; month++) {
    const interestPayment = balance * monthlyRate;
    const principalPayment = emi - interestPayment;
    balance -= principalPayment;

    // Avoid floating point errors on last month
    if (month === monthsDuration) {
      balance = 0;
    }

    schedule.push({
      month,
      principal: Math.round(principalPayment),
      interest: Math.round(interestPayment),
      balance: Math.max(0, Math.round(balance)),
    });
  }

  return schedule;
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export function LoanSimulatorPage() {
  // State
  const [formData, setFormData] = useState<SimulatorInput>(INITIAL_VALUES);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [result, setResult] = useState<SimulatorOutput | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRealData, setIsRealData] = useState(false);
  const [showAmortization, setShowAmortization] = useState(false);
  const [scenarios, setScenarios] = useState<Array<SimulatorOutput & { id: string }>>(
    []
  );

  // Validate form
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};
    try {
      SimulatorInputSchema.parse(formData);
    } catch (err) {
      if (err instanceof z.ZodError) {
        err.errors.forEach((e) => {
          const field = e.path[0] as string;
          errors[field] = e.message;
        });
      }
    }
    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Submit form
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!validateForm()) {
      toast.error("Please fix validation errors");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await api.post("/simulator", formData);
      const simulatorResult = response.data as SimulatorOutput;

      setResult(simulatorResult);
      setIsRealData(true);

      // Add to scenario history
      setScenarios((prev) => [
        ...prev,
        {
          ...simulatorResult,
          id: `scenario-${Date.now()}`,
        },
      ]);

      toast.success("Calculation complete!");
    } catch (err) {
      const message = getApiMessage(err);
      setError(message);
      console.error("Simulator error:", err);

      // Fallback calculation (disclosed as mock)
      const mockResult = calculateFallbackResult(formData);
      setResult(mockResult);
      setIsRealData(false);
      toast.warning("Using fallback calculation");

      // Still add to history
      setScenarios((prev) => [
        ...prev,
        {
          ...mockResult,
          id: `scenario-fallback-${Date.now()}`,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Fallback calculation when API unavailable
  const calculateFallbackResult = (input: SimulatorInput): SimulatorOutput => {
    const debtToIncomeRatio = input.desired_loan_amount / (input.monthly_income * 12);
    const savingsRatio = input.savings / input.desired_loan_amount;
    const businessScore = Math.min(1, input.business_age / 5);

    let approvalProb = 0.5;
    approvalProb += Math.min(0.3, input.monthly_income / 200000);
    approvalProb -= Math.min(0.3, debtToIncomeRatio);
    approvalProb += Math.min(0.2, savingsRatio);
    approvalProb += businessScore * 0.15;
    approvalProb = Math.max(0.1, Math.min(0.95, approvalProb));

    const riskCategory =
      approvalProb > 0.75
        ? ("Low Risk" as const)
        : approvalProb > 0.45
          ? ("Medium Risk" as const)
          : ("High Risk" as const);

    const interestRate =
      approvalProb > 0.75 ? 11.5 : approvalProb > 0.45 ? 16.5 : 22.0;

    const tenure =
      approvalProb > 0.75 ? 24 : approvalProb > 0.45 ? 18 : 12;

    const recommendedEMI = calculateEMI(input.desired_loan_amount, interestRate, tenure);

    return {
      approval_probability: approvalProb,
      risk_category: riskCategory,
      suggested_terms: {
        amount: input.desired_loan_amount,
        interest_rate: interestRate,
        tenure,
      },
      recommended_emi: recommendedEMI,
    };
  };

  // Amortization schedule
  const amortizationSchedule = useMemo(
    () =>
      result
        ? generateAmortizationSchedule(
            result.suggested_terms.amount,
            result.suggested_terms.interest_rate,
            result.suggested_terms.tenure
          )
        : [],
    [result]
  );

  // Summary stats
  const summaryStats = useMemo(() => {
    if (!amortizationSchedule.length) return null;

    const totalInterest = amortizationSchedule.reduce(
      (sum, row) => sum + row.interest,
      0
    );
    const totalPayment =
      result!.suggested_terms.amount + totalInterest;

    return {
      totalInterest,
      totalPayment,
      costOfBorrowing: (
        ((totalInterest / result!.suggested_terms.amount) * 100)
      ).toFixed(1),
    };
  }, [amortizationSchedule, result]);

  // ========================================================================
  // RENDER
  // ========================================================================

  return (
    <div className="grid gap-5">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <Calculator className="h-8 w-8" />
          AI Loan Simulator
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {isRealData
            ? "✓ Using real AI-powered calculations"
            : result && !isRealData
              ? "⚠ Using fallback calculation (API unavailable)"
              : "Enter your details to simulate loan scenarios"}
        </p>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <p className="text-sm">{error}</p>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
        {/* Form Section */}
        <Card>
          <CardTitle>Input Parameters</CardTitle>
          <form className="mt-6 grid gap-5" onSubmit={handleSubmit}>
            {Object.entries(FIELD_LABELS).map(([key, { label, help }]) => (
              <div key={key} className="grid gap-2">
                <div>
                  <Label htmlFor={key} className="font-semibold">
                    {label}
                  </Label>
                  <p className="text-xs text-muted-foreground mt-0.5">{help}</p>
                </div>
                <Input
                  id={key}
                  type="number"
                  value={formData[key as keyof SimulatorInput]}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      [key]: e.target.value ? Number(e.target.value) : "",
                    }))
                  }
                  className={
                    validationErrors[key] ? "border-red-500" : ""
                  }
                  aria-label={label}
                  aria-describedby={validationErrors[key] ? `${key}-error` : undefined}
                />
                {validationErrors[key] && (
                  <p id={`${key}-error`} className="text-xs text-red-600">
                    {validationErrors[key]}
                  </p>
                )}
              </div>
            ))}

            <Button
              type="submit"
              disabled={loading}
              className="w-full"
              aria-label="Calculate loan scenario"
            >
              {loading ? (
                <>
                  <Loader className="h-4 w-4 animate-spin" />
                  {" "}Calculating...
                </>
              ) : (
                <>
                  <Calculator className="h-4 w-4" />
                  {" "}Calculate Scenario
                </>
              )}
            </Button>
          </form>

          {/* Scenario History */}
          {scenarios.length > 0 && (
            <div className="mt-6 border-t pt-6">
              <p className="font-semibold mb-3">Saved Scenarios ({scenarios.length})</p>
              <div className="grid gap-2">
                {scenarios.slice(-3).map((scenario) => (
                  <button
                    key={scenario.id}
                    onClick={() => setResult(scenario)}
                    className="text-left p-2 rounded border hover:bg-muted transition-colors text-sm"
                  >
                    <p className="font-medium">
                      ₹{(scenario.suggested_terms.amount / 100000).toFixed(1)}L @{scenario.suggested_terms.interest_rate}%
                    </p>
                    <p className="text-xs text-muted-foreground">
                      EMI: {formatCurrency(scenario.recommended_emi)}
                    </p>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Card>

        {/* Results Section */}
        <div className="grid gap-5">
          {result ? (
            <>
              {/* Key Metrics */}
              <Card>
                <CardTitle>Suggested Terms</CardTitle>
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  <div className="rounded-lg border p-4 bg-gradient-to-br from-blue-50 to-transparent">
                    <p className="text-sm text-muted-foreground">
                      Approval Probability
                    </p>
                    <p className="mt-2 text-4xl font-bold text-blue-600">
                      {formatPercent(result.approval_probability)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {result.approval_probability > 0.75
                        ? "Strong approval chances"
                        : result.approval_probability > 0.45
                          ? "May require documents"
                          : "Needs more assessment"}
                    </p>
                  </div>

                  <div className="rounded-lg border p-4">
                    <p className="text-sm text-muted-foreground">Risk Category</p>
                    <div className="mt-3">
                      <Badge tone={RISK_TONE[result.risk_category]}>
                        {result.risk_category}
                      </Badge>
                    </div>
                  </div>

                  <div className="rounded-lg border p-4 bg-gradient-to-br from-green-50 to-transparent">
                    <p className="text-sm text-muted-foreground">Recommended EMI</p>
                    <p className="mt-2 text-3xl font-bold text-green-600">
                      {formatCurrency(result.recommended_emi)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {((result.recommended_emi * 100) /
                        result.suggested_terms.amount
                      ).toFixed(1)}
                      % of income
                    </p>
                  </div>

                  <div className="rounded-lg border p-4">
                    <p className="text-sm text-muted-foreground">Interest Rate</p>
                    <p className="mt-2 text-3xl font-bold">
                      {result.suggested_terms.interest_rate}%
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      Tenure: {result.suggested_terms.tenure} months
                    </p>
                  </div>
                </div>
              </Card>

              {/* Cost Summary */}
              {summaryStats && (
                <Card>
                  <CardTitle>Loan Cost Summary</CardTitle>
                  <div className="mt-6 grid gap-4 sm:grid-cols-3">
                    <div>
                      <p className="text-sm text-muted-foreground">Loan Amount</p>
                      <p className="mt-2 text-2xl font-bold">
                        {formatCurrency(result.suggested_terms.amount)}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Interest</p>
                      <p className="mt-2 text-2xl font-bold text-orange-600">
                        {formatCurrency(summaryStats.totalInterest)}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {summaryStats.costOfBorrowing}% of principal
                      </p>
                    </div>
                    <div>
                      <p className="text-sm text-muted-foreground">Total Repayment</p>
                      <p className="mt-2 text-2xl font-bold">
                        {formatCurrency(summaryStats.totalPayment)}
                      </p>
                    </div>
                  </div>
                </Card>
              )}

              {/* Amortization Schedule Toggle */}
              <Card>
                <button
                  onClick={() => setShowAmortization(!showAmortization)}
                  className="w-full flex items-center justify-between p-4 hover:bg-muted transition-colors"
                  aria-expanded={showAmortization}
                  aria-label="Toggle amortization schedule"
                >
                  <CardTitle>Amortization Schedule</CardTitle>
                  <ChevronDown
                    className={`h-5 w-5 transition-transform ${
                      showAmortization ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {showAmortization && (
                  <div className="px-4 pb-4 space-y-4">
                    {/* Charts */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      {/* Principal vs Interest */}
                      <div>
                        <p className="text-sm font-semibold mb-3">
                          Principal vs Interest Payment
                        </p>
                        <ResponsiveContainer width="100%" height={250}>
                          <BarChart
                            data={amortizationSchedule.slice(0, 24)}
                          >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="month" label={{ value: "Month", position: "insideBottomRight", offset: -5 }} />
                            <YAxis />
                            <Tooltip formatter={(value) => formatCurrency(value as number)} />
                            <Legend />
                            <Bar dataKey="principal" stackId="a" fill="#3b82f6" />
                            <Bar dataKey="interest" stackId="a" fill="#ef4444" />
                          </BarChart>
                        </ResponsiveContainer>
                      </div>

                      {/* Outstanding Balance */}
                      <div>
                        <p className="text-sm font-semibold mb-3">
                          Outstanding Balance Over Time
                        </p>
                        <ResponsiveContainer width="100%" height={250}>
                          <LineChart
                            data={amortizationSchedule}
                          >
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="month" label={{ value: "Month", position: "insideBottomRight", offset: -5 }} />
                            <YAxis />
                            <Tooltip formatter={(value) => formatCurrency(value as number)} />
                            <Line
                              type="monotone"
                              dataKey="balance"
                              stroke="#10b981"
                              strokeWidth={2}
                            />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Table */}
                    <div className="overflow-x-auto border rounded">
                      <table className="w-full text-sm">
                        <thead className="border-b bg-muted">
                          <tr>
                            <th className="text-left p-3">Month</th>
                            <th className="text-right p-3">Principal</th>
                            <th className="text-right p-3">Interest</th>
                            <th className="text-right p-3">Balance</th>
                          </tr>
                        </thead>
                        <tbody>
                          {amortizationSchedule.slice(0, 12).map((row) => (
                            <tr key={row.month} className="border-b hover:bg-muted">
                              <td className="p-3">{row.month}</td>
                              <td className="text-right p-3 font-medium text-blue-600">
                                {formatCurrency(row.principal)}
                              </td>
                              <td className="text-right p-3 font-medium text-red-600">
                                {formatCurrency(row.interest)}
                              </td>
                              <td className="text-right p-3 font-medium">
                                {formatCurrency(row.balance)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {amortizationSchedule.length > 12 && (
                        <div className="p-3 text-center text-xs text-muted-foreground border-t">
                          Showing first 12 months of{" "}
                          {amortizationSchedule.length} total months
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </Card>
            </>
          ) : (
            <Card>
              <div className="p-8 text-center">
                <TrendingDown className="h-12 w-12 text-muted-foreground mx-auto mb-3 opacity-50" />
                <p className="text-muted-foreground">
                  Enter your details and click "Calculate Scenario" to see
                  <br />
                  personalized loan recommendations
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
