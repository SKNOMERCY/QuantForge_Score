import {
  ArrowRight,
  BadgeIndianRupee,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  DatabaseZap,
  LineChart,
  ShieldCheck
} from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";

const stats = [
  { label: "Alternative signals processed", value: "10k+" },
  { label: "Trust Score range", value: "300-900" },
  { label: "Model explainability", value: "SHAP" }
];

const features = [
  { icon: ShieldCheck, title: "Trust Score", text: "A lender-facing score built from cash flow, savings, transaction, business, and regional signals." },
  { icon: BrainCircuit, title: "Explainable AI", text: "Clear positive and negative contributors for every risk assessment." },
  { icon: BadgeIndianRupee, title: "Loan Simulator", text: "Scenario testing for ticket size, EMI, probability, and risk category." },
  { icon: BarChart3, title: "Risk Intelligence", text: "Portfolio views for score distribution, regional exposure, and applicant quality." }
];

export function LandingPage() {
  return (
    <div className="min-h-screen">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-4 py-5">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="text-lg font-bold">QuantForge Score</div>
            <div className="text-xs text-muted-foreground">B2B Credit Intelligence Platform</div>
          </div>
        </div>
        <Link to="/login">
          <Button>Login</Button>
        </Link>
      </header>

      <main>
        <section className="mx-auto grid max-w-7xl gap-8 px-4 pb-16 pt-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <div className="mb-4 inline-flex rounded-full border bg-background/70 px-3 py-1 text-sm text-muted-foreground">
              Unlocking Credit for the Underserved Through Explainable AI
            </div>
            <h1 className="max-w-4xl text-5xl font-bold leading-tight md:text-7xl">
              Alternative credit intelligence for lenders serving thin-file borrowers.
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-muted-foreground">
              QuantForge Score gives MFIs, NBFCs, rural banks, cooperatives, FinTech lenders, and public loan programs explainable borrower risk assessments.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/login">
                <Button size="lg">
                  Launch Platform
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#how-it-works">
                <Button size="lg" variant="outline">See Workflow</Button>
              </a>
            </div>
          </div>

          <Card className="grid gap-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm text-muted-foreground">Portfolio intelligence</div>
                <div className="text-2xl font-bold">Risk Assessment Console</div>
              </div>
              <LineChart className="h-8 w-8 text-primary" />
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-lg border bg-background/60 p-4">
                  <div className="text-2xl font-bold">{stat.value}</div>
                  <div className="mt-2 text-xs text-muted-foreground">{stat.label}</div>
                </div>
              ))}
            </div>
            <div className="rounded-lg border bg-background/60 p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="font-semibold">Sample Trust Score</span>
                <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-sm font-semibold text-emerald-600 dark:text-emerald-300">Low Risk</span>
              </div>
              <div className="h-3 rounded-full bg-muted">
                <div className="h-3 w-[78%] rounded-full bg-primary" />
              </div>
              <div className="mt-4 grid gap-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Stable monthly income deposits</div>
                <div className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" /> Strong digital transaction consistency</div>
              </div>
            </div>
          </Card>
        </section>

        <section className="border-y bg-background/60">
          <div className="mx-auto grid max-w-7xl gap-6 px-4 py-14 md:grid-cols-3">
            <Card><h2 className="text-xl font-bold">Problem</h2><p className="mt-3 text-muted-foreground">Millions of viable borrowers lack formal credit histories, so lenders often reject them or apply blunt risk assumptions.</p></Card>
            <Card><h2 className="text-xl font-bold">Platform Role</h2><p className="mt-3 text-muted-foreground">QuantForge Score is not a bank, lender, or marketplace. It provides intelligence to lenders who make their own decisions.</p></Card>
            <Card><h2 className="text-xl font-bold">Outcome</h2><p className="mt-3 text-muted-foreground">Lenders can evaluate borrower potential using explainable alternative data and consistent risk policy signals.</p></Card>
          </div>
        </section>

        <section id="how-it-works" className="mx-auto max-w-7xl px-4 py-16">
          <h2 className="text-3xl font-bold">How It Works</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {["Borrower profile", "Alternative signals", "AI trust score", "Lender recommendation"].map((step, index) => (
              <Card key={step}>
                <div className="mb-4 grid h-9 w-9 place-items-center rounded-lg bg-primary text-primary-foreground">{index + 1}</div>
                <h3 className="font-semibold">{step}</h3>
                <p className="mt-2 text-sm text-muted-foreground">Structured data becomes a transparent assessment that lenders can review.</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-7xl px-4 py-8">
          <h2 className="text-3xl font-bold">Features</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {features.map((feature) => (
              <Card key={feature.title}>
                <feature.icon className="mb-4 h-7 w-7 text-primary" />
                <h3 className="font-semibold">{feature.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{feature.text}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="mx-auto grid max-w-7xl gap-6 px-4 py-16 lg:grid-cols-2">
          <Card>
            <h2 className="text-3xl font-bold">Target Customers</h2>
            <div className="mt-5 grid gap-3 text-muted-foreground">
              {["MFIs", "NBFCs", "FinTech lenders", "Rural banks", "Cooperatives", "Government loan programs"].map((item) => (
                <div key={item} className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-primary" /> {item}</div>
              ))}
            </div>
          </Card>
          <Card>
            <DatabaseZap className="mb-4 h-8 w-8 text-primary" />
            <h2 className="text-3xl font-bold">Technology</h2>
            <p className="mt-4 text-muted-foreground">React, Express, PostgreSQL, FastAPI, XGBoost, and SHAP packaged with Docker for local demo and deployment.</p>
          </Card>
        </section>

        <section className="mx-auto max-w-7xl px-4 pb-16">
          <Card className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
            <div>
              <h2 className="text-3xl font-bold">Start assessing underserved borrowers.</h2>
              <p className="mt-2 text-muted-foreground">Use explainable AI to make credit review more consistent and inclusive.</p>
            </div>
            <Link to="/login">
              <Button size="lg">Open QuantForge</Button>
            </Link>
          </Card>
        </section>
      </main>
    </div>
  );
}
