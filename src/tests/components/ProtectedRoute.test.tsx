import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import type { Session, User } from "@supabase/supabase-js";

import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import { ProtectedRoute } from "../../components/ProtectedRoute";

function mockAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  return {
    session: null,
    user: null,
    loading: false,
    effectiveSession: null,
    effectiveUser: null,
    viewAsAnonymous: false,
    setViewAsAnonymous: vi.fn(),
    signIn: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

function renderProtected(auth: AuthContextValue) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={["/admin"]}>
        <Routes>
          <Route
            path="/admin"
            element={
              <ProtectedRoute>
                <div>Admin content</div>
              </ProtectedRoute>
            }
          />

          <Route path="/signin" element={<div>Sign in page</div>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

describe("ProtectedRoute", () => {
  it("shows nothing conclusive while loading", () => {
    renderProtected(
      mockAuth({
        loading: true,
        effectiveSession: null,
      })
    );

    expect(screen.queryByText("Admin content")).not.toBeInTheDocument();
  });

  it("redirects to /signin when there is no session", () => {
    renderProtected(
      mockAuth({
        loading: false,
        effectiveSession: null,
      })
    );

    expect(screen.getByText("Sign in page")).toBeInTheDocument();
  });

  it("renders children when a session exists", () => {
    renderProtected(
      mockAuth({
        loading: false,
        effectiveSession: {
          user: {
            id: "1",
          } as User,
        } as Session,
      })
    );

    expect(screen.getByText("Admin content")).toBeInTheDocument();
  });
});
