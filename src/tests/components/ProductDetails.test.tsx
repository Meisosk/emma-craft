import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  MemoryRouter,
  Routes,
  Route,
  useNavigationType,
} from "react-router-dom";
import ProductDetails from "../../pages/ProductDetails";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import { CartProvider } from "../../contexts/CartProvider";
import type { Product } from "../../types";

// Mocks by relative path don't apply in browser mode here (the space in the
// project folder's path breaks the match), so fake the Supabase package instead.
const { insert, rows } = vi.hoisted(() => {
  const row = (id: string, name: string, tags: string[]) => ({
    id,
    name,
    description: "",
    price: 5,
    tags,
    size: null,
    image: null,
    sale_count: 0,
    stock: 1,
    is_active: true,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });
  return {
    insert: vi.fn(() => Promise.resolve({ error: null })),
    rows: [
      row("42", "Widget", ["home"]),
      row("1", "Mug", []),
      row("2", "Vase", ["home"]),
      row("3", "Scarf", []),
      row("4", "Soap", []),
    ],
  };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
    from: () => ({
      insert,
      select: () => ({
        order: () => Promise.resolve({ data: rows, error: null }),
        eq: () => ({
          single: () =>
            Promise.resolve({ data: null, error: { code: "22P02" } }),
        }),
      }),
    }),
  }),
}));

const product: Product = {
  id: "42",
  name: "Widget",
  description: "A widget",
  price: 9.99,
  stock: 5,
  tags: [],
  image: undefined,
  isActive: true,
  saleCount: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const auth: AuthContextValue = {
  session: null,
  user: null,
  loading: false,
  effectiveSession: null,
  effectiveUser: null,
  viewAsAnonymous: false,
  setViewAsAnonymous: vi.fn(),
  signIn: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn().mockResolvedValue(undefined),
};

function HomeSpy() {
  return <div>Home: {useNavigationType()}</div>;
}

const renderPage = (shown: Product = product) =>
  render(
    <AuthContext.Provider value={auth}>
      <CartProvider>
        {/* Passing the product in router state skips the fetch, as ProductCard does. */}
        <MemoryRouter
          initialEntries={[{ pathname: "/products/42", state: { product: shown } }]}
        >
          <Routes>
            <Route path="/products/:id" element={<ProductDetails />} />
          </Routes>
        </MemoryRouter>
      </CartProvider>
    </AuthContext.Provider>
  );

describe("ProductDetails", () => {
  it("shows the size when it's set", async () => {
    renderPage({ ...product, size: "12 × 14 in" });
    await screen.findByRole("heading", { name: "You may also like" });

    expect(screen.getByText("Size")).toBeInTheDocument();
    expect(screen.getByText("12 × 14 in")).toBeInTheDocument();
  });

  it("leaves the size out when it isn't set", () => {
    renderPage();

    expect(screen.queryByText("Size")).not.toBeInTheDocument();
  });

  describe("Home link", () => {
    const renderWithHistory = (state: Record<string, unknown>) =>
      render(
        <AuthContext.Provider value={auth}>
          <CartProvider>
            <MemoryRouter
              initialEntries={[
                "/?page=earlier",
                "/",
                { pathname: "/products/42", state: { product, ...state } },
              ]}
              initialIndex={2}
            >
              <Routes>
                <Route path="/" element={<HomeSpy />} />
                <Route path="/products/:id" element={<ProductDetails />} />
              </Routes>
            </MemoryRouter>
          </CartProvider>
        </AuthContext.Provider>
      );

    it("goes back in history when the visitor came from the shop", async () => {
      renderWithHistory({ fromProductList: true });

      await userEvent.click(screen.getByRole("link", { name: "Home" }));

      expect(await screen.findByText("Home: POP")).toBeInTheDocument();
    });

    it("opens the shop fresh when the visitor arrived from a link", async () => {
      renderWithHistory({});

      const back = screen.getByRole("link", { name: "Home" });
      expect(back).toHaveAttribute("href", "/");
      await userEvent.click(back);

      expect(await screen.findByText("Home: PUSH")).toBeInTheDocument();
    });
  });

  it("suggests three other products, those sharing a tag first", async () => {
    renderPage({ ...product, tags: ["home"] });

    expect(
      await screen.findByRole("heading", { name: "You may also like" })
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)
    ).toEqual(["Vase", "Mug", "Scarf"]);
  });

  it("shows the tags above the product name", async () => {
    renderPage({ ...product, tags: ["embroidery", "sewing"] });
    await screen.findByRole("heading", { name: "You may also like" });

    expect(screen.getByText("embroidery · sewing")).toBeInTheDocument();
  });

  it("shows the not-found page for a product that doesn't exist", async () => {
    render(
      <AuthContext.Provider value={auth}>
        <CartProvider>
          <MemoryRouter initialEntries={["/products/does-not-exist"]}>
            <Routes>
              <Route path="/products/:id" element={<ProductDetails />} />
            </Routes>
          </MemoryRouter>
        </CartProvider>
      </AuthContext.Provider>
    );

    expect(
      await screen.findByText("This page doesn't exist.")
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("counts the visit under /products", async () => {
    renderPage();

    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({ path: "/products" })
      )
    );
  });
});
