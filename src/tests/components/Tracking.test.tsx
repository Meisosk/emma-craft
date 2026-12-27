import type { ReactNode } from "react";
import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import { CartProvider } from "../../contexts/CartProvider";
import { ShopSearchProvider } from "../../contexts/ShopSearchProvider";
import ProductCard from "../../components/ProductCard";
import AddToCart from "../../components/AddToCart";
import CartDrawer from "../../components/CartDrawer";
import ContactSection from "../../components/ContactForm";
import { ProductsView } from "../../components/Products";
import type { CartItem, Product } from "../../types";
import { CONTACT_SUBJECTS } from "../../lib/constants";

const { insert, getSession, saveContact } = vi.hoisted(() => ({
  insert: vi.fn<(row: { event_name: string }) => Promise<{ error: null }>>(),
  getSession: vi.fn(),
  saveContact: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { getSession },
    from: (table: string) =>
      table === "contact_messages" ? { insert: saveContact } : { insert },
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
  id: "7",
  name: "Widget",
  description: "A widget",
  price: 9.99,
  stock: 5,
  tags: [],
  photos: { items: [], mainProductImgIdx: 0 },
  isActive: true,
  saleCount: 0,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

function renderWithProviders(ui: ReactNode) {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <CartProvider>
          <ShopSearchProvider>{ui}</ShopSearchProvider>
        </CartProvider>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

const signedOut = () =>
  getSession.mockResolvedValue({ data: { session: null } });
const signedIn = () =>
  getSession.mockResolvedValue({ data: { session: { user: {} } } });

const trackedEvents = () => insert.mock.calls.map(([row]) => row.event_name);

const settle = () => new Promise((resolve) => setTimeout(resolve, 10));

beforeEach(() => {
  insert.mockReset();
  insert.mockResolvedValue({ error: null });
  getSession.mockReset();
  saveContact.mockReset();
  localStorage.clear();
});

describe("product tracking", () => {
  it("records a product click with the product's id and name", async () => {
    signedOut();
    renderWithProviders(
      <ProductCard
        product={product}
        existingTags={[]}
        onEdit={vi.fn()}
        onDelete={vi.fn()}
      />
    );

    await userEvent.click(screen.getByText("Widget"));

    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          event_name: "Total product clicks",
          metadata: { productId: "7", name: "Widget" },
        })
      )
    );
  });

  it("records an add to cart with the quantity", async () => {
    signedOut();
    renderWithProviders(<AddToCart product={product} />);

    await userEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          event_name: "Added to cart",
          metadata: { productId: "7", name: "Widget", quantity: 1 },
        })
      )
    );
  });

  it("doesn't record anything while the owner is signed in", async () => {
    signedIn();
    renderWithProviders(
      <>
        <ProductCard
          product={product}
          existingTags={[]}
          onEdit={vi.fn()}
          onDelete={vi.fn()}
        />
        <AddToCart product={product} />
      </>
    );

    await userEvent.click(screen.getByText("Widget"));
    await userEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

    await waitFor(() => expect(getSession).toHaveBeenCalledTimes(2));
    await settle();
    expect(insert).not.toHaveBeenCalled();
  });

  it("records a tag being picked, but not unpicked", async () => {
    signedOut();
    renderWithProviders(
      <ProductsView
        products={[{ ...product, tags: ["candles"] }]}
        loading={false}
        error={null}
        isAdmin={false}
        add={vi.fn()}
        edit={vi.fn()}
        remove={vi.fn()}
      />
    );

    await userEvent.click(screen.getByRole("button", { name: "Filter by tag" }));
    await userEvent.click(screen.getByRole("menuitemcheckbox", { name: "candles" }));
    await userEvent.click(screen.getByRole("menuitemcheckbox", { name: "candles" }));

    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          event_name: "Filtered by tag",
          metadata: { tag: "candles" },
        })
      )
    );
    await settle();
    expect(trackedEvents()).toEqual(["Filtered by tag"]);
  });

  it("records an order request being started with the cart's size", async () => {
    signedOut();
    const items: CartItem[] = [
      { productId: "1", name: "Candle", price: 12, quantity: 2 },
      { productId: "2", name: "Mug", price: 18, quantity: 1 },
    ];
    localStorage.setItem("emma-craft-cart", JSON.stringify(items));
    renderWithProviders(<CartDrawer open onClose={vi.fn()} />);

    await userEvent.click(
      screen.getByRole("button", { name: "Proceed to order request" })
    );

    expect(
      await screen.findByRole("dialog", { name: "Send order request" })
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          event_name: "Order request started",
          metadata: { itemCount: 3, total: 42 },
        })
      )
    );
  });

  const sendContactMessage = async (subject: string | null = "Custom order") => {
    renderWithProviders(<ContactSection />);
    await userEvent.type(screen.getByLabelText(/^Name/), "Ann");
    await userEvent.type(screen.getByLabelText(/^Email Address/), "ann@example.com");
    if (subject) {
      await userEvent.click(screen.getByRole("combobox", { name: /^Subject/ }));
      await userEvent.click(screen.getByRole("option", { name: subject }));
    }
    await userEvent.type(screen.getByLabelText(/^Your message/), "Hello");
    await userEvent.click(screen.getByRole("button", { name: "Send message" }));
  };

  it("offers a list of subjects and needs one picked", async () => {
    signedOut();
    saveContact.mockResolvedValue({ error: null });

    await sendContactMessage(null);
    await settle();
    expect(saveContact).not.toHaveBeenCalled();

    const subject = screen.getByRole("combobox", { name: /^Subject/ });
    expect(subject).toHaveTextContent("Choose a subject");
    await userEvent.click(subject);
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(CONTACT_SUBJECTS);
  });

  it("saves a contact message and records it once it's sent", async () => {
    signedOut();
    saveContact.mockResolvedValue({ error: null });

    await sendContactMessage();

    await screen.findByText("Your message has been sent!");
    expect(saveContact).toHaveBeenCalledWith({
      name: "Ann",
      email: "ann@example.com",
      subject: "Custom order",
      message: "Hello",
    });
    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({
          event_name: "Contact message sent",
          metadata: null,
        })
      )
    );
  });

  it("doesn't record a contact message that failed to send", async () => {
    signedOut();
    saveContact.mockResolvedValue({ error: { message: "offline" } });

    await sendContactMessage();

    await screen.findByText(/There was an issue sending your message/);
    await settle();
    expect(insert).not.toHaveBeenCalled();
  });
});

describe("tracking in the background", () => {
  it("doesn't hold up or break the page when tracking fails", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    getSession.mockRejectedValue(new Error("offline"));
    renderWithProviders(<AddToCart product={product} />);

    await userEvent.click(screen.getByRole("button", { name: "Add to Cart" }));

    expect(screen.getByRole("button", { name: "Added" })).toBeInTheDocument();
    await waitFor(() =>
      expect(error).toHaveBeenCalledWith(
        "Failed to track event:",
        expect.any(Error)
      )
    );
  });
});
