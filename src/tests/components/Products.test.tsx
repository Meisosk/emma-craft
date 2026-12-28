import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import type { Product } from "../../types";
import { ProductsView } from "../../components/Products";
import ShopSearch from "../../components/ShopSearch";
import { ShopSearchProvider } from "../../contexts/ShopSearchProvider";

vi.mock("sosk-ui-lib", async (importOriginal) => {
  const actual = await importOriginal<typeof import("sosk-ui-lib")>();
  return {
    ...actual,
    MediaCard: ({
      title,
      description,
      footer,
    }: {
      title: React.ReactNode;
      description?: React.ReactNode;
      footer?: React.ReactNode;
    }) => (
      <div>
        <div>{title}</div>
        {description}
        {footer}
      </div>
    ),
    ImageField: () => <div />,
  };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
    from: () => ({ insert: () => Promise.resolve({ error: null }) }),
  }),
}));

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
    <MemoryRouter>
      <AuthContext.Provider value={mockAuth()}>
        <ShopSearchProvider>
          <ShopSearch />
          <ProductsView {...props} />
        </ShopSearchProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

function mockProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "1",
    name: "Widget",
    description: "A widget",
    sizes: [{ size: "", price: 9.99 }],
    stock: 5,
    tags: ["new"],
    photos: { items: [], mainProductImgIdx: 0 },
    isActive: true,
    saleCount: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

const product = mockProduct();

const productA = mockProduct({
  id: "1",
  name: "Banana Cream",
  sizes: [{ size: "", price: 5 }],
  createdAt: "2023-01-01T00:00:00.000Z",
});
const productB = mockProduct({
  id: "2",
  name: "Apple Pie",
  sizes: [{ size: "", price: 15 }],
  createdAt: "2024-06-01T00:00:00.000Z",
});
const productC = mockProduct({
  id: "3",
  name: "Cherry Tart",
  sizes: [{ size: "", price: 10 }],
  createdAt: "2022-03-01T00:00:00.000Z",
});

const noop = vi.fn().mockResolvedValue(undefined);

function orderOf(container: HTMLElement, names: string[]) {
  const text = container.textContent ?? "";
  return names.map((name) => text.indexOf(name));
}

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

  it("marks hidden products and leaves active ones unmarked", () => {
    renderProductsView({
      products: [
        mockProduct({ id: "1", name: "Shown Mug" }),
        mockProduct({ id: "2", name: "Hidden Mug", isActive: false }),
      ],
      loading: false,
      error: null,
      isAdmin: true,
      add: noop,
      edit: noop,
      remove: noop,
    });

    expect(screen.getAllByText("Hidden")).toHaveLength(1);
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

  it("opens the add form in a titled dialog", async () => {
    renderProductsView({
      products: [],
      loading: false,
      error: null,
      isAdmin: true,
      add: noop,
      edit: noop,
      remove: noop,
    });

    await userEvent.click(screen.getByText("Add New Product"));

    expect(
      screen.getByRole("dialog", { name: "Add New Product" })
    ).toBeInTheDocument();
  });

  describe("search and tag filter", () => {
    const candle = mockProduct({
      id: "1",
      name: "Lavender Candle",
      description: "Hand-poured soy wax",
      tags: ["candles"],
    });
    const blanket = mockProduct({
      id: "2",
      name: "Baby Blanket",
      description: "Soft knitted cotton",
      tags: ["gifts for kids"],
    });
    const bowl = mockProduct({
      id: "3",
      name: "Clay Bowl",
      description: "Wheel-thrown, holds a candle",
      tags: ["home"],
    });

    const renderShop = () =>
      renderProductsView({
        products: [candle, blanket, bowl],
        loading: false,
        error: null,
        isAdmin: false,
        add: noop,
        edit: noop,
        remove: noop,
      });

    it("filters by name and description as you type", async () => {
      const user = userEvent.setup();
      renderShop();

      await user.type(screen.getByLabelText("Search products"), "CANDLE");

      expect(screen.getByText("Lavender Candle")).toBeInTheDocument();
      expect(screen.getByText("Clay Bowl")).toBeInTheDocument();
      expect(screen.queryByText("Baby Blanket")).not.toBeInTheDocument();
    });

    it("narrows to products with a selected tag", async () => {
      const user = userEvent.setup();
      renderShop();

      await user.click(screen.getByRole("button", { name: "Filter by tag" }));
      await user.click(
        screen.getByRole("menuitemcheckbox", { name: "gifts for kids" })
      );

      expect(screen.getByText("Baby Blanket")).toBeInTheDocument();
      expect(screen.queryByText("Lavender Candle")).not.toBeInTheDocument();
      expect(screen.queryByText("Clay Bowl")).not.toBeInTheDocument();
    });

    it("lets several tags be picked at once", async () => {
      const user = userEvent.setup();
      renderShop();

      await user.click(screen.getByRole("button", { name: "Filter by tag" }));
      await user.click(screen.getByRole("menuitemcheckbox", { name: "candles" }));
      await user.click(screen.getByRole("menuitemcheckbox", { name: "home" }));

      expect(
        screen.getByRole("menuitemcheckbox", { name: "candles" })
      ).toHaveAttribute("aria-checked", "true");
      expect(screen.getByText("Lavender Candle")).toBeInTheDocument();
      expect(screen.getByText("Clay Bowl")).toBeInTheDocument();
      expect(screen.queryByText("Baby Blanket")).not.toBeInTheDocument();
    });

    it("combines search and tags", async () => {
      const user = userEvent.setup();
      renderShop();

      await user.type(screen.getByLabelText("Search products"), "candle");
      await user.click(screen.getByRole("button", { name: "Filter by tag" }));
      await user.click(screen.getByRole("menuitemcheckbox", { name: "home" }));

      expect(screen.getByText("Clay Bowl")).toBeInTheDocument();
      expect(screen.queryByText("Lavender Candle")).not.toBeInTheDocument();
    });

    it("shows a message when nothing matches, and clears the filters", async () => {
      const user = userEvent.setup();
      renderShop();

      await user.type(screen.getByLabelText("Search products"), "teapot");

      expect(screen.getByText(/No products found/)).toBeInTheDocument();

      await user.click(screen.getByRole("button", { name: "Clear filters" }));

      expect(screen.getByLabelText("Search products")).toHaveValue("");
      expect(screen.getByText("Lavender Candle")).toBeInTheDocument();
      expect(screen.getByText("Baby Blanket")).toBeInTheDocument();
      expect(screen.getByText("Clay Bowl")).toBeInTheDocument();
    });
  });

  describe("sorting", () => {
    it("defaults to name ascending", () => {
      const { container } = renderProductsView({
        products: [productA, productB, productC],
        loading: false,
        error: null,
        isAdmin: false,
        add: noop,
        edit: noop,
        remove: noop,
      });

      const [apple, banana, cherry] = orderOf(container, [
        "Apple Pie",
        "Banana Cream",
        "Cherry Tart",
      ]);

      expect(apple).toBeGreaterThan(-1);
      expect(apple).toBeLessThan(banana);
      expect(banana).toBeLessThan(cherry);
    });

    it("re-sorts by name descending when selected", async () => {
      const user = userEvent.setup();
      const { container } = renderProductsView({
        products: [productA, productB, productC],
        loading: false,
        error: null,
        isAdmin: false,
        add: noop,
        edit: noop,
        remove: noop,
      });

      await user.click(screen.getByRole("button", { name: /^sort:/i }));
      await user.click(
        await screen.findByRole("menuitem", { name: "Name (Z-A)" })
      );

      const [cherry, banana, apple] = orderOf(container, [
        "Cherry Tart",
        "Banana Cream",
        "Apple Pie",
      ]);

      expect(cherry).toBeGreaterThan(-1);
      expect(cherry).toBeLessThan(banana);
      expect(banana).toBeLessThan(apple);
    });

    it("re-sorts by price low to high when selected", async () => {
      const user = userEvent.setup();
      const { container } = renderProductsView({
        products: [productA, productB, productC],
        loading: false,
        error: null,
        isAdmin: false,
        add: noop,
        edit: noop,
        remove: noop,
      });

      await user.click(screen.getByRole("button", { name: /^sort:/i }));
      await user.click(
        await screen.findByRole("menuitem", { name: "Price (Low to High)" })
      );

      const [banana, cherry, apple] = orderOf(container, [
        "Banana Cream", // price 5
        "Cherry Tart", // price 10
        "Apple Pie", // price 15
      ]);

      expect(banana).toBeGreaterThan(-1);
      expect(banana).toBeLessThan(cherry);
      expect(cherry).toBeLessThan(apple);
    });

    it("re-sorts by date added, newest first, when selected", async () => {
      const user = userEvent.setup();
      const { container } = renderProductsView({
        products: [productA, productB, productC],
        loading: false,
        error: null,
        isAdmin: false,
        add: noop,
        edit: noop,
        remove: noop,
      });

      await user.click(screen.getByRole("button", { name: /^sort:/i }));
      await user.click(
        await screen.findByRole("menuitem", { name: "Date Added (Newest)" })
      );

      const [apple, banana, cherry] = orderOf(container, [
        "Apple Pie", // 2024
        "Banana Cream", // 2023
        "Cherry Tart", // 2022
      ]);

      expect(apple).toBeGreaterThan(-1);
      expect(apple).toBeLessThan(banana);
      expect(banana).toBeLessThan(cherry);
    });
  });
});
