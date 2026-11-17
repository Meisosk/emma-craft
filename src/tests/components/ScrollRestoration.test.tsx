import { useEffect, useState } from "react";
import { afterEach, describe, it, expect } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  Link,
  MemoryRouter,
  Outlet,
  Route,
  Routes,
  useNavigate,
} from "react-router-dom";
import { useScrollRestoration } from "../../hooks/useScrollRestoration";

function Frame() {
  useScrollRestoration();
  return <Outlet />;
}

function LateBanner() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const timer = setTimeout(() => setHeight(300), 150);
    return () => clearTimeout(timer);
  }, []);
  return <div data-testid="banner" style={{ height }} />;
}

function TallPage() {
  return (
    <div>
      <LateBanner />
      <div style={{ height: 5000 }}>
        <Link to="/details">Open details</Link>
      </div>
    </div>
  );
}

function DetailsPage() {
  const navigate = useNavigate();
  return (
    <div style={{ height: 3000 }}>
      <button onClick={() => navigate(-1)}>Back</button>
      <Link to="/">Home</Link>
    </div>
  );
}

const nextFrames = () =>
  new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  );

async function scrollTo(y: number) {
  window.scrollTo(0, y);
  await waitFor(() => expect(window.scrollY).toBe(y));
  await nextFrames();
}

const bannerLoaded = () =>
  waitFor(() =>
    expect(screen.getByTestId("banner").getBoundingClientRect().height).toBe(300)
  );

function renderSite() {
  render(
    <MemoryRouter initialEntries={["/unused", "/"]} initialIndex={1}>
      <Routes>
        <Route element={<Frame />}>
          <Route path="/" element={<TallPage />} />
          <Route path="/details" element={<DetailsPage />} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

afterEach(() => window.scrollTo(0, 0));

describe("useScrollRestoration", () => {
  it("opens a new page at the top", async () => {
    renderSite();
    await bannerLoaded();
    await scrollTo(1200);

    await userEvent.click(screen.getByRole("link", { name: "Open details" }));

    await waitFor(() => expect(window.scrollY).toBe(0));
  });

  it("stays on the same spot when content above it loads late", async () => {
    renderSite();
    await bannerLoaded();
    await scrollTo(1200);
    await userEvent.click(screen.getByRole("link", { name: "Open details" }));
    await waitFor(() => expect(window.scrollY).toBe(0));

    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    await bannerLoaded();
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(window.scrollY).toBe(1200);
  });

  it("lets go as soon as the visitor scrolls", async () => {
    renderSite();
    await bannerLoaded();
    await scrollTo(1200);
    await userEvent.click(screen.getByRole("link", { name: "Open details" }));
    await waitFor(() => expect(window.scrollY).toBe(0));
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    await bannerLoaded();
    await waitFor(() => expect(window.scrollY).toBe(1200));

    window.dispatchEvent(new WheelEvent("wheel"));
    window.scrollTo(0, 600);
    await nextFrames();

    expect(window.scrollY).toBe(600);
  });

  it("returns to the same spot when going back", async () => {
    renderSite();
    await bannerLoaded();
    await scrollTo(1200);
    await userEvent.click(screen.getByRole("link", { name: "Open details" }));
    await waitFor(() => expect(window.scrollY).toBe(0));
    await scrollTo(400);

    await userEvent.click(screen.getByRole("button", { name: "Back" }));

    await waitFor(() => expect(window.scrollY).toBe(1200));
  });

  it("opens the page at the top when it's reached by a new link rather than going back", async () => {
    renderSite();
    await bannerLoaded();
    await scrollTo(1200);
    await userEvent.click(screen.getByRole("link", { name: "Open details" }));
    await waitFor(() => expect(window.scrollY).toBe(0));
    await scrollTo(400);

    await userEvent.click(screen.getByRole("link", { name: "Home" }));

    await waitFor(() => expect(window.scrollY).toBe(0));
    await nextFrames();
    expect(window.scrollY).toBe(0);
  });
});
