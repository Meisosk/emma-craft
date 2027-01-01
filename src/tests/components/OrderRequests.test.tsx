import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import OrderRequests from "../../components/OrderRequests";

const { order, photoRows, signedUrls, update, single, from } = vi.hoisted(() => {
  const order = vi.fn();
  const photoRows = vi.fn();
  const single = vi.fn();
  const update = vi.fn(() => ({
    eq: () => ({ select: () => ({ single }) }),
  }));
  return {
    order,
    photoRows,
    signedUrls: vi.fn(),
    update,
    single,
    from: vi.fn((table: string) => ({
      select: () => ({ order: table === "order_photos" ? photoRows : order }),
      update,
    })),
  };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from,
    storage: { from: () => ({ createSignedUrls: signedUrls }) },
  }),
}));

const request = (overrides: Record<string, unknown> = {}) => ({
  id: "req-1",
  customer_name: "Ann",
  customer_email: "ann@example.com",
  customer_phone: "555-1234",
  note: "Blue please",
  items: [
    {
      product_id: "1",
      name: "Candle",
      size: "8 in",
      price: 12,
      quantity: 2,
      line_total: 24,
    },
    {
      product_id: "2",
      name: "Mug",
      size: null,
      price: 18,
      quantity: 1,
      line_total: 18,
    },
  ],
  total: 42,
  email_sent: true,
  status: "to_fulfil",
  created_at: "2026-11-10T15:00:00Z",
  ...overrides,
});

const photoRow = (overrides: Record<string, unknown> = {}) => ({
  id: "photo-1",
  order_id: "req-1",
  product_id: "1",
  size: "8 in",
  unit: null,
  path: "req-1/a.jpg",
  ...overrides,
});

const statusChip = (item: HTMLElement) =>
  within(item).getByRole("button", { name: /^Status:/ });

const pickStatus = async (item: HTMLElement, label: string) => {
  await userEvent.click(statusChip(item));
  await userEvent.click(await screen.findByRole("menuitem", { name: label }));
};

const filterChip = (name: RegExp) =>
  within(screen.getByRole("group", { name: "Show orders" })).getByRole("button", {
    name,
  });

const entries = async () => {
  const section = await screen.findByRole("region", { name: "Order requests" });
  return within(section).findAllByRole("listitem");
};

beforeEach(() => {
  order.mockReset();
  photoRows.mockReset().mockResolvedValue({ data: [], error: null });
  signedUrls.mockReset().mockImplementation(async (paths: string[]) => ({
    data: paths.map((path) => ({ path, signedUrl: `data:,${path}` })),
    error: null,
  }));
  single.mockReset();
  update.mockClear();
  from.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("Order requests", () => {
  it("loads requests newest first", async () => {
    order.mockResolvedValue({
      data: [
        request({ id: "req-2", customer_name: "Bea" }),
        request(),
      ],
      error: null,
    });
    render(<OrderRequests />);

    const items = await entries();
    expect(from).toHaveBeenCalledWith("order_requests");
    expect(order).toHaveBeenCalledWith("created_at", { ascending: false });
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Bea");
    expect(items[1]).toHaveTextContent("Ann");
  });

  it("picks up new requests when refreshed", async () => {
    order
      .mockResolvedValueOnce({ data: [request()], error: null })
      .mockResolvedValueOnce({
        data: [request({ id: "req-2", customer_name: "Bea" }), request()],
        error: null,
      });
    render(<OrderRequests />);

    expect(await entries()).toHaveLength(1);

    await userEvent.click(
      screen.getByRole("button", { name: "Refresh order requests" })
    );

    await waitFor(async () => expect(await entries()).toHaveLength(2));
    expect((await entries())[0]).toHaveTextContent("Bea");
  });

  it("shows the customer's details, items and total", async () => {
    order.mockResolvedValue({ data: [request()], error: null });
    render(<OrderRequests />);

    const [item] = await entries();
    expect(within(item).getByRole("link", { name: "ann@example.com" })).toHaveAttribute(
      "href",
      "mailto:ann@example.com"
    );
    expect(within(item).getByRole("link", { name: "555-1234" })).toHaveAttribute(
      "href",
      "tel:555-1234"
    );
    expect(item).toHaveTextContent("Blue please");
    expect(item).toHaveTextContent("2 × Candle (8 in)$24.00");
    expect(item).toHaveTextContent("1 × Mug$18.00");
    expect(item).toHaveTextContent("Total$42.00");
    expect(within(item).queryByText("Email not sent")).not.toBeInTheDocument();
  });

  it("flags requests whose email didn't go out", async () => {
    order.mockResolvedValue({
      data: [request({ email_sent: false, customer_phone: null, note: null })],
      error: null,
    });
    render(<OrderRequests />);

    const [item] = await entries();
    expect(within(item).getByText("Email not sent")).toBeInTheDocument();
    expect(within(item).getAllByRole("link")).toHaveLength(1);
  });

  it("gives a new order's email time to go out", async () => {
    const created_at = new Date().toISOString();
    order.mockResolvedValue({
      data: [request({ email_sent: false, created_at })],
      error: null,
    });
    render(<OrderRequests />);

    const [item] = await entries();
    expect(within(item).queryByText("Email not sent")).not.toBeInTheDocument();
  });

  it("shows and saves each request's status", async () => {
    order.mockResolvedValue({ data: [request()], error: null });
    single.mockResolvedValue({ data: { id: "req-1" }, error: null });
    render(<OrderRequests />);

    const [item] = await entries();
    expect(statusChip(item)).toHaveTextContent("Needs to be fulfilled");

    await pickStatus(item, "Ready for pickup");

    expect(update).toHaveBeenCalledWith({ status: "ready" });
    await waitFor(() =>
      expect(statusChip(item)).toHaveTextContent("Ready for pickup")
    );
    expect(screen.queryByText(/status couldn't be saved/)).not.toBeInTheDocument();
  });

  it("opens on open orders and filters by status with counts", async () => {
    order.mockResolvedValue({
      data: [
        request({ id: "a", customer_name: "Ann" }),
        request({ id: "b", customer_name: "Bea", status: "ready" }),
        request({ id: "c", customer_name: "Cal", status: "delivered" }),
      ],
      error: null,
    });
    render(<OrderRequests />);

    const open = await entries();
    expect(open).toHaveLength(2);
    expect(filterChip(/^Open 2$/)).toHaveAttribute("aria-pressed", "true");
    expect(filterChip(/^Delivered 1$/)).toHaveAttribute("aria-pressed", "false");
    expect(filterChip(/^All 3$/)).toBeInTheDocument();

    await userEvent.click(filterChip(/^Delivered 1$/));
    const delivered = await entries();
    expect(delivered).toHaveLength(1);
    expect(delivered[0]).toHaveTextContent("Cal");

    await userEvent.click(filterChip(/^In progress 0$/));
    expect(screen.getByText("No orders here.")).toBeInTheDocument();
  });

  it("keeps canceled orders out of Open and only shows them under All", async () => {
    order.mockResolvedValue({
      data: [
        request({ id: "a", customer_name: "Ann" }),
        request({ id: "b", customer_name: "Bea", status: "canceled" }),
      ],
      error: null,
    });
    render(<OrderRequests />);

    expect(await entries()).toHaveLength(1);
    expect(
      within(screen.getByRole("group", { name: "Show orders" })).queryByRole(
        "button",
        { name: /^Canceled/ }
      )
    ).not.toBeInTheDocument();

    await userEvent.click(filterChip(/^All 2$/));
    const all = await entries();
    expect(statusChip(all[1])).toHaveTextContent("Canceled");
  });

  it("can mark an order as canceled", async () => {
    order.mockResolvedValue({ data: [request()], error: null });
    single.mockResolvedValue({ data: { id: "req-1" }, error: null });
    render(<OrderRequests />);

    const [item] = await entries();
    await pickStatus(item, "Canceled");

    expect(update).toHaveBeenCalledWith({ status: "canceled" });
    await waitFor(() => expect(screen.getByText("No orders here.")).toBeInTheDocument());
  });

  it("searches by the customer's name, updating the counts", async () => {
    order.mockResolvedValue({
      data: [
        request({ id: "a", customer_name: "Ann Lee" }),
        request({ id: "b", customer_name: "Bea Ross", status: "ready" }),
        request({ id: "c", customer_name: "Joanna Park", status: "delivered" }),
      ],
      error: null,
    });
    render(<OrderRequests />);
    await entries();

    await userEvent.type(
      screen.getByRole("searchbox", { name: "Search orders by name" }),
      "ANN"
    );

    const open = await entries();
    expect(open).toHaveLength(1);
    expect(open[0]).toHaveTextContent("Ann Lee");
    expect(filterChip(/^Open 1$/)).toBeInTheDocument();
    expect(filterChip(/^All 2$/)).toBeInTheDocument();

    await userEvent.click(filterChip(/^All 2$/));
    const all = await entries();
    expect(all.map((item) => item.textContent)).toEqual([
      expect.stringContaining("Ann Lee"),
      expect.stringContaining("Joanna Park"),
    ]);
  });

  it("puts the status back and shows an error if saving fails", async () => {
    order.mockResolvedValue({
      data: [request({ status: "in_progress" })],
      error: null,
    });
    single.mockResolvedValue({ data: null, error: { message: "denied" } });
    render(<OrderRequests />);

    const [item] = await entries();
    await pickStatus(item, "Delivered");

    expect(
      await screen.findByText("The status couldn't be saved. Please try again.")
    ).toBeInTheDocument();
    const [restored] = await entries();
    expect(statusChip(restored)).toHaveTextContent("In progress");
  });

  it("shows the customer's photos under the item they belong to", async () => {
    order.mockResolvedValue({
      data: [request(), request({ id: "req-2", customer_name: "Bea" })],
      error: null,
    });
    photoRows.mockResolvedValue({
      data: [
        photoRow({ id: "p2", unit: 2, path: "req-1/b.jpg" }),
        photoRow({ id: "p1", unit: 1 }),
        photoRow({ id: "p3", product_id: "2", size: null, path: "req-1/c.jpg" }),
      ],
      error: null,
    });
    render(<OrderRequests />);

    await screen.findByRole("button", { name: "Open Mug, photo 1 of 1" });
    const [ann, bea] = await entries();
    const openers = within(ann).getAllByRole("button", { name: /^Open / });
    expect(openers.map((button) => button.getAttribute("aria-label"))).toEqual([
      "Open Candle (8 in) #1, photo 1 of 2",
      "Open Candle (8 in) #2, photo 2 of 2",
      "Open Mug, photo 1 of 1",
    ]);
    expect(within(bea).queryByRole("button", { name: /^Open / })).toBeNull();

    await userEvent.click(openers[1]);
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("img", {
        name: "Candle (8 in) #2, photo 2 of 2",
      })
    ).toHaveAttribute("src", "data:,req-1/b.jpg");
  });

  it("says under an item when some of its photos are only in the email", async () => {
    order.mockResolvedValue({ data: [request()], error: null });
    photoRows.mockResolvedValue({
      data: [
        photoRow(),
        photoRow({ id: "p2", path: "req-1/gone.jpg" }),
        photoRow({ id: "p3", product_id: "2", size: null, path: null }),
        photoRow({ id: "p4", product_id: "2", size: null, path: null }),
      ],
      error: null,
    });
    signedUrls.mockImplementation(async (paths: string[]) => ({
      data: paths.map((path) =>
        path.includes("gone")
          ? { path, signedUrl: null, error: "Object not found" }
          : { path, signedUrl: `data:,${path}`, error: null }
      ),
      error: null,
    }));
    render(<OrderRequests />);

    expect(
      await screen.findByText("1 photo couldn't be shown here. Check the email.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("2 photos couldn't be shown here. Check the email.")
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: "Open Candle (8 in), photo 1 of 1",
      })
    ).toBeInTheDocument();
    expect(signedUrls.mock.calls[0][0]).toEqual([
      "req-1/a.jpg",
      "req-1/gone.jpg",
    ]);
    expect(screen.queryByText(/photos couldn't be loaded/)).toBeNull();
  });

  it("still shows the orders when their photos can't be loaded", async () => {
    order.mockResolvedValue({ data: [request()], error: null });
    photoRows.mockResolvedValue({ data: null, error: { message: "down" } });
    render(<OrderRequests />);

    expect(
      await screen.findByText(/Customers' photos couldn't be loaded/)
    ).toBeInTheDocument();
    expect(await entries()).toHaveLength(1);
  });

  it("says when there are no requests yet", async () => {
    order.mockResolvedValue({ data: [], error: null });
    render(<OrderRequests />);

    expect(await screen.findByText("No order requests yet.")).toBeInTheDocument();
  });

  it("shows an error when requests can't be loaded", async () => {
    order.mockResolvedValue({ data: null, error: { message: "down" } });
    render(<OrderRequests />);

    expect(
      await screen.findByText("Order requests couldn't be loaded.")
    ).toBeInTheDocument();
  });
});
