import { CloudSun, Factory, Sprout } from "lucide-react";
import { useEffect, useState } from "react";

import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Card, CardTitle } from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { api } from "../lib/api";

type RegionalRisk = {
  state: string;
  district: string;
  weather_score: number;
  weather_risk: number;
  agricultural_risk: number;
  economic_risk: number;
  overall_risk: "Low" | "Medium" | "High";
  heatmap: { state: string; district: string; score: number; risk: string }[];
};

const fallback: RegionalRisk = {
  state: "Maharashtra",
  district: "Pune",
  weather_score: 72,
  weather_risk: 38,
  agricultural_risk: 44,
  economic_risk: 31,
  overall_risk: "Medium",
  heatmap: [
    { state: "Maharashtra", district: "Central", score: 72, risk: "Low" },
    { state: "Karnataka", district: "Rural Belt", score: 63, risk: "Medium" },
    { state: "Rajasthan", district: "Rural Belt", score: 42, risk: "High" }
  ]
};

export function RegionalRiskPage() {
  const [state, setState] = useState("Maharashtra");
  const [district, setDistrict] = useState("Pune");
  const [risk, setRisk] = useState<RegionalRisk>(fallback);

  async function load() {
    try {
      const { data } = await api.get("/regional-risk", { params: { state, district } });
      setRisk(data);
    } catch {
      setRisk(fallback);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="grid gap-5">
      <Card>
        <div className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div className="grid gap-2">
            <Label>State</Label>
            <Input value={state} onChange={(event) => setState(event.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label>District</Label>
            <Input value={district} onChange={(event) => setDistrict(event.target.value)} />
          </div>
          <Button onClick={load}>Refresh Risk</Button>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CloudSun className="mb-3 h-6 w-6 text-primary" />
          <div className="text-sm text-muted-foreground">Weather Risk</div>
          <div className="mt-2 text-3xl font-bold">{risk.weather_risk}</div>
        </Card>
        <Card>
          <Sprout className="mb-3 h-6 w-6 text-primary" />
          <div className="text-sm text-muted-foreground">Agricultural Risk</div>
          <div className="mt-2 text-3xl font-bold">{risk.agricultural_risk}</div>
        </Card>
        <Card>
          <Factory className="mb-3 h-6 w-6 text-primary" />
          <div className="text-sm text-muted-foreground">Economic Risk</div>
          <div className="mt-2 text-3xl font-bold">{risk.economic_risk}</div>
        </Card>
        <Card>
          <div className="text-sm text-muted-foreground">Overall District Risk</div>
          <div className="mt-3"><Badge tone={risk.overall_risk === "Low" ? "green" : risk.overall_risk === "Medium" ? "amber" : "red"}>{risk.overall_risk}</Badge></div>
          <div className="mt-3 text-sm text-muted-foreground">Weather score {risk.weather_score}</div>
        </Card>
      </div>

      <Card>
        <CardTitle>District Risk Heatmap</CardTitle>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {risk.heatmap.map((item) => (
            <div
              key={`${item.state}-${item.district}`}
              className={`rounded-lg border p-4 ${
                item.risk === "Low" ? "bg-emerald-500/10" : item.risk === "Medium" ? "bg-amber-500/10" : "bg-rose-500/10"
              }`}
            >
              <div className="font-semibold">{item.state}</div>
              <div className="text-sm text-muted-foreground">{item.district}</div>
              <div className="mt-4 text-3xl font-bold">{item.score}</div>
              <Badge tone={item.risk === "Low" ? "green" : item.risk === "Medium" ? "amber" : "red"}>{item.risk}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
