import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Help from "../../pages/Help";

const { insert } = vi.hoisted(() => ({
  insert: vi.fn(() => Promise.resolve({ error: null })),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    auth: {
      getSession: () => Promise.resolve({ data: { session: null } }),
    },
    from: () => ({ insert }),
  }),
}));

const renderPage = () =>
  render(
    <MemoryRouter initialEntries={["/help"]}>
      <Help />
    </MemoryRouter>
  );

describe("Help", () => {
  it("explains ordering, pickup and payment", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { name: "How ordering works" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Pickup and payment" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Send Emma a message" })
    ).toHaveAttribute("href", "/#contact");
  });

  it("counts the visit under /help", async () => {
    renderPage();

    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({ path: "/help" })
      )
    );
  });
});
