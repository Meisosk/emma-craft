import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import { CartProvider } from "../../contexts/CartProvider";
import { ShopSearchProvider } from "../../contexts/ShopSearchProvider";
import Layout from "../../components/Layout";
import type { CartItem } from "../../types";

const { inIds, rpc, send } = vi.hoisted(() => ({
  inIds: vi.fn(),
  rpc: vi.fn(),
  send: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
    from: () => ({
      insert: () => Promise.resolve({ error: null }),
      select: () => ({ in: inIds }),
    }),
    rpc,
  }),
}));

vi.mock("@emailjs/browser", () => ({ default: { send } }));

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

const candle: CartItem = {
  productId: "1",
  name: "Candle",
  price: 12,
  size: "8 in",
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
  size: item.size ?? null,
  image: null,
  sale_count: 0,
  stock: 1,
  is_active: true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
});

const orderItem = (item: CartItem) => ({
  product_id: item.productId,
  name: item.name,
  size: item.size ?? null,
  price: item.price,
  quantity: item.quantity,
  line_total: item.price * item.quantity,
});

const submitted = (items: CartItem[]) => ({
  data: {
    id: "req-1",
    items: items.map(orderItem),
    total: items.reduce((sum, i) => sum + i.price * i.quantity, 0),
    created_at: new Date().toISOString(),
  },
  error: null,
});

const mockRpc = (submitResult: unknown) =>
  rpc.mockImplementation((name: string) =>
    Promise.resolve(
      name === "submit_order_request" ? submitResult : { data: null, error: null }
    )
  );

const renderShop = () =>
  render(
    <AuthContext.Provider value={auth}>
      <CartProvider>
        <ShopSearchProvider>
          <MemoryRouter>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<div>Home content</div>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ShopSearchProvider>
      </CartProvider>
    </AuthContext.Provider>
  );

const openRequestForm = async () => {
  await userEvent.click(screen.getByRole("button", { name: "Cart, 3 items" }));
  const drawer = await screen.findByRole("dialog", { name: "Your cart" });
  await userEvent.click(
    within(drawer).getByRole("button", { name: "Proceed to order request" })
  );
  return screen.getByRole("dialog", { name: "Send order request" });
};

const fillDetails = async (drawer: HTMLElement) => {
  await userEvent.type(within(drawer).getByLabelText(/^Name/), "Ann");
  await userEvent.type(within(drawer).getByLabelText(/^Email/), "ann@example.com");
  await userEvent.type(within(drawer).getByLabelText("Note (optional)"), "Blue please");
};

const submitCalls = () =>
  rpc.mock.calls.filter(([name]) => name === "submit_order_request");
const markCalls = () =>
  rpc.mock.calls.filter(([name]) => name === "mark_order_request_emailed");

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("emma-craft-cart", JSON.stringify([candle, mug]));
  inIds.mockReset();
  inIds.mockResolvedValue({ data: [row(candle), row(mug)], error: null });
  rpc.mockReset();
  send.mockReset();
  send.mockResolvedValue({ status: 200 });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("Order request", () => {
  it("has no send button when the cart is empty", async () => {
    localStorage.clear();
    renderShop();

    await userEvent.click(screen.getByRole("button", { name: "Cart, 0 items" }));
    const drawer = await screen.findByRole("dialog", { name: "Your cart" });

    expect(
      within(drawer).queryByRole("button", { name: "Proceed to order request" })
    ).not.toBeInTheDocument();
  });

  it("lists the products and quantities being requested", async () => {
    renderShop();
    const drawer = await openRequestForm();

    const summary = within(
      within(drawer).getByRole("list", { name: "Your order" })
    ).getAllByRole("listitem");
    expect(summary).toHaveLength(2);
    expect(summary[0]).toHaveTextContent("2 × Candle (8 in)$24.00");
    expect(summary[1]).toHaveTextContent("1 × Mug$18.00");
    expect(drawer).toHaveTextContent("$42.00");
  });

  it("reopens on the cart and keeps the typed details", async () => {
    renderShop();
    const drawer = await openRequestForm();
    await userEvent.type(within(drawer).getByLabelText(/^Name/), "Ann");

    await userEvent.click(within(drawer).getByRole("button", { name: "Close cart" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    const reopened = await openRequestForm();
    expect(within(reopened).getByLabelText(/^Name/)).toHaveValue("Ann");
  });

  it("requires a name and a valid email", async () => {
    renderShop();
    const drawer = await openRequestForm();

    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));
    expect(within(drawer).getByText("Please enter your name")).toBeInTheDocument();
    expect(within(drawer).getByText("Please enter your email")).toBeInTheDocument();

    await userEvent.type(within(drawer).getByLabelText(/^Email/), "not-an-email");
    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));
    expect(within(drawer).getByText("Please enter a valid email")).toBeInTheDocument();
    expect(rpc).not.toHaveBeenCalled();
  });

  it("saves the request, emails Emma, and empties the cart", async () => {
    mockRpc(submitted([candle, mug]));
    renderShop();
    const drawer = await openRequestForm();

    await fillDetails(drawer);
    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByRole("dialog", { name: "Request sent" })
    ).toHaveTextContent("Thanks, Ann!");
    expect(submitCalls()[0][1]).toEqual({
      p_name: "Ann",
      p_email: "ann@example.com",
      p_phone: "",
      p_note: "Blue please",
      p_items: [
        { product_id: "1", quantity: 2 },
        { product_id: "2", quantity: 1 },
      ],
    });
    const params = send.mock.calls[0][2];
    expect(params).toMatchObject({
      from_name: "Ann",
      from_email: "ann@example.com",
      phone: "Not given",
      note: "Blue please",
      total: "$42.00",
      request_id: "req-1",
    });
    expect(params.items_html).toContain("Candle (8 in)");
    expect(params.items_html).toContain("$24.00");
    expect(markCalls()[0][1]).toEqual({ p_id: "req-1" });
    expect(
      screen.getByRole("button", { name: "Cart, 0 items", hidden: true })
    ).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("emma-craft-cart")!)).toEqual([]);
    expect(
      screen.getByRole("link", { name: "Continue shopping" })
    ).toHaveAttribute("href", "/#products");
  });

  it("keeps the cart and shows an error when saving fails", async () => {
    mockRpc({ data: null, error: { message: "network down" } });
    renderShop();
    const drawer = await openRequestForm();

    await fillDetails(drawer);
    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));

    expect(
      await within(drawer).findByText(/your request couldn't be sent/)
    ).toBeInTheDocument();
    expect(send).not.toHaveBeenCalled();
    expect(within(drawer).getByLabelText(/^Name/)).toHaveValue("Ann");
    expect(
      screen.getByRole("button", { name: "Cart, 3 items", hidden: true })
    ).toBeInTheDocument();
  });

  it("still confirms when the request is saved but the email fails", async () => {
    mockRpc(submitted([candle, mug]));
    send.mockRejectedValue(new Error("emailjs down"));
    renderShop();
    const drawer = await openRequestForm();

    await fillDetails(drawer);
    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByRole("dialog", { name: "Request sent" })
    ).toBeInTheDocument();
    expect(markCalls()).toHaveLength(0);
  });

  it("tells the visitor when an item was no longer available", async () => {
    mockRpc(submitted([mug]));
    renderShop();
    const drawer = await openRequestForm();

    await fillDetails(drawer);
    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByRole("dialog", { name: "Request sent" })
    ).toHaveTextContent("One item is no longer available");
    expect(send.mock.calls[0][2].items_html).not.toContain("Candle");
  });

  it("explains when nothing in the cart is available any more", async () => {
    mockRpc({ data: null, error: { message: "no_available_items" } });
    renderShop();
    const drawer = await openRequestForm();

    await fillDetails(drawer);
    inIds.mockResolvedValue({ data: [], error: null });
    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));

    const cart = await screen.findByRole("dialog", { name: "Your cart" });
    expect(
      within(cart).getByText(/no longer available, so your request wasn't sent/)
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(within(cart).getByText("Your cart is empty")).toBeInTheDocument()
    );
    expect(send).not.toHaveBeenCalled();
  });
});
