import { beforeEach, describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import type { User } from "@supabase/supabase-js";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import Admin from "../../pages/Admin";

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();

const { tables, updateUser } = vi.hoisted(() => ({
  tables: {} as Record<string, unknown[]>,
  updateUser: vi.fn(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: { updateUser },
    from: (table: string) => ({
      select: () => ({
        order: () => Promise.resolve({ data: tables[table] ?? [], error: null }),
      }),
    }),
  }),
}));

const owner = { email: "owner@example.com" } as User;

const auth: AuthContextValue = {
  session: null,
  user: owner,
  loading: false,
  effectiveSession: null,
  effectiveUser: owner,
  viewAsAnonymous: false,
  setViewAsAnonymous: vi.fn(),
  signIn: vi.fn().mockResolvedValue({ error: null }),
  signOut: vi.fn().mockResolvedValue(undefined),
};

const productRow = (id: string, name: string) => ({
  id,
  name,
  description: "",
  price: 10,
  tags: [],
  size: null,
  image: null,
  sale_count: 0,
  stock: 1,
  is_active: true,
  created_at: daysAgo(100),
  updated_at: daysAgo(100),
});

const event = (
  eventName: string,
  productId: string,
  createdAt: string,
  sessionId = "visitor"
) => ({
  event_name: eventName,
  path: "/products",
  metadata: { productId, name: "Old name" },
  session_id: sessionId,
  created_at: createdAt,
});

beforeEach(() => {
  tables.page_views = [
    { path: "/", referrer: null, session_id: "visitor", created_at: daysAgo(90) },
  ];
  tables.products = [productRow("1", "Candle"), productRow("2", "Mug")];
  tables.events = [
    event("Total product clicks", "1", daysAgo(1)),
    event("Total product clicks", "1", daysAgo(2)),
    event("Added to cart", "1", daysAgo(2)),
    event("Total product clicks", "2", daysAgo(60)),
    event("Total product clicks", "1", daysAgo(1), "owner"),
    event("Added to cart", "2", daysAgo(1), "owner"),
  ];
  tables.order_requests = [
    {
      id: "req-1",
      customer_name: "Ann",
      customer_email: "ann@example.com",
      customer_phone: null,
      note: null,
      items: [
        {
          product_id: "1",
          name: "Candle",
          size: null,
          price: 10,
          quantity: 2,
          line_total: 20,
        },
      ],
      total: 20,
      email_sent: true,
      status: "to_fulfil",
      created_at: daysAgo(1),
    },
  ];
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

function renderAdmin() {
  render(
    <MemoryRouter>
      <AuthContext.Provider value={auth}>
        <Admin />
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

const productRows = async () => {
  const section = await screen.findByRole("region", { name: "Products" });
  return within(section)
    .getAllByRole("row")
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole("cell")
        .map((cell) => cell.textContent)
    );
};

const totalViews = () =>
  screen.getByText("Total views").previousElementSibling?.textContent;

const clickEventCount = () => {
  const section = screen.getByRole("region", { name: "Events" });
  const row = within(section).getByRole("row", { name: /Total product clicks/ });
  return within(row).getAllByRole("cell")[1].textContent;
};

describe("Admin account menu", () => {
  const openMenu = async () => {
    renderAdmin();
    await userEvent.click(screen.getByRole("button", { name: "Account options" }));
  };

  const openPasswordForm = async () => {
    await openMenu();
    await userEvent.click(screen.getByRole("menuitem", { name: "Change password" }));
    return screen.findByRole("dialog");
  };

  const fillPasswords = async (
    dialog: HTMLElement,
    password: string,
    confirm: string
  ) => {
    await userEvent.type(within(dialog).getByLabelText(/^New password/), password);
    await userEvent.type(
      within(dialog).getByLabelText(/^Confirm new password/),
      confirm
    );
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Change password" })
    );
  };

  beforeEach(() => {
    updateUser.mockReset().mockResolvedValue({ error: null });
    vi.mocked(auth.signOut).mockClear();
  });

  it("signs out from the menu", async () => {
    await openMenu();

    await userEvent.click(screen.getByRole("menuitem", { name: "Sign out" }));

    expect(auth.signOut).toHaveBeenCalledTimes(1);
  });

  it("changes the password", async () => {
    const dialog = await openPasswordForm();

    await fillPasswords(dialog, "new-secret-1", "new-secret-1");

    expect(
      await within(dialog).findByText("Your password has been changed.")
    ).toBeInTheDocument();
    expect(updateUser).toHaveBeenCalledWith({ password: "new-secret-1" });
  });

  it("doesn't save a short password or two that don't match", async () => {
    const dialog = await openPasswordForm();

    await fillPasswords(dialog, "short", "different");

    expect(within(dialog).getByText("Use at least 8 characters.")).toBeInTheDocument();
    expect(
      within(dialog).getByText("The two passwords don't match.")
    ).toBeInTheDocument();
    expect(updateUser).not.toHaveBeenCalled();
  });

  it("shows why the password couldn't be changed", async () => {
    updateUser.mockResolvedValue({
      error: new Error("New password should be different from the old password."),
    });
    const dialog = await openPasswordForm();

    await fillPasswords(dialog, "new-secret-1", "new-secret-1");

    expect(
      await within(dialog).findByText(/should be different from the old password/)
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole("button", { name: "Change password" })
    ).toBeEnabled();
  });
});

describe("Admin product stats", () => {
  it("shows visitors' clicks, cart additions and units requested under the current name, leaving out the owner's", async () => {
    renderAdmin();
    await userEvent.click(screen.getByRole("tab", { name: "Visitor stats" }));

    expect(await productRows()).toEqual([["Candle", "2", "1", "2"]]);
  });

  describe("refreshing", () => {
    const openStats = async () => {
      renderAdmin();
      await userEvent.click(screen.getByRole("tab", { name: "Visitor stats" }));
      await screen.findByRole("region", { name: "Products" });
    };

    const addActivity = () => {
      tables.page_views = [
        { path: "/", referrer: null, session_id: "visitor", created_at: daysAgo(0) },
        ...tables.page_views,
      ];
      tables.events = [
        event("Total product clicks", "1", daysAgo(0)),
        ...tables.events,
      ];
    };

    const refreshButton = (name: string) =>
      userEvent.click(screen.getByRole("button", { name }));

    it("starts from the loaded numbers", async () => {
      await openStats();

      expect(totalViews()).toBe("0");
      expect(clickEventCount()).toBe("2");
      expect(await productRows()).toEqual([["Candle", "2", "1", "2"]]);
    });

    it("refreshes only the visits", async () => {
      await openStats();
      addActivity();

      await refreshButton("Refresh visits");

      await waitFor(() => expect(totalViews()).toBe("1"));
      expect(clickEventCount()).toBe("2");
      expect(await productRows()).toEqual([["Candle", "2", "1", "2"]]);
    });

    it("refreshes only the events", async () => {
      await openStats();
      addActivity();

      await refreshButton("Refresh events");

      await waitFor(() => expect(clickEventCount()).toBe("3"));
      expect(totalViews()).toBe("0");
      expect(await productRows()).toEqual([["Candle", "2", "1", "2"]]);
    });

    it("refreshes only the products", async () => {
      await openStats();
      addActivity();

      await refreshButton("Refresh products");

      await waitFor(async () =>
        expect(await productRows()).toEqual([["Candle", "3", "1", "2"]])
      );
      expect(totalViews()).toBe("0");
      expect(clickEventCount()).toBe("2");
    });
  });

  it("marks deleted products with a chip", async () => {
    tables.events.push(event("Total product clicks", "9", daysAgo(1)));
    renderAdmin();
    await userEvent.click(screen.getByRole("tab", { name: "Visitor stats" }));

    const section = await screen.findByRole("region", { name: "Products" });
    const rows = within(section).getAllByRole("row");
    expect(within(rows[1]).queryByText("Deleted")).not.toBeInTheDocument();
    expect(within(rows[2]).getByText("Old name")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Deleted")).toBeInTheDocument();
  });

  it("applies the date filter", async () => {
    renderAdmin();
    await userEvent.click(screen.getByRole("tab", { name: "Visitor stats" }));
    await screen.findByRole("region", { name: "Products" });

    await userEvent.click(screen.getByRole("button", { name: "All time" }));

    expect(await productRows()).toEqual([
      ["Candle", "2", "1", "2"],
      ["Mug", "1", "0", "0"],
    ]);
  });
});
