import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import ProductCard from "../../components/ProductCard";
import type { Product } from "../../types";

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
  price: 9.99,
  stock: 5,
  tags: [],
  isActive: true,
  saleCount: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function renderCard(onDelete = vi.fn().mockResolvedValue(undefined)) {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <ProductCard
          product={product}
          existingTags={[]}
          onEdit={vi.fn().mockResolvedValue(undefined)}
          onDelete={onDelete}
        />
      </AuthContext.Provider>
    </MemoryRouter>
  );
  return onDelete;
}

const deleteDialog = () =>
  screen.queryByRole("dialog", { name: "Delete Product" });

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
