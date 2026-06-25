import { Download, Loader, Search, AlertCircle, TrendingUp } from "lucide-react";
import { useEffect, useState, useCallback, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { z } from "zod";

import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardTitle } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { toast } from "sonner";
import { api, getApiMessage } from "../../lib/api";
import { lenderDashboardMock } from "../../lib/mockData";
import { formatCurrency, formatPercent } from "../../lib/utils";
import type { Assessment } from "../../types";

// ============================================================================
// TYPES & VALIDATION
// ============================================================================



const ListResponseSchema = z.object({
  assessments: z.array(z.any()),
  pagination: z.object({
    page: z.number(),
    limit: z.number(),
    total: z.number(),
    total_pages: z.number(),
  }),
});

// ============================================================================
// CONSTANTS
// ============================================================================

const RISK_COLORS = {
  "Low Risk": "#10b981",
  "Medium Risk": "#f59e0b",
  "High Risk": "#f43f5e",
};

const RISK_TONE = {
  "Low Risk": "green" as const,
  "Medium Risk": "amber" as const,
  "High Risk": "red" as const,
};

const RISK_OPTIONS = ["Low Risk", "Medium Risk", "High Risk"];
const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 300;

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export function LenderDashboard() {
  const navigate = useNavigate();

  // State
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("");
  const [sortBy, setSortBy] = useState<"created_at" | "trust_score" | "risk_category">("created_at");
  const [sortOrder] = useState<"ASC" | "DESC">("DESC");

  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE, total: 0, total_pages: 0 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRealData, setIsRealData] = useState(false);

  // Debounced search
  const [debouncedSearch, setDebouncedSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1); // Reset to page 1 when searching
    }, SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch assessments
  const fetchAssessments = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: PAGE_SIZE.toString(),
        sort_by: sortBy,
        sort_order: sortOrder,
      });

      if (riskFilter) {
        params.append("risk_category", riskFilter);
      }

      if (debouncedSearch) {
        // Note: Backend should support borrower name search in future
        // For now, filtering on frontend or search within returned data
      }

      const response = await api.get("/assessments/", { params });
      const validated = ListResponseSchema.parse(response.data);

      setAssessments(validated.assessments);
      setPagination(validated.pagination);
      setIsRealData(true);
    } catch (err) {
      const message = getApiMessage(err);
      setError(message);
      console.error("Failed to fetch assessments:", err);
      toast.error("Failed to load assessments. Showing sample data.");
      
      // Fallback to mock
      const mock = lenderDashboardMock;
      setAssessments(mock.applicants);
      setIsRealData(false);
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, sortOrder, riskFilter, debouncedSearch]);

  // Fetch on params change
  useEffect(() => {
    fetchAssessments();
  }, [fetchAssessments]);

  // Calculate metrics from assessments
  const metrics = useMemo(() => {
    const total = pagination.total;
    const approved = assessments.filter(a => a.trust_score >= 700).length;
    const rejected = assessments.filter(a => a.trust_score < 500).length;
    const avgScore = assessments.length > 0
      ? Math.round(assessments.reduce((sum, a) => sum + a.trust_score, 0) / assessments.length)
      : 0;
    const avgApproval = assessments.length > 0
      ? Math.round(assessments.reduce((sum, a) => sum + a.approval_probability * 100, 0) / assessments.length)
      : 0;

    return {
      total_applicants: total,
      approved,
      rejected,
      average_trust_score: avgScore,
      average_approval_probability: avgApproval,
    };
  }, [assessments, pagination]);

  // Risk distribution
  const riskDistribution = useMemo(() => {
    const dist = {
      "Low Risk": 0,
      "Medium Risk": 0,
      "High Risk": 0,
    };
    assessments.forEach(a => {
      dist[a.risk_category]++;
    });
    return [
      { name: "Low Risk", value: dist["Low Risk"], fill: RISK_COLORS["Low Risk"] },
      { name: "Medium Risk", value: dist["Medium Risk"], fill: RISK_COLORS["Medium Risk"] },
      { name: "High Risk", value: dist["High Risk"], fill: RISK_COLORS["High Risk"] },
    ];
  }, [assessments]);

  // Trust score distribution
  const scoreDistribution = useMemo(() => {
    const buckets = {
      "300-400": 0,
      "401-500": 0,
      "501-600": 0,
      "601-700": 0,
      "701-800": 0,
      "801-900": 0,
    };
    assessments.forEach(a => {
      const score = a.trust_score;
      if (score <= 400) buckets["300-400"]++;
      else if (score <= 500) buckets["401-500"]++;
      else if (score <= 600) buckets["501-600"]++;
      else if (score <= 700) buckets["601-700"]++;
      else if (score <= 800) buckets["701-800"]++;
      else buckets["801-900"]++;
    });
    return Object.entries(buckets).map(([bucket, applicants]) => ({ bucket, applicants }));
  }, [assessments]);

  // Export CSV
  const exportCsv = async () => {
    try {
      const response = await api.get("/assessments/export/csv", {
        responseType: "blob",
      });

      const blob = response.data as Blob;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `quantforge-assessments-${new Date().toISOString().split("T")[0]}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      toast.success("Portfolio exported successfully");
    } catch (err) {
      const message = getApiMessage(err);
      console.error("CSV export failed:", err);
      toast.error(`Export failed: ${message}`);
    }
  };

  // Filter assessments by search on frontend (until backend supports it)
  const filteredAssessments = useMemo(() => {
    if (!debouncedSearch) return assessments;
    return assessments.filter(a =>
      a.borrower_name?.toLowerCase().includes(debouncedSearch.toLowerCase())
    );
  }, [assessments, debouncedSearch]);

  // ========================================================================
  // RENDER
  // ========================================================================

  return (
    <div className="grid gap-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Lender Dashboard</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {isRealData ? "✓ Real-time data" : "⚠ Showing sample data (API unavailable)"}
          </p>
        </div>
            <Badge tone="neutral">{pagination.total} Total Applications</Badge>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          <AlertCircle className="h-5 w-5" />
          <div>
            <p className="font-semibold">Failed to load assessments</p>
            <p className="text-sm">{error}</p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => fetchAssessments()}>
            Retry
          </Button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-5">
        {[
          ["Total Applicants", metrics.total_applicants],
          ["Approved (Score ≥700)", metrics.approved],
          ["High Risk (Score <500)", metrics.rejected],
          ["Average Trust Score", metrics.average_trust_score],
          ["Avg Approval Prob.", `${metrics.average_approval_probability}%`],
        ].map(([label, value]) => (
          <Card key={label} aria-label={`${label}: ${value}`}>
            <div className="text-sm text-muted-foreground">{label}</div>
            <div className="mt-2 text-3xl font-bold">{value}</div>
          </Card>
        ))}
      </div>

      {/* Charts */}
      <div className="grid gap-5 xl:grid-cols-3">
        {/* Risk Distribution */}
        <Card>
          <CardTitle>Risk Distribution</CardTitle>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={riskDistribution}
                  dataKey="value"
                  nameKey="name"
                  outerRadius={95}
                  label
                >
                  {riskDistribution.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Score Distribution */}
        <Card>
          <CardTitle>Trust Score Distribution</CardTitle>
          <div className="mt-4 h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scoreDistribution}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="bucket" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="applicants" fill="#14b8a6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Average Scores Trend */}
        <Card>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4" />
            Portfolio Health
          </CardTitle>
          <div className="mt-4 space-y-3">
            <div>
              <p className="text-sm text-muted-foreground">Avg Trust Score</p>
              <p className="text-2xl font-bold">{metrics.average_trust_score}</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Approval Rate</p>
              <p className="text-2xl font-bold">{metrics.average_approval_probability}%</p>
            </div>
            <div>
              <p className="text-sm text-muted-foreground">High-Risk Count</p>
              <p className="text-2xl font-bold text-red-600">{metrics.rejected}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Applicants Table */}
      <Card>
        <div className="mb-4 flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <CardTitle>Applicants ({filteredAssessments.length} of {pagination.total})</CardTitle>
          <div className="flex flex-col gap-2 md:flex-row md:items-center">
            <div className="relative flex-1 md:flex-initial">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-9"
                placeholder="Search applicant name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search applicants"
              />
            </div>
            <select
              className="h-10 rounded-lg border bg-background px-3 text-sm"
              value={riskFilter}
              onChange={(e) => {
                setRiskFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by risk category"
            >
              <option value="">All risk levels</option>
              {RISK_OPTIONS.map(risk => (
                <option key={risk} value={risk}>{risk}</option>
              ))}
            </select>
            <select
              className="h-10 rounded-lg border bg-background px-3 text-sm"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              aria-label="Sort by"
            >
              <option value="created_at">Latest First</option>
              <option value="trust_score">Highest Score</option>
              <option value="risk_category">Risk Level</option>
            </select>
            <Button
              variant="outline"
              onClick={exportCsv}
              disabled={loading}
              aria-label="Export portfolio as CSV"
            >
              {loading ? (
                <Loader className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {" "}CSV
            </Button>
          </div>
        </div>

        {/* Loading State */}
        {loading && (
          <div className="flex items-center justify-center py-12">
            <Loader className="h-6 w-6 animate-spin text-muted-foreground" />
            <span className="ml-2 text-muted-foreground">Loading assessments...</span>
          </div>
        )}

        {/* Empty State */}
        {!loading && filteredAssessments.length === 0 && (
          <div className="py-12 text-center">
            <p className="text-muted-foreground">No assessments found</p>
            {debouncedSearch && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSearch("")}
                className="mt-2"
              >
                Clear search
              </Button>
            )}
          </div>
        )}

        {/* Table */}
        {!loading && filteredAssessments.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="text-muted-foreground">
                  <tr className="border-b">
                    <th className="py-3 font-semibold">Applicant Name</th>
                    <th>Trust Score</th>
                    <th>Risk Level</th>
                    <th>Approval Prob.</th>
                    <th>Recommendation</th>
                    <th>Suggested Amount</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredAssessments.map((item) => (
                    <tr
                      key={item.id}
                      className="border-b last:border-0 hover:bg-muted cursor-pointer transition-colors"
                      onClick={() => navigate(`/assessments/${item.id}`)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          navigate(`/assessments/${item.id}`);
                        }
                      }}
                    >
                      <td className="py-3 font-semibold">{item.borrower_name || "N/A"}</td>
                      <td className="font-bold text-lg">{item.trust_score}</td>
                      <td>
                        <Badge tone={RISK_TONE[item.risk_category]}>
                          {item.risk_category}
                        </Badge>
                      </td>
                      <td>{formatPercent(item.approval_probability)}</td>
                      <td className="max-w-xs text-muted-foreground text-xs">
                        {item.recommendation}
                      </td>
                      <td className="font-semibold">
                        {item.loan_amount ? formatCurrency(item.loan_amount) : "—"}
                      </td>
                      <td>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/assessments/${item.id}`);
                          }}
                        >
                          View →
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {pagination.total_pages > 1 && (
              <div className="mt-4 flex items-center justify-between border-t pt-4">
                <p className="text-sm text-muted-foreground">
                  Page {page} of {pagination.total_pages}
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(Math.max(1, page - 1))}
                    disabled={page === 1}
                  >
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPage(Math.min(pagination.total_pages, page + 1))}
                    disabled={page === pagination.total_pages}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
