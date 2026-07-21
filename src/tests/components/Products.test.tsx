import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import type { Product } from "../../types";
import { ProductsView } from "../../components/Products";

vi.mock("sosk-ui-lib", async (importOriginal) => {
  const actual = await importOriginal<typeof import("sosk-ui-lib")>();
  return {
    ...actual,
    MediaCard: ({
      title,
      description,
    }: {
      title: React.ReactNode;
      description?: React.ReactNode;
    }) => (
      <div>
        <div>{title}</div>
        {description}
      </div>
    ),
    ImageField: () => <div />,
    TextField: () => <input />,
  };
});

vi.mock("../../components/ProductForm", () => ({
  default: () => <div>Product Form</div>,
}));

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

function renderProductsView(props: ComponentProps<typeof ProductsView>) {
  return render(
    <AuthContext.Provider value={mockAuth()}>
      <ProductsView {...props} />
    </AuthContext.Provider>
  );
}

const product: Product = {
  id: "1",
  name: "Widget",
  description: "A widget",
  price: 9.99,
  stock: 5,
  tags: ["new"],
  image: undefined,
  isActive: true,
  saleCount: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

const noop = vi.fn().mockResolvedValue(undefined);

describe("ProductsView", () => {
  it("shows an error alert when loading fails", () => {
    renderProductsView({
      products: [],
      loading: false,
      error: "Failed to load products",
      isAdmin: false,
      add: noop,
      edit: noop,
      remove: noop,
    });

    expect(screen.getByText("Failed to load products")).toBeInTheDocument();
  });

  it("renders a card for each product", () => {
    renderProductsView({
      products: [product],
      loading: false,
      error: null,
      isAdmin: false,
      add: noop,
      edit: noop,
      remove: noop,
    });

    expect(screen.getByText("Widget")).toBeInTheDocument();
  });

  it("only shows Add New Product for admins", () => {
    renderProductsView({
      products: [],
      loading: false,
      error: null,
      isAdmin: true,
      add: noop,
      edit: noop,
      remove: noop,
    });

    expect(screen.getByText("Add New Product")).toBeInTheDocument();
  });
});
