import { beforeEach, describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { page } from "@vitest/browser/context";
import type { User } from "@supabase/supabase-js";
import ProductPhotos from "../../components/ProductPhotos";
import { AuthContext } from "../../contexts/AuthContext";
import type { AuthContextValue } from "../../contexts/AuthContext";
import type { Product } from "../../types";

const { update } = vi.hoisted(() => ({
  update: vi.fn<(values: { images?: string[] }) => { error: unknown }>(),
}));

vi.mock("@supabase/supabase-js", () => ({
  createClient: () => ({
    from: () => ({
      update: (values: { images?: string[] }) => {
        const { error } = update(values);
        return {
          eq: () => ({
            select: () => ({
              single: () => Promise.resolve({ data: { ...values }, error }),
            }),
          }),
        };
      },
    }),
  }),
}));

const photo = (colour: string, width = 9) =>
  `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="9"><rect width="${width}" height="9" fill="${colour}"/></svg>`
  )}`;
const [red, green, blue] = ["red", "green", "blue"].map((c) => photo(c));

const product: Product = {
  id: "7",
  name: "Bowl",
  sizes: [{ size: "", price: 5 }],
  tags: [],
  photos: { items: [red, green, blue], mainProductImgIdx: 0 },
  saleCount: 0,
  stock: 1,
  isActive: true,
  createdAt: "",
  updatedAt: "",
};

const auth = (signedIn: boolean): AuthContextValue => ({
  session: null,
  user: null,
  loading: false,
  effectiveSession: null,
  effectiveUser: signedIn ? ({ id: "owner" } as User) : null,
  viewAsAnonymous: false,
  setViewAsAnonymous: vi.fn(),
  signIn: vi.fn(),
  signOut: vi.fn(),
});

const renderPhotos = (shown: Product = product, signedIn = false) =>
  render(
    <AuthContext.Provider value={auth(signedIn)}>
      <ProductPhotos product={shown} />
    </AuthContext.Provider>
  );

const thumbs = () => screen.getAllByRole("button", { name: /^Show photo/ });
const thumbOrder = () =>
  thumbs().map((thumb) => thumb.querySelector("img")!.getAttribute("src"));
const showing = () =>
  thumbs().findIndex((thumb) => thumb.getAttribute("aria-current") === "true") +
  1;
const drag = (from: HTMLElement, to: HTMLElement) => {
  const centre = (el: HTMLElement) => {
    const box = el.getBoundingClientRect();
    return {
      clientX: box.left + box.width / 2,
      clientY: box.top + box.height / 2,
      pointerId: 1,
      pointerType: "mouse",
      isPrimary: true,
      button: 0,
    };
  };
  vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
  fireEvent.pointerDown(from, centre(from));
  fireEvent.pointerMove(from, centre(to));
  fireEvent.pointerMove(from, centre(to));
  fireEvent.pointerUp(from, centre(to));
};

beforeEach(async () => {
  update.mockReset();
  update.mockReturnValue({ error: null });
  await page.viewport(1280, 900);
});

describe("ProductPhotos for customers", () => {
  it("shows one plain photo when that's all there is", () => {
    renderPhotos({ ...product, photos: { items: [red], mainProductImgIdx: 0 } });

    expect(screen.getByRole("img", { name: "Bowl" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Next photo" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^Show photo/ })).toBeNull();
  });

  it("says so when there's no photo", () => {
    renderPhotos({ ...product, photos: { items: [], mainProductImgIdx: 0 } });

    expect(screen.getByText("No Image Available")).toBeInTheDocument();
  });

  it("opens on the main photo, left in its place", () => {
    renderPhotos({ ...product, photos: { ...product.photos, mainProductImgIdx: 1 } });

    expect(thumbOrder()).toEqual([red, green, blue]);
    expect(showing()).toBe(2);
  });

  it("moves through the photos and wraps around", async () => {
    renderPhotos();

    await userEvent.click(screen.getByRole("button", { name: "Next photo" }));
    expect(showing()).toBe(2);
    await userEvent.click(thumbs()[2]);
    expect(showing()).toBe(3);
    await userEvent.click(screen.getByRole("button", { name: "Next photo" }));
    expect(showing()).toBe(1);
  });

  it("shows dots instead of small photos and arrows on phones", async () => {
    await page.viewport(390, 780);
    renderPhotos();

    expect(thumbs()).toHaveLength(3);
    expect(thumbs()[0].querySelector("img")).toBeNull();
    expect(screen.queryByRole("button", { name: "Next photo" })).toBeNull();
  });

  it("magnifies the spot under the mouse", () => {
    renderPhotos();
    const stage = screen.getByTestId("photo-stage");

    fireEvent.pointerMove(stage, {
      pointerType: "mouse",
      clientX: 60,
      clientY: 60,
    });
    expect(screen.getByTestId("photo-lens")).toBeInTheDocument();

    fireEvent.pointerLeave(stage);
    expect(screen.queryByTestId("photo-lens")).toBeNull();
  });

  it("opens the full-screen photo and zooms", async () => {
    renderPhotos();

    await userEvent.click(
      screen.getByRole("button", { name: "Open a larger photo of Bowl" })
    );
    await userEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    expect(screen.getByText("150%")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("reaches the edges of a wide photo when zoomed in", async () => {
    vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(
      () => {}
    );
    const wide = photo("red", 36);
    renderPhotos({ ...product, photos: { items: [wide], mainProductImgIdx: 0 } });
    await userEvent.click(
      screen.getByRole("button", { name: "Open a larger photo of Bowl" })
    );
    const picture = screen.getByTestId<HTMLImageElement>("viewer-photo");
    await waitFor(() => expect(picture.naturalWidth).toBe(36));
    await userEvent.dblClick(screen.getByRole("button", { name: "Zoom in" }));

    const stage = screen.getByTestId("viewer-stage");
    const at = (clientX: number) => ({ pointerId: 1, clientX, clientY: 400 });
    fireEvent.pointerDown(stage, at(0));
    fireEvent.pointerMove(stage, at(5000));
    fireEvent.pointerUp(stage, at(5000));

    await waitFor(() =>
      expect(picture.getBoundingClientRect().left).toBeCloseTo(0, 0)
    );
  });

  it("zooms by how far the wheel or trackpad scrolls", async () => {
    renderPhotos();
    await userEvent.click(
      screen.getByRole("button", { name: "Open a larger photo of Bowl" })
    );
    const stage = screen.getByTestId("viewer-stage");
    const level = screen.getByTestId("zoom-level");

    fireEvent.wheel(stage, { deltaY: -10 });
    expect(level).toHaveTextContent("102%");
    fireEvent.wheel(stage, { deltaY: -100 });
    expect(level).toHaveTextContent("125%");
  });

  it("closes the full-screen photo with Escape", async () => {
    renderPhotos();
    await userEvent.click(
      screen.getByRole("button", { name: "Open a larger photo of Bowl" })
    );

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("shows no sign of reordering, and dragging does nothing", () => {
    renderPhotos();

    expect(screen.queryByText(/change the order/)).toBeNull();
    expect(screen.queryByText("Main")).toBeNull();
    drag(thumbs()[0], thumbs()[2]);
    expect(thumbOrder()).toEqual([red, green, blue]);
    expect(update).not.toHaveBeenCalled();
  });
});

describe("ProductPhotos for the owner", () => {
  it("saves a new order, keeps the main photo and can undo", async () => {
    renderPhotos(product, true);

    drag(thumbs()[0], thumbs()[2]);

    expect(await screen.findByText("Order saved")).toBeInTheDocument();
    expect(thumbOrder()).toEqual([green, blue, red]);
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({ images: [green, blue, red] })
    );
    expect(update.mock.lastCall![0]).not.toHaveProperty("image");
    expect(thumbs()[2]).toHaveTextContent("Main");
    expect(showing()).toBe(3);

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));

    expect(await screen.findByText("Order put back")).toBeInTheDocument();
    expect(thumbOrder()).toEqual([red, green, blue]);
    expect(update.mock.lastCall![0]).not.toHaveProperty("image");
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({ images: [red, green, blue] })
    );
  });

  it("reorders with Shift and the arrow keys", async () => {
    renderPhotos(product, true);

    thumbs()[0].focus();
    await userEvent.keyboard("{Shift>}{ArrowRight}{/Shift}");

    expect(await screen.findByText("Order saved")).toBeInTheDocument();
    expect(thumbOrder()).toEqual([green, red, blue]);
    expect(thumbs()[1]).toHaveFocus();
  });

  it("puts the order back when it can't be saved", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    update.mockReturnValue({ error: { message: "db down" } });
    renderPhotos(product, true);

    drag(thumbs()[0], thumbs()[1]);

    expect(
      await screen.findByText(/couldn't be saved, so the order was put back/)
    ).toBeInTheDocument();
    expect(thumbOrder()).toEqual([red, green, blue]);
  });

  it("has nothing to reorder with a single photo", () => {
    renderPhotos({ ...product, photos: { items: [red], mainProductImgIdx: 0 } }, true);

    expect(screen.queryByText(/change the order/)).toBeNull();
  });
});
