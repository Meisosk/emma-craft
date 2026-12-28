import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import type { Product } from "../../types";
import { ProductsView } from "../../components/Products";
import ShopByCategory from "../../components/ShopByCategory";
import { ShopSearchProvider } from "../../contexts/ShopSearchProvider";
import { CartProvider } from "../../contexts/CartProvider";

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
    from: () => ({ insert: () => Promise.resolve({ error: null }) }),
  }),
}));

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

const product = (overrides: Partial<Product>): Product => ({
  id: "1",
  name: "Item",
  sizes: [{ size: "", price: 10 }],
  tags: [],
  photos: { items: [], mainProductImgIdx: 0 },
  saleCount: 0,
  stock: 1,
  isActive: true,
  createdAt: "2026-11-01T00:00:00Z",
  updatedAt: "2026-11-01T00:00:00Z",
  ...overrides,
});

const products = [
  product({
    id: "1",
    name: "Name Bowl",
    tags: ["Gifts"],
    photos: { items: ["/bowl.jpg"], mainProductImgIdx: 0 },
  }),
  product({ id: "2", name: "Soy Candle", tags: ["Candles", "Gifts"] }),
  product({ id: "3", name: "Pine Candle", tags: ["Candles"] }),
];

const noop = vi.fn().mockResolvedValue(undefined);

function renderShop(items: Product[]) {
  return render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <CartProvider>
          <ShopSearchProvider>
            <ShopByCategory products={items} />
            <ProductsView
              products={items}
              loading={false}
              error={null}
              isAdmin={false}
              add={noop}
              edit={noop}
              remove={noop}
            />
          </ShopSearchProvider>
        </CartProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

const categories = () =>
  screen.getByRole("region", { name: "Shop by category" });

describe("ShopByCategory", () => {
  it("shows a tile for each category, with a product photo when there is one", () => {
    renderShop(products);

    const tiles = within(categories()).getAllByRole("button");
    expect(tiles.map((tile) => tile.textContent)).toEqual(["Candles", "Gifts"]);
    expect(within(tiles[1]).getByRole("presentation")).toHaveAttribute(
      "src",
      "/bowl.jpg"
    );
  });

  it("narrows the product list to the chosen category", async () => {
    renderShop(products);

    await userEvent.click(
      within(categories()).getByRole("button", { name: "Candles" })
    );

    expect(screen.getByText("2 of 3 products")).toBeInTheDocument();
    expect(screen.getByText("Soy Candle")).toBeInTheDocument();
    expect(screen.getByText("Pine Candle")).toBeInTheDocument();
    expect(screen.queryByText("Name Bowl")).not.toBeInTheDocument();

    await userEvent.click(
      within(categories()).getByRole("button", { name: "Gifts" })
    );

    expect(screen.getByText("Name Bowl")).toBeInTheDocument();
    expect(screen.queryByText("Pine Candle")).not.toBeInTheDocument();
  });

  it("stays hidden with fewer than two categories", () => {
    renderShop([product({ tags: ["Gifts"] })]);

    expect(
      screen.queryByRole("region", { name: "Shop by category" })
    ).not.toBeInTheDocument();
  });
});
