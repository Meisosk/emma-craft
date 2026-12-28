import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import type { Session, User } from "@supabase/supabase-js";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import Layout from "../../components/Layout";
import { CartProvider } from "../../contexts/CartProvider";
import { ShopSearchProvider } from "../../contexts/ShopSearchProvider";
import { SHOP_NAME } from "../../lib/constants";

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

function renderAt(path: string, auth: AuthContextValue = mockAuth()) {
  return render(
    <AuthContext.Provider value={auth}>
      <CartProvider>
        <ShopSearchProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<div>Home content</div>} />
                <Route path="/products/:id" element={<div>Product content</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ShopSearchProvider>
      </CartProvider>
    </AuthContext.Provider>
  );
}

describe("Layout", () => {
  it.each([
    ["/", "Home content"],
    ["/products/1", "Product content"],
  ])("wraps %s in the header and footer", (path, content) => {
    renderAt(path);

    expect(screen.getByText(content)).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
  });

  it("links the shop name back home", () => {
    renderAt("/products/1");

    expect(screen.getByRole("link", { name: SHOP_NAME })).toHaveAttribute(
      "href",
      "/"
    );
  });

  it("has a Home link in the header", () => {
    renderAt("/products/1");

    expect(screen.getByRole("link", { name: "Home" })).toHaveAttribute(
      "href",
      "/"
    );
  });

  it("takes a search made on another page to the product list", async () => {
    renderAt("/products/1");

    await userEvent.type(screen.getByLabelText("Search products"), "bowl{Enter}");

    expect(screen.getByText("Home content")).toBeInTheDocument();
    expect(screen.getByLabelText("Search products")).toHaveValue("bowl");
  });

  it("links to the ordering help from the footer", () => {
    renderAt("/");

    expect(
      screen.getByRole("link", { name: "How ordering works" })
    ).toHaveAttribute("href", "/help#ordering");
    expect(
      screen.getByRole("link", { name: "Pickup and payment" })
    ).toHaveAttribute("href", "/help#pickup");
  });

  it.each(["/", "/products/1"])("links to the About page from %s", (path) => {
    renderAt(path);

    expect(
      within(screen.getByRole("banner")).getByRole("link", { name: "About" })
    ).toHaveAttribute("href", "/about");
  });

  it("shows the admin banner only when signed in", () => {
    const { unmount } = renderAt("/");
    expect(screen.queryByText("Sign out")).not.toBeInTheDocument();
    unmount();

    const user = { role: "admin", email: "joe@example.com" } as User;
    renderAt(
      "/",
      mockAuth({ session: { user } as Session, user, effectiveUser: user })
    );
    expect(screen.getByText("Sign out")).toBeInTheDocument();
  });
});
