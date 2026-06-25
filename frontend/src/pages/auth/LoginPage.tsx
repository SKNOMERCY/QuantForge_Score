import { ShieldCheck } from "lucide-react";
import { FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { Button } from "../../components/ui/button";
import { Card } from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { useToast } from "../../components/ui/toast";
import { api, getApiMessage } from "../../lib/api";
import { authStore } from "../../lib/auth";
import type { Role } from "../../types";

export function LoginPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [role, setRole] = useState<Role>("borrower");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("borrower1@quantforge.demo");
  const [password, setPassword] = useState("password123");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setLoading(true);

    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const { data } = await api.post(endpoint, {
        name: mode === "register" ? name : undefined,
        email,
        password,
        role
      });
      authStore.setSession(data.token, data.user);
      toast("Signed in successfully", "success");
      navigate(role === "lender" ? "/lender" : "/borrower");
    } catch (error) {
      toast(getApiMessage(error), "error");
    } finally {
      setLoading(false);
    }
  }

  function useDemo(selectedRole: Role) {
    setRole(selectedRole);
    setEmail(selectedRole === "lender" ? "lender@quantforge.demo" : "borrower1@quantforge.demo");
    setPassword("password123");
  }

  return (
    <div className="grid min-h-screen place-items-center px-4 py-10">
      <Card className="w-full max-w-md">
        <Link to="/" className="mb-8 flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary text-primary-foreground">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="font-bold">QuantForge Score</div>
            <div className="text-xs text-muted-foreground">Secure platform access</div>
          </div>
        </Link>

        <div className="mb-6 grid grid-cols-2 rounded-lg bg-muted p-1">
          <button className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "login" ? "bg-background shadow-sm" : ""}`} onClick={() => setMode("login")}>Login</button>
          <button className={`rounded-md px-3 py-2 text-sm font-semibold ${mode === "register" ? "bg-background shadow-sm" : ""}`} onClick={() => setMode("register")}>Register</button>
        </div>

        <form className="grid gap-4" onSubmit={submit}>
          {mode === "register" && (
            <div className="grid gap-2">
              <Label>Name</Label>
              <Input value={name} onChange={(event) => setName(event.target.value)} required />
            </div>
          )}

          <div className="grid gap-2">
            <Label>Email</Label>
            <Input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
          </div>

          <div className="grid gap-2">
            <Label>Password</Label>
            <Input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} />
          </div>

          <div className="grid gap-2">
            <Label>Role</Label>
            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant={role === "borrower" ? "default" : "outline"} onClick={() => useDemo("borrower")}>Borrower</Button>
              <Button type="button" variant={role === "lender" ? "default" : "outline"} onClick={() => useDemo("lender")}>Lender</Button>
            </div>
          </div>

          <Button type="submit" size="lg" disabled={loading}>
            {loading ? "Signing in..." : mode === "login" ? "Login" : "Create Account"}
          </Button>
        </form>
      </Card>
    </div>
  );
}
