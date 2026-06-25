import { Navigate, Outlet } from "react-router-dom";

import { authStore } from "../../lib/auth";
import type { Role } from "../../types";

export function ProtectedRoute({ role }: { role?: Role }) {
  const user = authStore.getUser();
  const token = authStore.getToken();

  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }

  if (role && user.role !== role) {
    return <Navigate to={user.role === "lender" ? "/lender" : "/borrower"} replace />;
  }

  return <Outlet />;
}
