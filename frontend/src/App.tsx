import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { AppShell } from "./components/layout/AppShell";
import { ProtectedRoute } from "./components/layout/ProtectedRoute";
import { ToastProvider } from "./components/ui/toast";
import { LoginPage } from "./pages/auth/LoginPage";
import { BorrowerApplication } from "./pages/borrower/BorrowerApplication";
import { BorrowerDashboard } from "./pages/borrower/BorrowerDashboard";
import { ScoreResultPage } from "./pages/borrower/ScoreResultPage";
import { LandingPage } from "./pages/LandingPage";
import { ExplainabilityDashboard } from "./pages/lender/ExplainabilityDashboard";
import { LenderDashboard } from "./pages/lender/LenderDashboard";
import { LoanSimulatorPage } from "./pages/LoanSimulatorPage";
import { RegionalRiskPage } from "./pages/RegionalRiskPage";

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppShell />}>
              <Route element={<ProtectedRoute role="borrower" />}>
                <Route path="/borrower" element={<BorrowerDashboard />} />
                <Route path="/borrower/apply" element={<BorrowerApplication />} />
                <Route path="/borrower/results/:id" element={<ScoreResultPage />} />
              </Route>

              <Route element={<ProtectedRoute role="lender" />}>
                <Route path="/lender" element={<LenderDashboard />} />
                <Route path="/explainability" element={<ExplainabilityDashboard />} />
              </Route>

              <Route path="/simulator" element={<LoanSimulatorPage />} />
              <Route path="/regional-risk" element={<RegionalRiskPage />} />
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
