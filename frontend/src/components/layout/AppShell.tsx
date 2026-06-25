import {
  BarChart3,
  BrainCircuit,
  Calculator,
  FileText,
  Home,
  LayoutDashboard,
  LogOut,
  Map,
  Moon,
  ShieldCheck,
  Sun
} from "lucide-react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useState } from "react";

import { authStore } from "../../lib/auth";
import { Button } from "../ui/button";

const borrowerLinks = [
  { to: "/borrower", label: "Overview", icon: LayoutDashboard },
  { to: "/borrower/apply", label: "Application", icon: FileText },
  { to: "/simulator", label: "Loan Simulator", icon: Calculator },
  { to: "/regional-risk", label: "Regional Risk", icon: Map }
];

const lenderLinks = [
  { to: "/lender", label: "Dashboard", icon: BarChart3 },
  { to: "/explainability", label: "Explainability", icon: BrainCircuit },
  { to: "/regional-risk", label: "Regional Risk", icon: Map },
  { to: "/simulator", label: "Loan Simulator", icon: Calculator }
];

export function AppShell() {
  const navigate = useNavigate();
  const user = authStore.getUser();
  const [dark, setDark] = useState(document.documentElement.classList.contains("dark"));
  const links = user?.role === "lender" ? lenderLinks : borrowerLinks;

  function toggleTheme() {
    document.documentElement.classList.toggle("dark");
    setDark(document.documentElement.classList.contains("dark"));
  }

  function logout() {
    authStore.clear();
    navigate("/login");
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[260px_1fr]">
      <aside className="border-b bg-background/80 p-4 backdrop-blur md:min-h-screen md:border-b-0 md:border-r">
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-bold">QuantForge Score</div>
            <div className="text-xs text-muted-foreground">Credit Intelligence</div>
          </div>
        </div>

        <nav className="grid gap-2">
          {links.map((link) => (
            <NavLink
              key={link.to}
              to={link.to}
              end={link.to === "/borrower" || link.to === "/lender"}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  isActive ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                }`
              }
            >
              <link.icon className="h-4 w-4" />
              {link.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-8 grid gap-2">
          <Button variant="outline" onClick={toggleTheme}>
            {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            Theme
          </Button>
          <Button variant="ghost" onClick={logout}>
            <LogOut className="h-4 w-4" />
            Logout
          </Button>
        </div>
      </aside>

      <main className="min-w-0 p-4 md:p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-sm text-muted-foreground">Signed in as {user?.role}</div>
            <h1 className="text-2xl font-bold">{user?.name || "QuantForge User"}</h1>
          </div>
          <NavLink to="/">
            <Button variant="secondary">
              <Home className="h-4 w-4" />
              Home
            </Button>
          </NavLink>
        </div>
        <Outlet />
      </main>
    </div>
  );
}
