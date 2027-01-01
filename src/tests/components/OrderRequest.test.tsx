import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Routes, Route } from "react-router-dom";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import { CartProvider } from "../../contexts/CartProvider";
import { ShopSearchProvider } from "../../contexts/ShopSearchProvider";
import Layout from "../../components/Layout";
import Order from "../../pages/Order";
import type { CartItem } from "../../types";
import { testPhoto } from "../testPhoto";

const { inIds, invoke, rpc, upload } = vi.hoisted(() => ({
  inIds: vi.fn(),
  invoke: vi.fn(),
  rpc: vi.fn(),
  upload: vi.fn(),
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
    functions: { invoke },
    storage: {
      from: (bucket: string) => ({
        uploadToSignedUrl: (path: string, token: string, file: Blob) =>
          upload(bucket, path, token, file),
      }),
    },
    rpc,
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

const renderShop = (path = "/") =>
  render(
    <AuthContext.Provider value={auth}>
      <CartProvider>
        <ShopSearchProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route element={<Layout />}>
                <Route path="/" element={<div>Home content</div>} />
                <Route path="/order/:step?" element={<Order />} />
              </Route>
            </Routes>
          </MemoryRouter>
        </ShopSearchProvider>
      </CartProvider>
    </AuthContext.Provider>
  );

const openPersonalize = async ({ allSame = true } = {}) => {
  await userEvent.click(screen.getByRole("button", { name: "Cart, 3 items" }));
  const drawer = await screen.findByRole("dialog", { name: "Your cart" });
  await userEvent.click(
    within(drawer).getByRole("link", { name: "Proceed to order request" })
  );
  await screen.findByRole("heading", { name: "Personalize your items" });
  const same = screen.getByRole<HTMLInputElement>("checkbox", {
    name: "Make all 2 the same",
  });
  if (same.checked !== allSame) await userEvent.click(same);
  return screen.getByRole("main");
};

const fieldsFor = (drawer: HTMLElement, name: string) =>
  within(within(drawer).getByRole("listitem", { name: new RegExp(`^${name}`) }));

const wishText = (drawer: HTMLElement, name: string) =>
  fieldsFor(drawer, name).getByLabelText(/^How would you like this customized/);

const addPhoto = async (drawer: HTMLElement, name: string, photo: string) => {
  await userEvent.upload(
    fieldsFor(drawer, name).getByLabelText("Choose photos to send"),
    await testPhoto(photo)
  );
  await fieldsFor(drawer, name).findByRole("button", { name: `Remove ${photo}` });
};

const continueToDetails = async (drawer: HTMLElement) => {
  await userEvent.click(within(drawer).getByRole("button", { name: "Continue" }));
  await screen.findByRole("heading", { name: "Send order request" });
  return screen.getByRole("main");
};

const openRequestForm = async () => {
  const drawer = await openPersonalize();
  for (const name of ["Candle", "Mug"]) {
    await userEvent.clear(wishText(drawer, name));
    await userEvent.type(wishText(drawer, name), `${name} idea`);
  }
  return continueToDetails(drawer);
};

const fillDetails = async (drawer: HTMLElement) => {
  await userEvent.type(within(drawer).getByLabelText(/^Name/), "Ann");
  await userEvent.type(within(drawer).getByLabelText(/^Email/), "ann@example.com");
  await userEvent.type(within(drawer).getByLabelText("Note (optional)"), "Blue please");
};

type PhotoCall = {
  order_id: string;
  photos?: { product_id: string; size: string | null; unit: number | null }[];
};

const calls = () =>
  invoke.mock.calls.map(([, { body }]) => body as PhotoCall);

const giveUploadLinks = (_: string, { body }: { body: PhotoCall }) =>
  Promise.resolve({
    data: {
      uploads: body.photos?.map((_, i) => ({
        original: { path: `original-${i}`, token: "t" },
        copy: { path: `copy-${i}`, token: "t" },
      })),
    },
    error: null,
  });

const submitCalls = () =>
  rpc.mock.calls.filter(([name]) => name === "submit_order_request");

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("emma-craft-cart", JSON.stringify([candle, mug]));
  inIds.mockReset();
  inIds.mockResolvedValue({ data: [row(candle), row(mug)], error: null });
  rpc.mockReset();
  invoke.mockReset().mockImplementation(giveUploadLinks);
  upload.mockReset().mockResolvedValue({ data: {}, error: null });
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("Order request", () => {
  it("has no send button when the cart is empty", async () => {
    localStorage.clear();
    renderShop();

    await userEvent.click(screen.getByRole("button", { name: "Cart, 0 items" }));
    const drawer = await screen.findByRole("dialog", { name: "Your cart" });

    expect(
      within(drawer).queryByRole("link", { name: "Proceed to order request" })
    ).not.toBeInTheDocument();
  });

  it("lists the products and quantities being requested", async () => {
    renderShop();
    const drawer = await openRequestForm();

    const summary = within(
      within(drawer).getByRole("list", { name: "Your order" })
    ).getAllByRole("listitem");
    expect(summary).toHaveLength(2);
    expect(summary[0]).toHaveTextContent("2 x Candle (8 in)“Candle idea”$24.00");
    expect(summary[1]).toHaveTextContent("1 x Mug“Mug idea”$18.00");
    expect(drawer).toHaveTextContent("$42.00");
  });

  it("keeps everything when the visitor goes back to the shop", async () => {
    renderShop();
    const personalize = await openPersonalize();
    await userEvent.type(wishText(personalize, "Candle"), "Lavender");
    await addPhoto(personalize, "Mug", "cat.png");
    const page = await continueToDetails(personalize);
    await userEvent.type(within(page).getByLabelText(/^Name/), "Ann");
    await userEvent.click(within(page).getByRole("link", { name: "Back" }));
    await userEvent.click(await screen.findByRole("link", { name: "Back to shop" }));
    expect(screen.getByText("Home content")).toBeInTheDocument();

    const again = await openPersonalize();
    expect(wishText(again, "Candle")).toHaveValue("Lavender");
    const removeButton = { name: "Remove cat.png" };
    expect(fieldsFor(again, "Mug").getByRole("button", removeButton)).toBeInTheDocument();
    expect(fieldsFor(again, "Candle").queryByRole("button", removeButton)).toBeNull();
    expect(
      within(await continueToDetails(again)).getByLabelText(/^Name/)
    ).toHaveValue("Ann");
  });

  it("starts at the first step when the details page is opened directly", async () => {
    renderShop("/order/details");
    expect(
      await screen.findByRole("heading", { name: "Personalize your items" })
    ).toBeInTheDocument();
  });

  it("shows which step the visitor is on and what comes next", async () => {
    renderShop();
    const current = () => document.querySelector("main [aria-current=step]");

    const personalize = await openPersonalize();
    expect(within(personalize).getByText("Place order")).toBeInTheDocument();
    expect(current()).toHaveTextContent("Personalize");

    await userEvent.type(wishText(personalize, "Candle"), "Lavender");
    await userEvent.type(wishText(personalize, "Mug"), "Blue");
    await continueToDetails(personalize);
    expect(current()).toHaveTextContent("Place order");
  });

  it("says the cart is empty when there's nothing to order", async () => {
    localStorage.clear();
    renderShop("/order");
    expect(
      await screen.findByRole("heading", { name: "Your cart is empty" })
    ).toBeInTheDocument();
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

  it("saves the request and empties the cart", async () => {
    mockRpc(submitted([candle, mug]));
    renderShop();
    const drawer = await openRequestForm();

    await fillDetails(drawer);
    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByRole("heading", { name: "Thanks, Ann!" })
    ).toBeInTheDocument();
    expect(submitCalls()[0][1]).toEqual({
      p_name: "Ann",
      p_email: "ann@example.com",
      p_phone: "",
      p_note: "Candle (8 in): Candle idea\nMug: Mug idea\n\nBlue please",
      p_items: [
        { product_id: "1", size: "8 in", quantity: 2 },
        { product_id: "2", size: null, quantity: 1 },
      ],
    });
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(calls()).toEqual([{ order_id: "req-1" }]);
    expect(screen.queryByText(/keep this page open/)).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Cart, 0 items", hidden: true })
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem("emma-craft-cart")!)).toEqual([])
    );
    expect(
      screen.getByRole("link", { name: "Continue shopping" })
    ).toHaveAttribute("href", "/#products");
  });

  it("needs nothing for products without requirements", async () => {
    mockRpc(submitted([candle, mug]));
    renderShop();
    const page = await continueToDetails(await openPersonalize());
    await fillDetails(page);
    await userEvent.click(within(page).getByRole("button", { name: "Send request" }));

    await screen.findByRole("heading", { name: "Thanks, Ann!" });
    expect(submitCalls()[0][1].p_note).toBe("Blue please");
    expect(calls()).toEqual([{ order_id: "req-1" }]);
  });

  it("needs a photo when the product requires one", async () => {
    inIds.mockResolvedValue({
      data: [{ ...row(candle), requires_photos: true }, row(mug)],
      error: null,
    });
    renderShop();
    const drawer = await openPersonalize();
    await fieldsFor(drawer, "Candle").findByLabelText(/^Photos\s*\*$/);
    await userEvent.type(wishText(drawer, "Candle"), "Our dog");
    await userEvent.type(wishText(drawer, "Mug"), "Blue");

    await userEvent.click(within(drawer).getByRole("button", { name: "Continue" }));
    expect(
      fieldsFor(drawer, "Candle").getByText("Please add at least one photo.")
    ).toBeInTheDocument();

    await addPhoto(drawer, "Candle", "dog.png");
    await continueToDetails(drawer);
  });

  it("needs a description when the product requires one", async () => {
    inIds.mockResolvedValue({
      data: [{ ...row(candle), requires_description: true }, row(mug)],
      error: null,
    });
    renderShop();
    const drawer = await openPersonalize();
    await waitFor(() => expect(wishText(drawer, "Candle")).toBeRequired());
    expect(wishText(drawer, "Mug")).not.toBeRequired();
    await addPhoto(drawer, "Candle", "a.png");
    await addPhoto(drawer, "Mug", "b.png");

    await userEvent.click(within(drawer).getByRole("button", { name: "Continue" }));
    expect(
      fieldsFor(drawer, "Candle").getByText(
        "Please describe how you'd like this customized."
      )
    ).toBeInTheDocument();
    expect(wishText(drawer, "Candle")).toBeInvalid();
    expect(wishText(drawer, "Mug")).toBeValid();

    await userEvent.type(wishText(drawer, "Candle"), "Lavender");
    await continueToDetails(drawer);
  });

  const orderWithPhotos = async () => {
    mockRpc(submitted([candle, mug]));
    renderShop();
    const personalize = await openPersonalize();
    await userEvent.type(wishText(personalize, "Candle"), "Our dog");
    await addPhoto(personalize, "Candle", "dog.png");
    await addPhoto(personalize, "Mug", "cat.png");
    const page = await continueToDetails(personalize);
    expect(page).toHaveTextContent("1 photo uploaded“Our dog”");
    await fillDetails(page);
    await userEvent.click(within(page).getByRole("button", { name: "Send request" }));
  };
  const thanks = () => screen.findByRole("heading", { name: "Thanks, Ann!" });

  it("uploads every item's photos before the order's one email", async () => {
    let finish = () => {};
    const waiting = new Promise<void>((resolve) => (finish = resolve));
    upload.mockImplementation(() => waiting.then(() => ({ error: null })));
    await orderWithPhotos();
    await screen.findByRole("heading", { name: "Sending your order" });

    expect(submitCalls()[0][1].p_note).toBe(
      "Candle (8 in): Our dog (1 photo)\nMug: (1 photo)\n\nBlue please"
    );
    await waitFor(() => expect(upload).toHaveBeenCalledTimes(4));
    expect(screen.getByRole("status")).toHaveTextContent(
      "Please keep this page open"
    );
    expect(screen.queryByText(/on its way to Emma/)).not.toBeInTheDocument();
    expect(calls()).toEqual([
      {
        order_id: "req-1",
        photos: [
          { product_id: "1", size: "8 in", unit: null, type: "image/png" },
          { product_id: "2", size: null, unit: null, type: "image/png" },
        ],
      },
    ]);
    const leaving = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);

    finish();
    await thanks();
    expect(screen.getByText(/on its way to Emma/)).toBeInTheDocument();
    expect(screen.queryByText(/keep this page open/)).not.toBeInTheDocument();
    expect(calls()).toHaveLength(2);
    expect(calls()[1]).toEqual({ order_id: "req-1" });
    expect(
      upload.mock.calls.map(([bucket, path, , file]) => [bucket, path, file.type])
    ).toEqual([
      ["order-originals", "original-0", "image/png"],
      ["order-photos", "copy-0", "image/jpeg"],
      ["order-originals", "original-1", "image/png"],
      ["order-photos", "copy-1", "image/jpeg"],
    ]);
    expect(upload.mock.calls[0][3].name).toBe("dog.png");
    expect(screen.queryByText(/weren't/)).not.toBeInTheDocument();
  });

  it("still emails the order when photos fail, and says which ones", async () => {
    upload.mockImplementation((_, path: string) =>
      Promise.resolve({
        error: path.endsWith("-1") ? new Error("too slow") : null,
      })
    );
    await orderWithPhotos();
    await thanks();

    expect(
      await screen.findByText(/your photos for Mug weren't/)
    ).toBeInTheDocument();
    expect(calls().at(-1)).toEqual({ order_id: "req-1" });
  });

  it("still emails the order when no photos can be uploaded", async () => {
    invoke.mockResolvedValue({ data: null, error: new Error("down") });
    await orderWithPhotos();
    await thanks();

    expect(
      await screen.findByText(/your photos for Candle \(8 in\), Mug weren't/)
    ).toBeInTheDocument();
    expect(calls().at(-1)).toEqual({ order_id: "req-1" });
    expect(upload).not.toHaveBeenCalled();
  });

  it("customizes each one of an item separately, unless they're all the same", async () => {
    inIds.mockResolvedValue({
      data: [{ ...row(candle), requires_description: true }, row(mug)],
      error: null,
    });
    mockRpc(submitted([candle, mug]));
    renderShop();
    const personalize = await openPersonalize({ allSame: false });
    await userEvent.type(wishText(personalize, "Mug"), "Blue");
    expect(fieldsFor(personalize, "Mug").queryByRole("checkbox")).toBeNull();

    const same = fieldsFor(personalize, "Candle").getByRole("checkbox", {
      name: "Make all 2 the same",
    });
    expect(same).not.toBeChecked();
    const unit = (name: string) =>
      within(within(personalize).getByRole("group", { name }));
    const text = (name: string) =>
      unit(name).getByLabelText(/^How would you like this customized/);
    await waitFor(() => expect(text("Candle (8 in) #2")).toBeRequired());
    await userEvent.type(text("Candle (8 in) #1"), "For Ann");

    await userEvent.click(
      within(personalize).getByRole("button", { name: "Continue" })
    );
    expect(unit("Candle (8 in) #1").queryByRole("alert")).toBeNull();
    expect(unit("Candle (8 in) #2").getByRole("alert")).toBeInTheDocument();

    await userEvent.type(text("Candle (8 in) #2"), "For Ben");
    await userEvent.upload(
      unit("Candle (8 in) #2").getByLabelText("Choose photos to send"),
      await testPhoto("ben.png")
    );
    await unit("Candle (8 in) #2").findByRole("button", { name: "Remove ben.png" });
    expect(unit("Candle (8 in) #1").queryByRole("button", { name: /^Remove/ })).toBeNull();

    await userEvent.click(same);
    expect(wishText(personalize, "Candle")).toHaveValue("For Ann");
    await userEvent.click(same);
    expect(text("Candle (8 in) #2")).toHaveValue("For Ben");

    const page = await continueToDetails(personalize);
    expect(page).toHaveTextContent("#1“For Ann”#21 photo uploaded“For Ben”");
    await fillDetails(page);
    await userEvent.click(within(page).getByRole("button", { name: "Send request" }));
    await screen.findByRole("heading", { name: "Thanks, Ann!" });

    expect(submitCalls()[0][1].p_note).toBe(
      "Candle (8 in) #1: For Ann\nCandle (8 in) #2: For Ben (1 photo)\nMug: Blue\n\nBlue please"
    );
    await waitFor(() => expect(calls()).toHaveLength(2));
    expect(calls()[0].photos).toMatchObject([
      { product_id: "1", size: "8 in", unit: 2 },
    ]);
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
    expect(within(drawer).getByLabelText(/^Name/)).toHaveValue("Ann");
    expect(
      screen.getByRole("button", { name: "Cart, 3 items", hidden: true })
    ).toBeInTheDocument();
  });

  it("tells the visitor when an item was no longer available", async () => {
    mockRpc(submitted([mug]));
    renderShop();
    const drawer = await openRequestForm();

    await fillDetails(drawer);
    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByText(/One item is no longer available/)
    ).toBeInTheDocument();
  });

  it("explains when nothing in the cart is available any more", async () => {
    mockRpc({ data: null, error: { message: "no_available_items" } });
    renderShop();
    const drawer = await openRequestForm();

    await fillDetails(drawer);
    inIds.mockResolvedValue({ data: [], error: null });
    await userEvent.click(within(drawer).getByRole("button", { name: "Send request" }));

    expect(
      await screen.findByText(/no longer available, so your request wasn't sent/)
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Your cart is empty" })
    ).toBeInTheDocument();
  });
});
