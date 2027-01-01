import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import ProductCard from "../../components/ProductCard";
import { CartProvider } from "../../contexts/CartProvider";
import type { Product } from "../../types";
import { testPhoto } from "../testPhoto";

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
    from: () => ({ insert: () => Promise.resolve({ error: null }) }),
  }),
}));

const admin = { email: "owner@example.com" } as User;

const auth: AuthContextValue = {
  session: null,
  user: admin,
  loading: false,
  effectiveSession: null,
  effectiveUser: admin,
  viewAsAnonymous: false,
  setViewAsAnonymous: vi.fn(),
  signIn: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn().mockResolvedValue(undefined),
};

const product: Product = {
  id: "7",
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

function renderCard(
  onDelete = vi.fn().mockResolvedValue(undefined),
  shown = product
) {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <CartProvider>
          <Routes>
            <Route
              path="/"
              element={
                <ProductCard
                  product={shown}
                  existingTags={[]}
                  onEdit={vi.fn().mockResolvedValue(undefined)}
                  onDelete={onDelete}
                />
              }
            />
            <Route path="/products/:id" element={<div>Details page</div>} />
          </Routes>
        </CartProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
  return onDelete;
}

const deleteDialog = () =>
  screen.queryByRole("dialog", { name: "Delete Product" });

const savedCart = () =>
  JSON.parse(localStorage.getItem("emma-craft-cart") ?? "[]");

beforeEach(() => localStorage.clear());

describe("ProductCard", () => {
  it("shows a placeholder until the photo has loaded", async () => {
    const url = URL.createObjectURL(await testPhoto());
    renderCard(undefined, {
      ...product,
      photos: { items: [url], mainProductImgIdx: 0 },
    });
    const placeholder = () => document.querySelector(".MuiSkeleton-root");

    expect(placeholder()).toBeInTheDocument();
    await waitFor(() => expect(placeholder()).not.toBeInTheDocument());
    expect(screen.getByRole("img", { name: "Widget" })).toBeVisible();
  });

  it("shows every size and sends the visitor to choose one", async () => {
    renderCard(undefined, {
      ...product,
      sizes: [
        { size: "8 in", price: 24 },
        { size: "10 in", price: 32 },
      ],
    });
    expect(screen.getByText("Sizes: 8 in, 10 in")).toBeInTheDocument();
    expect(screen.getByText("From $24.00")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("button", { name: "Choose size: Widget" })
    );

    expect(screen.getByText("Details page")).toBeInTheDocument();
    expect(savedCart()).toEqual([]);
  });

  it("opens the product when the card is clicked", async () => {
    renderCard();

    await userEvent.click(screen.getByText("Widget"));

    expect(screen.getByText("Details page")).toBeInTheDocument();
  });

  it("opens the product from the keyboard", async () => {
    renderCard();

    const open = screen.getByRole("button", { name: "Widget" });
    open.focus();
    await userEvent.keyboard("{Enter}");

    expect(screen.getByText("Details page")).toBeInTheDocument();
  });

  it("adds one to the cart without opening the product", async () => {
    renderCard();

    await userEvent.click(
      screen.getByRole("button", { name: "Add to cart: Widget" })
    );

    expect(
      screen.getByRole("button", { name: "Added: Widget" })
    ).toBeInTheDocument();
    expect(screen.queryByText("Details page")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(savedCart()).toEqual([
        expect.objectContaining({ productId: "7", quantity: 1 }),
      ])
    );
  });
});

describe("ProductCard delete", () => {
  it("deletes only after confirming", async () => {
    const onDelete = renderCard();

    await userEvent.click(screen.getByRole("button", { name: "Delete Product" }));
    const dialog = deleteDialog()!;
    expect(dialog).toHaveTextContent("Are you sure you want to delete Widget?");
    expect(onDelete).not.toHaveBeenCalled();

    await userEvent.click(
      within(dialog).getByRole("button", { name: "Delete Product" })
    );

    expect(onDelete).toHaveBeenCalledWith("7");
    await waitFor(() => expect(deleteDialog()).not.toBeInTheDocument());
  });

  it("keeps the product when cancelled", async () => {
    const onDelete = renderCard();

    await userEvent.click(screen.getByRole("button", { name: "Delete Product" }));
    await userEvent.click(
      within(deleteDialog()!).getByRole("button", { name: "Cancel" })
    );

    await waitFor(() => expect(deleteDialog()).not.toBeInTheDocument());
    expect(onDelete).not.toHaveBeenCalled();
  });

  it("shows Deleting… while the delete is in progress", async () => {
    let finish!: () => void;
    renderCard(
      vi.fn(() => new Promise<void>((resolve) => (finish = resolve)))
    );

    await userEvent.click(screen.getByRole("button", { name: "Delete Product" }));
    await userEvent.click(
      within(deleteDialog()!).getByRole("button", { name: "Delete Product" })
    );

    expect(
      within(deleteDialog()!).getByRole("button", { name: "Deleting…" })
    ).toBeDisabled();
    finish();
    await waitFor(() => expect(deleteDialog()).not.toBeInTheDocument());
  });
});
