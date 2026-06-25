import { Activity, Banknote, CheckCircle2, TrendingUp } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { GaugeChart } from "../../components/charts/GaugeChart";
import { Badge } from "../../components/ui/badge";
import { Button } from "../../components/ui/button";
import { Card, CardTitle } from "../../components/ui/card";
import { api } from "../../lib/api";
import { borrowerDashboardMock } from "../../lib/mockData";
import { formatPercent } from "../../lib/utils";
import type { BorrowerDashboardData } from "../../types";

function riskTone(risk?: string) {
  return risk === "Low Risk" ? "green" : risk === "Medium Risk" ? "amber" : "red";
}

export function BorrowerDashboard() {
  const [data, setData] = useState<BorrowerDashboardData>(borrowerDashboardMock);

  useEffect(() => {
    api.get("/borrower/dashboard").then((response) => {
      if (response.data.latest_assessment) {
        setData(response.data);
      }
    }).catch(() => setData(borrowerDashboardMock));
  }, []);

  const latest = data.latest_assessment;

  return (
    <div className="grid gap-5">
      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <div className="mb-3 flex items-center justify-between">
            <CardTitle>Trust Score Card</CardTitle>
            <Badge tone={riskTone(latest?.risk_category)}>{latest?.risk_category || "Not assessed"}</Badge>
          </div>
          <GaugeChart value={latest?.trust_score || 300} />
          <Link to={latest?.id ? `/borrower/results/${latest.id}` : "/borrower/apply"}>
            <Button className="w-full">{latest?.id ? "View Result" : "Create Assessment"}</Button>
          </Link>
        </Card>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card>
            <Banknote className="mb-3 h-6 w-6 text-primary" />
            <div className="text-sm text-muted-foreground">Approval Probability</div>
            <div className="mt-2 text-3xl font-bold">{formatPercent(latest?.approval_probability)}</div>
          </Card>
          <Card>
            <TrendingUp className="mb-3 h-6 w-6 text-primary" />
            <div className="text-sm text-muted-foreground">Income Stability Index</div>
            <div className="mt-2 text-3xl font-bold">82%</div>
          </Card>
          <Card>
            <Activity className="mb-3 h-6 w-6 text-primary" />
            <div className="text-sm text-muted-foreground">Transaction Consistency</div>
            <div className="mt-2 text-3xl font-bold">78%</div>
          </Card>
          <Card>
            <CheckCircle2 className="mb-3 h-6 w-6 text-primary" />
            <div className="text-sm text-muted-foreground">Risk Status</div>
            <div className="mt-2 text-3xl font-bold">{latest?.risk_category || "Pending"}</div>
          </Card>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardTitle>Monthly Income Trend</CardTitle>
          <div className="mt-4 h-72">
            <ResponsiveContainer>
              <AreaChart data={data.monthly_income_trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="income" stroke="#14b8a6" fill="#14b8a633" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card>
          <CardTitle>Transaction Activity</CardTitle>
          <div className="mt-4 h-72">
            <ResponsiveContainer>
              <AreaChart data={data.transaction_activity}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Area type="monotone" dataKey="transactions" stroke="#f59e0b" fill="#f59e0b33" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card>
          <CardTitle>Credit Improvement Suggestions</CardTitle>
          <div className="mt-4 grid gap-3 text-sm text-muted-foreground">
            {["Maintain monthly savings above 15% of income.", "Keep digital transaction activity consistent.", "Reduce expense volatility before applying for larger credit."].map((item) => (
              <div key={item} className="flex gap-2"><CheckCircle2 className="h-4 w-4 text-primary" /> {item}</div>
            ))}
          </div>
        </Card>
        <Card>
          <CardTitle>Recent Assessments</CardTitle>
          <div className="mt-4 grid gap-3">
            {data.assessments.map((assessment) => (
              <div key={assessment.id} className="flex items-center justify-between rounded-lg border p-3">
                <div>
                  <div className="font-semibold">{assessment.trust_score}</div>
                  <div className="text-sm text-muted-foreground">{assessment.recommendation}</div>
                </div>
                <Badge tone={riskTone(assessment.risk_category)}>{assessment.risk_category}</Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
