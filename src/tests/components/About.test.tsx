import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import About from "../../pages/About";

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
    <MemoryRouter initialEntries={["/about"]}>
      <About />
    </MemoryRouter>
  );

describe("About", () => {
  it("introduces Emma and links to the shop and contact form", () => {
    renderPage();

    expect(
      screen.getByRole("heading", { level: 1, name: "Meet Emma" })
    ).toBeInTheDocument();
    expect(screen.getByText(/handmade by me/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse the shop" })).toHaveAttribute(
      "href",
      "/#products"
    );
    expect(
      screen.getByRole("link", { name: "Send me a message" })
    ).toHaveAttribute("href", "/#contact");
  });

  it("counts the visit under /about", async () => {
    renderPage();

    await waitFor(() =>
      expect(insert).toHaveBeenCalledWith(
        expect.objectContaining({ path: "/about" })
      )
    );
  });
});
