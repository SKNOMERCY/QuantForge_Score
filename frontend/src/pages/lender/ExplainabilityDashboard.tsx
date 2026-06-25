import { BrainCircuit } from "lucide-react";
import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Badge } from "../../components/ui/badge";
import { Card, CardTitle } from "../../components/ui/card";
import { api } from "../../lib/api";
import { lenderDashboardMock, sampleAssessment } from "../../lib/mockData";
import type { Assessment } from "../../types";

export function ExplainabilityDashboard() {
  const [assessment, setAssessment] = useState<Assessment>(sampleAssessment);

  useEffect(() => {
    api.get("/lender/dashboard")
      .then(async (response) => {
        const first = response.data.applicants?.[0];
        if (!first?.id) return;
        const explanation = await api.get(`/assessments/${first.id}/explainability`);
        setAssessment({ ...first, ...explanation.data });
      })
        .catch(() => {
        const fallback = lenderDashboardMock.applicants[0];
        if (fallback) setAssessment(fallback);
      });
  }, []);

  return (
    <div className="grid gap-5">
      <Card>
        <CardTitle className="flex items-center gap-2"><BrainCircuit className="h-5 w-5 text-primary" /> Explainability Dashboard</CardTitle>
        <div className="mt-3 text-sm text-muted-foreground">
          Assessment {assessment.id} with trust score {assessment.trust_score}.
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardTitle>Positive Contributors</CardTitle>
          <div className="mt-4 grid gap-3">
            {(assessment.positive_factors || []).map((factor) => (
              <div key={factor.label} className="flex items-center justify-between rounded-lg border p-3">
                <span>{factor.label}</span>
                <Badge tone="green">+{factor.impact}</Badge>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <CardTitle>Negative Contributors</CardTitle>
          <div className="mt-4 grid gap-3">
            {(assessment.negative_factors || []).map((factor) => (
              <div key={factor.label} className="flex items-center justify-between rounded-lg border p-3">
                <span>{factor.label}</span>
                <Badge tone="red">-{factor.impact}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle>Feature Importance</CardTitle>
        <div className="mt-4 h-80">
          <ResponsiveContainer>
            <BarChart data={assessment.feature_importance || []} layout="vertical" margin={{ left: 24 }}>
              <CartesianGrid strokeDasharray="3 3" horizontal={false} />
              <XAxis type="number" />
              <YAxis dataKey="label" type="category" width={150} />
              <Tooltip />
              <Bar dataKey="importance" fill="#14b8a6" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
