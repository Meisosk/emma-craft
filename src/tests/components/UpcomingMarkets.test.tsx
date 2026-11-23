import { beforeEach, describe, it, expect, vi } from "vitest";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { User } from "@supabase/supabase-js";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import UpcomingMarkets from "../../components/UpcomingMarkets";
import { todayISO } from "../../lib/marketDates";

const { list, gte, insert, update, eq, remove, single } = vi.hoisted(() => {
  const list = vi.fn();
  const single = vi.fn();
  const gte = vi.fn(() => ({ order: () => ({ order: list }) }));
  const eq = vi.fn(() => ({ select: () => ({ single }) }));
  return {
    list,
    gte,
    single,
    eq,
    insert: vi.fn(() => ({ select: () => ({ single }) })),
    update: vi.fn(() => ({ eq })),
    remove: vi.fn(() => Promise.resolve({ error: null })),
  };
});

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => ({
      select: () => ({ gte }),
      insert,
      update,
      delete: () => ({ eq: remove }),
    }),
  }),
}));

const inDays = (days: number) =>
  todayISO(new Date(Date.now() + days * 24 * 60 * 60 * 1000));

const row = (overrides: Record<string, unknown> = {}) => ({
  id: "m1",
  name: "Holiday Craft Fair",
  market_date: inDays(7),
  start_time: "09:00:00",
  end_time: "14:00:00",
  location: "Town Hall",
  note: "Custom orders available for pickup",
  link: "https://example.com/fair",
  ...overrides,
});

const admin = { email: "emma@example.com" } as User;

function renderMarkets(user: User | null = null) {
  const auth: AuthContextValue = {
    session: null,
    user,
    loading: false,
    effectiveSession: null,
    effectiveUser: user,
    viewAsAnonymous: false,
    setViewAsAnonymous: vi.fn(),
    signIn: vi.fn().mockResolvedValue({ error: null }),
    signOut: vi.fn().mockResolvedValue(undefined),
  };
  return render(
    <AuthContext.Provider value={auth}>
      <UpcomingMarkets />
    </AuthContext.Provider>
  );
}

const field = (label: RegExp) => screen.getByLabelText(label);

const setValue = (label: RegExp, value: string) =>
  fireEvent.change(field(label), { target: { value } });

beforeEach(() => {
  list.mockReset();
  single.mockReset();
  gte.mockClear();
  insert.mockClear();
  update.mockClear();
  eq.mockClear();
  remove.mockClear();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("UpcomingMarkets", () => {
  it("shows visitors the upcoming markets, from today on", async () => {
    list.mockResolvedValue({
      data: [row(), row({ id: "m2", name: "Spring Market", note: null, link: null })],
      error: null,
    });
    renderMarkets();

    const items = await screen.findAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(gte).toHaveBeenCalledWith("market_date", todayISO());

    expect(within(items[0]).getByText("Holiday Craft Fair")).toBeInTheDocument();
    expect(within(items[0]).getByText("9:00 AM – 2:00 PM")).toBeInTheDocument();
    expect(within(items[0]).getByText("Town Hall")).toBeInTheDocument();
    expect(
      within(items[0]).getByText("Custom orders available for pickup")
    ).toBeInTheDocument();
    expect(
      within(items[0]).getByRole("link", { name: /Event details/ })
    ).toHaveAttribute("href", "https://example.com/fair");
    expect(within(items[1]).queryByRole("link")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add market date" })
    ).not.toBeInTheDocument();
  });

  it("stays hidden from visitors when nothing is coming up", async () => {
    list.mockResolvedValue({ data: [], error: null });
    renderMarkets();

    await waitFor(() => expect(list).toHaveBeenCalled());
    expect(
      screen.queryByRole("region", { name: "Upcoming markets" })
    ).not.toBeInTheDocument();
  });

  it("shows the owner the empty section with a way to add a date", async () => {
    list.mockResolvedValue({ data: [], error: null });
    renderMarkets(admin);

    expect(
      await screen.findByText(/No upcoming markets/)
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Add market date" })
    ).toBeInTheDocument();
  });

  it("lets the owner add a market date", async () => {
    list.mockResolvedValue({ data: [], error: null });
    single.mockResolvedValue({ data: row({ note: null, link: null }), error: null });
    renderMarkets(admin);

    await userEvent.click(
      await screen.findByRole("button", { name: "Add market date" })
    );
    await userEvent.type(field(/^Market name/), "Holiday Craft Fair");
    setValue(/^Date/, inDays(7));
    setValue(/^Start time/, "09:00");
    setValue(/^End time/, "14:00");
    await userEvent.type(field(/^Location/), "Town Hall");
    await userEvent.click(screen.getByRole("button", { name: "Save market date" }));

    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith({
        name: "Holiday Craft Fair",
        market_date: inDays(7),
        start_time: "09:00",
        end_time: "14:00",
        location: "Town Hall",
        note: null,
        link: null,
      })
    );
    expect(await screen.findByText("Holiday Craft Fair")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
  });

  it("saves a market date without times, and shows none", async () => {
    list.mockResolvedValue({ data: [], error: null });
    single.mockResolvedValue({
      data: row({ start_time: null, end_time: null }),
      error: null,
    });
    renderMarkets(admin);

    await userEvent.click(
      await screen.findByRole("button", { name: "Add market date" })
    );
    await userEvent.type(field(/^Market name/), "Holiday Craft Fair");
    setValue(/^Date/, inDays(7));
    await userEvent.type(field(/^Location/), "Town Hall");
    await userEvent.click(screen.getByRole("button", { name: "Save market date" }));

    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({ start_time: null, end_time: null })
      )
    );
    const item = await screen.findByRole("listitem");
    expect(within(item).getByText("Town Hall")).toBeInTheDocument();
    expect(within(item).queryByText(/AM|PM/)).not.toBeInTheDocument();
  });

  it("checks the times and link before saving", async () => {
    list.mockResolvedValue({ data: [], error: null });
    renderMarkets(admin);

    await userEvent.click(
      await screen.findByRole("button", { name: "Add market date" })
    );
    await userEvent.type(field(/^Market name/), "Fair");
    setValue(/^Date/, inDays(3));
    setValue(/^Start time/, "14:00");
    setValue(/^End time/, "09:00");
    await userEvent.type(field(/^Location/), "Park");
    await userEvent.type(field(/^Event link/), "example.com");
    await userEvent.click(screen.getByRole("button", { name: "Save market date" }));

    expect(
      screen.getByText("End time must be after the start time.")
    ).toBeInTheDocument();
    expect(
      screen.getByText("Enter a full web address starting with https://")
    ).toBeInTheDocument();
    expect(insert).not.toHaveBeenCalled();
  });

  it("lets the owner edit a market date", async () => {
    list.mockResolvedValue({ data: [row({ note: null, link: null })], error: null });
    single.mockResolvedValue({
      data: row({ location: "Library", note: null, link: null }),
      error: null,
    });
    renderMarkets(admin);

    await userEvent.click(
      await screen.findByRole("button", { name: "Edit Holiday Craft Fair" })
    );
    expect(field(/^Location/)).toHaveValue("Town Hall");
    await userEvent.clear(field(/^Location/));
    await userEvent.type(field(/^Location/), "Library");
    await userEvent.click(screen.getByRole("button", { name: "Save market date" }));

    await waitFor(() =>
      expect(update).toHaveBeenCalledWith(
        expect.objectContaining({ location: "Library" })
      )
    );
    expect(eq).toHaveBeenCalledWith("id", "m1");
    expect(await screen.findByText("Library")).toBeInTheDocument();
  });

  it("asks before removing a market date", async () => {
    list.mockResolvedValue({ data: [row()], error: null });
    renderMarkets(admin);

    await userEvent.click(
      await screen.findByRole("button", { name: "Remove Holiday Craft Fair" })
    );
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Remove" }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith("id", "m1"));
    await waitFor(() =>
      expect(screen.queryByText("Holiday Craft Fair")).not.toBeInTheDocument()
    );
  });
});
