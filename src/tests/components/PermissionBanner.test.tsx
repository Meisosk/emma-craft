import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { Session, User } from "@supabase/supabase-js";

import PermissionBanner from "../../components/PermissionBanner";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";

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

function renderPermissionBanner(auth: AuthContextValue) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter>
        <PermissionBanner />
      </MemoryRouter>
    </AuthContext.Provider>
  );
}

const fakeUser = {
  role: "admin",
  email: "joe@example.com",
} as User;

const fakeSession = {
  user: fakeUser,
} as Session;

describe("PermissionBanner", () => {
  it("renders nothing when there is no session", () => {
    const { container } = renderPermissionBanner(
      mockAuth({
        session: null,
      })
    );

    expect(container).toBeEmptyDOMElement();
  });

  it("shows the user's role and email when signed in", () => {
    renderPermissionBanner(
      mockAuth({
        session: fakeSession,
        effectiveUser: fakeUser,
      })
    );

    expect(screen.getByText("admin")).toBeInTheDocument();
    expect(screen.getByText("joe@example.com")).toBeInTheDocument();
  });

  it("shows anonymous when signed in with no effective user", () => {
    renderPermissionBanner(
      mockAuth({
        session: fakeSession,
        effectiveUser: null,
        viewAsAnonymous: true,
      })
    );

    expect(screen.getByText("anonymous")).toBeInTheDocument();
  });

  it("toggles view-as-anonymous", async () => {
    const setViewAsAnonymous = vi.fn();

    renderPermissionBanner(
      mockAuth({
        session: fakeSession,
        effectiveUser: fakeUser,
        setViewAsAnonymous,
      })
    );

    await userEvent.click(screen.getByRole("switch"));

    expect(setViewAsAnonymous).toHaveBeenCalledWith(true);
  });

  it("calls signOut when clicking Sign out", async () => {
    const signOut = vi.fn().mockResolvedValue(undefined);

    renderPermissionBanner(
      mockAuth({
        session: fakeSession,
        effectiveUser: fakeUser,
        signOut,
      })
    );

    await userEvent.click(screen.getByRole("button", { name: /sign out/i }));

    expect(signOut).toHaveBeenCalledOnce();
  });
});
