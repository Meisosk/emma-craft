import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../hooks/useAuth";
import { Skeleton } from "@mui/material";

export function ProtectedRoute(props: { children: ReactNode }) {
  const { children } = props;
  const { effectiveSession, loading } = useAuth();

  if (loading) return <Skeleton />;
  if (!effectiveSession) return <Navigate to="/signin" replace />;

  return <>{children}</>;
}
