import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import { CartProvider } from "../../contexts/CartProvider";
import { ShopSearchProvider } from "../../contexts/ShopSearchProvider";
import Layout from "../../components/Layout";
import ProductDetails from "../../pages/ProductDetails";
import type { CartItem, Product } from "../../types";

const { insert, inIds } = vi.hoisted(() => ({
  insert: vi.fn(() => Promise.resolve({ error: null })),
  inIds: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
    from: () => ({
      insert,
      select: () => ({
        in: inIds,
        order: () => Promise.resolve({ data: [], error: null }),
      }),
    }),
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

const candle: CartItem = {
  productId: "1",
  name: "Candle",
  price: 12,
  quantity: 2,
};

const mug: CartItem = {
  productId: "2",
  name: "Mug",
  price: 18,
  quantity: 1,
};

const row = (item: CartItem) => ({
  id: item.productId,
  name: item.name,
  description: "",
  price: item.price,
  tags: [],
  size: null,
  image: null,
  sale_count: 0,
  stock: 1,
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
});

const storeCart = (items: CartItem[]) =>
  localStorage.setItem("emma-craft-cart", JSON.stringify(items));

const renderShop = (path = "/", shown = product) =>
  render(
    <AuthContext.Provider value={auth}>
      <CartProvider>
        <ShopSearchProvider>
          <MemoryRouter
            initialEntries={[
              path === "/" ? path : { pathname: path, state: { product: shown } },
            ]}
          >
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<div>Home content</div>} />
                <Route path="/products/:id" element={<ProductDetails />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ShopSearchProvider>
      </CartProvider>
    </AuthContext.Provider>
  );

const openCart = async (count: string) => {
  await userEvent.click(screen.getByRole("button", { name: `Cart, ${count}` }));
  return screen.findByRole("dialog", { name: "Your cart" });
};

const removeDialog = () =>
  screen.queryByRole("dialog", { name: "Remove from your cart?" });

beforeEach(() => {
  localStorage.clear();
  inIds.mockReset();
});

describe("Add to Cart", () => {
  it("adds the product with the chosen quantity", async () => {
    renderShop("/products/42");

    await userEvent.click(
      screen.getByRole("button", { name: "Increase quantity" })
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Increase quantity" })
    );
    await userEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

    expect(
      screen.getByRole("button", { name: "Cart, 3 items" })
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Added" })).toBeInTheDocument();
  });

  it("increases the quantity when the same product is added again", async () => {
    inIds.mockResolvedValue({
      data: [{ ...row(candle), id: "42", name: "Widget", price: 9.99 }],
      error: null,
    });
    renderShop("/products/42");

    await userEvent.click(screen.getByRole("button", { name: "Add to Cart" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Increase quantity" })
    );
    await userEvent.click(screen.getByRole("button", { name: "Added" }));

    const drawer = await openCart("3 items");
    const rows = within(drawer).getAllByRole("listitem");
    expect(rows).toHaveLength(1);
    expect(
      within(rows[0]).getByRole("status", { name: "Widget quantity" })
    ).toHaveTextContent("3");
  });

  it("keeps each size on its own line with its own price", async () => {
    const sizes = [
      { size: "8 in", price: 10 },
      { size: "10 in", price: 15 },
    ];
    const sized = { ...row(candle), id: "42", name: "Widget", price: 10, sizes };
    inIds.mockResolvedValue({ data: [sized], error: null });
    renderShop("/products/42", { ...product, sizes });

    await userEvent.click(screen.getByRole("button", { name: "Add to Cart" }));
    await userEvent.click(screen.getByRole("combobox", { name: "Size" }));
    await userEvent.click(screen.getByRole("option", { name: "10 in – $15.00" }));
    expect(screen.getByText("$15.00")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Added" }));

    const drawer = await openCart("2 items");
    await waitFor(() => expect(inIds).toHaveBeenCalled());
    expect(within(drawer).getAllByRole("listitem")).toHaveLength(2);
    expect(within(drawer).getByTestId("cart-total")).toHaveTextContent("$25.00");

    await userEvent.click(
      within(drawer).getByRole("button", {
        name: "Increase Widget (10 in) quantity",
      })
    );
    expect(within(drawer).getByTestId("cart-total")).toHaveTextContent("$40.00");
  });

  it("drops a size that's no longer sold", async () => {
    storeCart([
      { ...candle, size: "8 in" },
      { ...candle, size: "10 in" },
    ]);
    const sizes = [
      { size: "10 in", price: 20 },
      { size: "12 in", price: 30 },
    ];
    inIds.mockResolvedValue({ data: [{ ...row(candle), sizes }], error: null });
    renderShop();

    const drawer = await openCart("4 items");
    await waitFor(() =>
      expect(within(drawer).getAllByRole("listitem")).toHaveLength(1)
    );
    expect(within(drawer).getByTestId("cart-total")).toHaveTextContent("$40.00");
  });

  it("keeps the cart after a reload", async () => {
    const { unmount } = renderShop("/products/42");
    await userEvent.click(screen.getByRole("button", { name: "Add to Cart" }));
    unmount();

    renderShop();

    expect(
      screen.getByRole("button", { name: "Cart, 1 item" })
    ).toBeInTheDocument();
  });
});

describe("Cart", () => {
  it("shows a friendly message when empty", async () => {
    renderShop();

    const drawer = await openCart("0 items");

    expect(within(drawer).getByText("Your cart is empty")).toBeInTheDocument();
    expect(
      within(drawer).getByRole("link", { name: "Browse products" })
    ).toHaveAttribute("href", "/#products");
    expect(inIds).not.toHaveBeenCalled();
  });

  it("counts quantities in the badge and lists items with a total", async () => {
    storeCart([candle, mug]);
    inIds.mockResolvedValue({ data: [row(candle), row(mug)], error: null });
    renderShop();

    const drawer = await openCart("3 items");

    expect(within(drawer).getAllByRole("listitem")).toHaveLength(2);
    expect(within(drawer).getByTestId("cart-total")).toHaveTextContent(
      "$42.00"
    );
  });

  it("changes quantities and removes items", async () => {
    storeCart([candle, mug]);
    inIds.mockResolvedValue({ data: [row(candle), row(mug)], error: null });
    renderShop();
    const drawer = await openCart("3 items");

    await userEvent.click(
      within(drawer).getByRole("button", { name: "Increase Mug quantity" })
    );
    expect(
      within(drawer).getByRole("status", { name: "Mug quantity" })
    ).toHaveTextContent("2");

    await userEvent.click(
      within(drawer).getByRole("button", { name: "Remove Candle" })
    );
    await userEvent.click(
      within(removeDialog()!).getByRole("button", { name: "Remove" })
    );
    await waitFor(() => expect(removeDialog()).not.toBeInTheDocument());
    expect(within(drawer).getAllByRole("listitem")).toHaveLength(1);
    expect(within(drawer).getByTestId("cart-total")).toHaveTextContent(
      "$36.00"
    );
    expect(
      screen.getByRole("button", { name: "Cart, 2 items", hidden: true })
    ).toBeInTheDocument();
  });

  it("asks before removing an item and keeps it when kept", async () => {
    storeCart([candle, mug]);
    inIds.mockResolvedValue({ data: [row(candle), row(mug)], error: null });
    renderShop();
    const drawer = await openCart("3 items");

    await userEvent.click(
      within(drawer).getByRole("button", { name: "Remove Candle" })
    );
    const dialog = removeDialog()!;
    expect(dialog).toHaveTextContent("Candle");

    await userEvent.click(within(dialog).getByRole("button", { name: "Keep it" }));
    await waitFor(() => expect(removeDialog()).not.toBeInTheDocument());
    expect(within(drawer).getAllByRole("listitem")).toHaveLength(2);
  });

  it("drops products the shop no longer shows and refreshes prices", async () => {
    storeCart([candle, mug]);
    inIds.mockResolvedValue({ data: [{ ...row(mug), price: 20 }], error: null });
    renderShop();

    const drawer = await openCart("3 items");

    await waitFor(() =>
      expect(within(drawer).getAllByRole("listitem")).toHaveLength(1)
    );
    expect(within(drawer).queryByText("Candle")).not.toBeInTheDocument();
    expect(within(drawer).getByTestId("cart-total")).toHaveTextContent(
      "$20.00"
    );
  });

  it("keeps the cart as it was if the refresh fails", async () => {
    storeCart([candle, mug]);
    inIds.mockResolvedValue({ data: null, error: { message: "down" } });
    vi.spyOn(console, "error").mockImplementation(() => {});
    renderShop();

    const drawer = await openCart("3 items");

    await waitFor(() => expect(inIds).toHaveBeenCalled());
    expect(within(drawer).getAllByRole("listitem")).toHaveLength(2);
  });
});
