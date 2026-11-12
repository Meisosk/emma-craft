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
import { CartProvider } from "../../contexts/CartProvider";
import type { Product } from "../../types";

// Mocks by relative path don't apply in browser mode here (the space in the
// project folder's path breaks the match), so fake the Supabase package instead.
const { insert } = vi.hoisted(() => ({
  insert: vi.fn(() => Promise.resolve({ error: null })),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
    from: () => ({ insert }),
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

function HomeSpy() {
  return <div>Home: {useNavigationType()}</div>;
}

const renderPage = (shown: Product = product) =>
  render(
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
  );

describe("ProductDetails", () => {
  it("shows the size when it's set", () => {
    renderPage({ ...product, size: "12 × 14 in" });

    expect(screen.getByText("Size: 12 × 14 in")).toBeInTheDocument();
  });

  it("leaves the size out when it isn't set", () => {
    renderPage();

    expect(screen.queryByText(/Size:/)).not.toBeInTheDocument();
  });

  describe("Back to products", () => {
    const renderWithHistory = (state: Record<string, unknown>) =>
      render(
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
      );

    it("goes back in history when the visitor came from the shop", async () => {
      renderWithHistory({ fromShop: true });

      await userEvent.click(screen.getByRole("link", { name: "Back to products" }));

      expect(await screen.findByText("Home: POP")).toBeInTheDocument();
    });

    it("opens the shop fresh when the visitor arrived from a link", async () => {
      renderWithHistory({});

      const back = screen.getByRole("link", { name: "Back to products" });
      expect(back).toHaveAttribute("href", "/");
      await userEvent.click(back);

      expect(await screen.findByText("Home: PUSH")).toBeInTheDocument();
    });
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
