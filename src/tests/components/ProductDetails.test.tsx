import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { User } from "@supabase/supabase-js";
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
const { insert, reviews, rows, single } = vi.hoisted(() => {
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
    reviews: vi.fn(() => Promise.resolve({ data: [] as unknown[], error: null })),
    single: vi.fn<() => Promise<{ data: unknown; error: unknown }>>(() =>
      Promise.resolve({ data: null, error: { code: "22P02" } })
    ),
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
          single,
          order: reviews,
        }),
      }),
    }),
  }),
}));

const product: Product = {
  id: "42",
  name: "Widget",
  description: "A widget",
  sizes: [{ size: "", price: 9.99 }],
  stock: 5,
  tags: [],
  photos: { items: [], mainProductImgIdx: 0 },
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

const renderPage = (shown: Product = product, value = auth) =>
  render(
    <AuthContext.Provider value={value}>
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
    renderPage({ ...product, sizes: [{ size: "12 × 14 in", price: 9.99 }] });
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

  it("shows reviews above the suggested products", async () => {
    reviews.mockResolvedValueOnce({
      data: [{ id: "r1", name: null, quote: "Great gift", image: null }],
      error: null,
    });
    renderPage();

    expect(await screen.findByText("Great gift")).toBeInTheDocument();
    await screen.findByRole("heading", { name: "You may also like" });
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)
    ).toEqual(["Reviews", "You may also like"]);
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

  it("gives the owner a fresh copy, so a saved photo order isn't undone by a refresh", async () => {
    const owner = { ...auth, effectiveUser: { id: "owner" } as User };
    single.mockResolvedValueOnce({
      data: { ...rows[0], image: "a.jpg", images: ["b.jpg", "a.jpg"] },
      error: null,
    });

    renderPage(
      { ...product, photos: { items: ["a.jpg", "b.jpg"], mainProductImgIdx: 0 } },
      owner
    );

    expect(
      await screen.findByRole("img", { name: "Widget, photo 2 of 2" })
    ).toHaveAttribute("src", "a.jpg");
  });

  it("fetches the product when the passed copy is from before the photo list", async () => {
    single.mockResolvedValueOnce({
      data: { ...rows[0], image: "a.jpg" },
      error: null,
    });

    renderPage({ ...product, photos: undefined } as unknown as Product);

    expect(await screen.findByRole("img", { name: "Widget" })).toHaveAttribute(
      "src",
      "a.jpg"
    );
  });

  it("keeps showing the product when the owner's fresh copy can't load", async () => {
    const owner = { ...auth, effectiveUser: { id: "owner" } as User };

    renderPage(product, owner);
    await waitFor(() => expect(single).toHaveBeenCalled());

    expect(
      await screen.findByRole("heading", { name: "Widget", level: 1 })
    ).toBeInTheDocument();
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
