import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Loader,
  Share2,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import { BarChart, Bar, CartesianGrid, Tooltip, XAxis, YAxis, ResponsiveContainer } from "recharts";
import { z } from "zod";
import { toast } from "sonner";

import { GaugeChart } from "../../components/charts/GaugeChart";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardTitle } from "../../components/ui/card";
import { api, getApiMessage } from "../../lib/api";
import { sampleAssessment } from "../../lib/mockData";
import { formatCurrency, formatPercent } from "../../lib/utils";
import type { Assessment } from "../../types";

// ============================================================================
// TYPES & VALIDATION
// ============================================================================

const AssessmentResponseSchema = z.object({
  assessment: z.any(),
  explainability: z.object({
    positive_factors: z.array(z.any()).optional(),
    negative_factors: z.array(z.any()).optional(),
    feature_importance: z.array(z.any()).optional(),
  }).optional(),
});

interface ExtendedAssessment extends Assessment {
  rationale?: string;
  explanation?: string;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const RISK_TONE = {
  "Low Risk": "green" as const,
  "Medium Risk": "amber" as const,
  "High Risk": "red" as const,
};

const SCORE_RANGES = {
  "Excellent": { min: 800, color: "#10b981" },
  "Good": { min: 700, color: "#3b82f6" },
  "Fair": { min: 600, color: "#f59e0b" },
  "Poor": { min: 500, color: "#ef4444" },
  "Very Poor": { min: 0, color: "#dc2626" },
};

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export function ScoreResultPage() {
  const navigate = useNavigate();
  const params = useParams();
  const location = useLocation();
  const pdfContentRef = useRef<HTMLDivElement>(null);

  // State
  const [assessment, setAssessment] = useState<ExtendedAssessment | null>(null);
  const [explainability, setExplainability] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isRealData, setIsRealData] = useState(false);
  const [exporting, setExporting] = useState(false);

  // Initialize from location state or fetch
  useEffect(() => {
    const state = location.state as
      | { assessment?: Assessment; recommendation?: Record<string, unknown> }
      | null
      | undefined;

    // Try to use passed state first
    if (state?.assessment) {
      const combined: ExtendedAssessment = {
        ...state.assessment,
        loan_amount: Number(state.recommendation?.loan_amount || 0),
        interest_rate: Number(state.recommendation?.interest_rate || 0),
        tenure: Number(state.recommendation?.tenure || 0),
        rationale: String(state.recommendation?.rationale || ""),
      };
      setAssessment(combined);
      setIsRealData(true);
      return;
    }

    // If ID present and not demo, fetch from API
    if (!params.id || params.id === "demo-assessment") {
      setAssessment(sampleAssessment as ExtendedAssessment);
      setIsRealData(false);
      return;
    }

    // Fetch from API
    fetchAssessment();
  }, [params.id, location.state]);

  // Fetch assessment with explainability
  const fetchAssessment = async () => {
    if (!params.id || params.id === "demo-assessment") return;

    setLoading(true);
    setError(null);

    try {
      // Fetch assessment
      const assessResponse = await api.get(`/assessments/${params.id}`);
      const validated = AssessmentResponseSchema.parse(assessResponse.data);

      setAssessment(validated.assessment as ExtendedAssessment);
      if (validated.explainability) {
        setExplainability(validated.explainability);
      }

      // Try to fetch explainability separately
      try {
        const explainResponse = await api.get(`/assessments/${params.id}/explainability`);
        if (explainResponse.data?.positive_factors) {
          setExplainability(explainResponse.data);
        }
      } catch (err) {
        console.debug("Could not fetch explainability endpoint:", err);
      }

      setIsRealData(true);
    } catch (err) {
      const message = getApiMessage(err);
      setError(message);
      console.error("Failed to fetch assessment:", err);
      toast.error("Failed to load assessment. Showing sample data.");
      
      // Fallback to sample
      setAssessment(sampleAssessment as ExtendedAssessment);
      setIsRealData(false);
    } finally {
      setLoading(false);
    }
  };

  // Download PDF with chart
  const downloadPdf = async () => {
    if (!assessment || !pdfContentRef.current) return;

    setExporting(true);
    try {
      const canvas = await html2canvas(pdfContentRef.current, {
        scale: 2,
        backgroundColor: "#ffffff",
        logging: false,
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const imgData = canvas.toDataURL("image/png");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      const imgWidth = pdfWidth - 20; // 10mm margin on each side
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let yPosition = 10;

      // Add title
      pdf.setFontSize(18);
      pdf.text("QuantForge Credit Assessment Report", 10, yPosition);
      yPosition += 15;

      // Add generated date
      pdf.setFontSize(10);
      pdf.setTextColor(128, 128, 128);
      pdf.text(`Generated: ${new Date().toLocaleString()}`, 10, yPosition);
      pdf.setTextColor(0, 0, 0);
      yPosition += 10;

      // Add content
      if (imgHeight > pdfHeight - yPosition) {
        // If content is too tall, split across pages
        pdf.addImage(imgData, "PNG", 10, yPosition, imgWidth, imgHeight);
        let heightLeft = imgHeight - (pdfHeight - yPosition);
        let position = 0;

        while (heightLeft > 0) {
          position = heightLeft - imgHeight;
          pdf.addPage();
          pdf.addImage(imgData, "PNG", 10, position, imgWidth, imgHeight);
          heightLeft -= pdfHeight;
        }
      } else {
        pdf.addImage(imgData, "PNG", 10, yPosition, imgWidth, imgHeight);
      }

      // Save
      const filename = `quantforge-assessment-${assessment.id || "demo"}-${new Date().toISOString().split("T")[0]}.pdf`;
      pdf.save(filename);

      toast.success(`Report downloaded as ${filename}`);
    } catch (err) {
      console.error("PDF export failed:", err);
      toast.error("Failed to generate PDF. Please try again.");
    } finally {
      setExporting(false);
    }
  };

  // Share results (copy to clipboard)
  const shareResults = async () => {
    if (!assessment) return;

    const text = `QuantForge Score Assessment:\nTrust Score: ${assessment.trust_score}\nRisk Category: ${assessment.risk_category}\nApproval Probability: ${formatPercent(assessment.approval_probability)}\nSuggested Amount: ${formatCurrency(assessment.loan_amount || 0)}`;

    try {
      await navigator.clipboard.writeText(text);
      toast.success("Assessment copied to clipboard");
    } catch (err) {
      console.error("Share failed:", err);
      toast.error("Failed to copy to clipboard");
    }
  };

  // ========================================================================
  // RENDER
  // ========================================================================

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <Loader className="h-12 w-12 animate-spin text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Loading assessment...</p>
        </div>
      </div>
    );
  }

  if (error && !assessment) {
    return (
      <div className="grid gap-5">
        <Button variant="outline" onClick={() => navigate(-1)} className="w-fit">
          <ArrowLeft className="h-4 w-4" />
          {" "}Back
        </Button>

        <div className="flex items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-6 text-red-800">
          <AlertCircle className="h-6 w-6 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-semibold">Failed to load assessment</p>
            <p className="text-sm mt-1">{error}</p>
          </div>
          <Button size="sm" onClick={fetchAssessment}>
            Retry
          </Button>
        </div>
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground">No assessment found</p>
        <Button variant="outline" onClick={() => navigate(-1)} className="mt-4">
          Go Back
        </Button>
      </div>
    );
  }

  // Helper: get score range description
  const getScoreRange = (score: number) => {
    for (const [name, range] of Object.entries(SCORE_RANGES)) {
      if (score >= range.min) {
        return name;
      }
    }
    return "Unknown";
  };

  // Feature importance chart data
  const chartData = (
    (explainability?.feature_importance ||
      assessment.feature_importance ||
      []) as Array<{ label?: string; feature?: string; importance?: number; impact?: number }>
  )
    .slice(0, 8) // Top 8 factors
    .map((f) => ({
      name: f.label || f.feature || "Unknown",
      importance: Math.round(((f.importance ?? f.impact ?? 0) as number) * 100) / 100,
    }))
    .sort((a, b) => (b.importance ?? 0) - (a.importance ?? 0));

  const positiveFactors = (
    explainability?.positive_factors || assessment.positive_factors || []
  ) as Array<{ label: string; impact?: number }>;

  const negativeFactors = (
    explainability?.negative_factors || assessment.negative_factors || []
  ) as Array<{ label: string; impact?: number }>;

  return (
    <div className="grid gap-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate(-1)}
          className="w-fit"
          aria-label="Go back"
        >
          <ArrowLeft className="h-4 w-4" />
          {" "}Back
        </Button>
        <div className="text-sm text-muted-foreground">
          {isRealData ? "✓ Assessment Results" : "⚠ Sample Assessment (for demo)"}
        </div>
      </div>

      {/* Error banner if fallback */}
      {error && (
        <div className="flex items-center gap-3 rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-yellow-800">
          <AlertCircle className="h-5 w-5 flex-shrink-0" />
          <p className="text-sm">Using sample data — could not load your assessment</p>
          <Button size="sm" variant="ghost" onClick={fetchAssessment}>
            Retry
          </Button>
        </div>
      )}

      {/* Content for PDF export */}
      <div ref={pdfContentRef} className="hidden">
        <div style={{ padding: "20px", backgroundColor: "white" }}>
          <h1 style={{ fontSize: "24px", fontWeight: "bold", marginBottom: "20px" }}>
            QuantForge Credit Assessment
          </h1>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginBottom: "20px" }}>
            <div>
              <p style={{ fontSize: "12px", color: "#666" }}>Trust Score</p>
              <p style={{ fontSize: "32px", fontWeight: "bold" }}>{assessment.trust_score}</p>
            </div>
            <div>
              <p style={{ fontSize: "12px", color: "#666" }}>Risk Category</p>
              <p style={{ fontSize: "32px", fontWeight: "bold" }}>{assessment.risk_category}</p>
            </div>
          </div>
          {chartData.length > 0 && (
            <div style={{ marginTop: "20px", padding: "10px", border: "1px solid #ddd" }}>
              <p style={{ fontSize: "14px", fontWeight: "bold", marginBottom: "10px" }}>
                Feature Importance
              </p>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="importance" fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Main Grid: Score + Metrics */}
      <div className="grid gap-5 xl:grid-cols-[1fr_1.2fr]">
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <CardTitle>Trust Score</CardTitle>
            <div className="text-right">
              <Badge tone={RISK_TONE[assessment.risk_category]}>
                {assessment.risk_category}
              </Badge>
              <p className="text-xs text-muted-foreground mt-1">
                {getScoreRange(assessment.trust_score)}
              </p>
            </div>
          </div>
          <GaugeChart value={Number(assessment.trust_score)} />
          <div className="mt-4 flex gap-2">
            <Button
              className="flex-1"
              onClick={downloadPdf}
              disabled={exporting}
              aria-label="Download assessment as PDF"
            >
              {exporting ? (
                <Loader className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {" "}PDF
            </Button>
            <Button
              variant="outline"
              className="flex-1"
              onClick={shareResults}
              aria-label="Share assessment results"
            >
              <Share2 className="h-4 w-4" />
              {" "}Share
            </Button>
          </div>
        </Card>

        {/* Key Metrics */}
        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <p className="text-sm text-muted-foreground">Approval Probability</p>
            <p className="mt-2 text-4xl font-bold">
              {formatPercent(assessment.approval_probability)}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {assessment.approval_probability > 0.7
                ? "Likely to be approved"
                : assessment.approval_probability > 0.5
                  ? "May be approved with conditions"
                  : "Approval uncertain"}
            </p>
          </Card>
          <Card>
            <p className="text-sm text-muted-foreground">Recommendation</p>
            <p className="mt-2 text-lg font-bold line-clamp-2">
              {assessment.recommendation}
            </p>
          </Card>
          <Card>
            <p className="text-sm text-muted-foreground">Suggested Amount</p>
            <p className="mt-2 text-3xl font-bold">
              {formatCurrency(assessment.loan_amount || 0)}
            </p>
          </Card>
          <Card>
            <p className="text-sm text-muted-foreground">Suggested Terms</p>
            <p className="mt-2 text-2xl font-bold">{assessment.interest_rate}%</p>
            <p className="text-sm text-muted-foreground">{assessment.tenure} months</p>
          </Card>
        </div>
      </div>

      {/* Explainability: Feature Importance Chart */}
      {chartData.length > 0 && (
        <Card>
          <CardTitle>Feature Importance Analysis (SHAP)</CardTitle>
          <p className="text-sm text-muted-foreground mt-2">
            How much each factor influenced your credit score
          </p>
          <div className="mt-6 h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                layout="vertical"
                margin={{ top: 5, right: 30, left: 200, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis type="number" />
                <YAxis dataKey="name" type="category" width={195} />
                <Tooltip formatter={(value) => `${(value as number).toFixed(2)}`} />
                <Bar dataKey="importance" fill="#3b82f6" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-muted-foreground mt-4">
            Higher values indicate stronger influence on your credit score. This analysis uses SHAP
            (SHapley Additive exPlanations) for transparency.
          </p>
        </Card>
      )}

      {/* Positive & Negative Factors */}
      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardTitle className="flex items-center gap-2">
            <ThumbsUp className="h-5 w-5 text-emerald-500" />
            Positive Factors
          </CardTitle>
          <div className="mt-4 grid gap-3">
            {positiveFactors.length > 0 ? (
              positiveFactors.map((factor, idx) => (
                <div
                  key={`${factor.label}-${idx}`}
                  className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-3"
                  role="listitem"
                >
                  <span className="font-medium">{factor.label}</span>
                  <Badge tone="green">
                    +{Math.round((factor.impact || 0) * 100) / 100}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No identified positive factors</p>
            )}
          </div>
        </Card>

        <Card>
          <CardTitle className="flex items-center gap-2">
            <ThumbsDown className="h-5 w-5 text-rose-500" />
            Negative Factors
          </CardTitle>
          <div className="mt-4 grid gap-3">
            {negativeFactors.length > 0 ? (
              negativeFactors.map((factor, idx) => (
                <div
                  key={`${factor.label}-${idx}`}
                  className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 p-3"
                  role="listitem"
                >
                  <span className="font-medium">{factor.label}</span>
                  <Badge tone="red">
                    -{Math.round((factor.impact || 0) * 100) / 100}
                  </Badge>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted-foreground">No identified negative factors</p>
            )}
          </div>
        </Card>
      </div>

      {/* Rationale / Explanation */}
      {(assessment.rationale || assessment.explanation) && (
        <Card>
          <CardTitle>Assessment Explanation</CardTitle>
          <p className="mt-4 text-sm leading-relaxed whitespace-pre-wrap">
            {assessment.rationale || assessment.explanation}
          </p>
        </Card>
      )}

      {/* Next Steps */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4 border-blue-200 bg-blue-50">
          <p className="font-semibold text-blue-900">Next Step</p>
          <p className="mt-2 text-sm text-blue-800">
            {assessment.risk_category === "Low Risk"
              ? "Your loan is ready for approval. Proceed to finalization."
              : assessment.risk_category === "Medium Risk"
                ? "Your loan is under review. We may contact you for additional documentation."
                : "Your loan needs further evaluation. Contact our support team."}
          </p>
        </Card>

        <Card className="p-4 border-purple-200 bg-purple-50">
          <p className="font-semibold text-purple-900">Learn More</p>
          <p className="mt-2 text-sm text-purple-800">
            Understand how we calculated your score and what you can do to improve it.
          </p>
        </Card>

        <Card className="p-4 border-amber-200 bg-amber-50">
          <p className="font-semibold text-amber-900">Questions?</p>
          <p className="mt-2 text-sm text-amber-800">
            Contact our support team at support@quantforge.com for assistance.
          </p>
        </Card>
      </div>
    </div>
  );
}
