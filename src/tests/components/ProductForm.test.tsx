import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useId, type ChangeEvent, type ReactNode } from "react";
import ProductForm from "../../components/ProductForm";
import { testPhoto } from "../testPhoto";

type TextFieldMockProps = {
  label: string;
  value?: unknown;
  onChange: (arg: ChangeEvent<HTMLInputElement> | number | undefined) => void;
  price?: boolean;
  error?: boolean;
  helperText?: ReactNode;
} & Record<string, unknown>;

vi.mock("sosk-ui-lib", async (importOriginal) => ({
  ...(await importOriginal<typeof import("sosk-ui-lib")>()),
  TextField: function MockTextField({
    label,
    value,
    onChange,
    price,
    error,
    helperText,
  }: TextFieldMockProps) {
    const id = useId();
    return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type={price ? "number" : "text"}
        aria-invalid={error}
        value={(value as string | number | undefined) ?? ""}
        onChange={(e) => {
          if (price) {
            const raw = e.target.value;

            if (raw === "") {
              onChange(undefined);
              return;
            }

            const parsed = Number(raw);

            if (!Number.isNaN(parsed)) {
              onChange(parsed);
            }
          } else {
            onChange(e);
          }
        }}
      />
      {helperText && <span>{helperText}</span>}
    </div>
    );
  },
}));

const STORED = "https://example.supabase.co/storage/v1/object/public/b/";
const storedPhotos = (...names: string[]) => ({
  items: names.map((name) => ({ url: `${STORED}${name}` })),
  mainUrl: `${STORED}${names[0]}`,
});
const mainTile = () =>
  screen
    .getAllByTestId("photo-tile")
    .findIndex((tile) => tile.textContent?.includes("Main photo")) + 1;
const save = () =>
  userEvent.click(screen.getByRole("button", { name: "Save product" }));

const fillRequired = async () => {
  await userEvent.type(screen.getByLabelText("Product name"), "Widget");
  await userEvent.type(screen.getByLabelText("Price"), "9.99");
};

describe("ProductForm", () => {
  it("blocks submit and shows errors when required fields are missing", async () => {
    const onSubmit = vi.fn();

    render(<ProductForm onSubmit={onSubmit} />);

    await userEvent.click(screen.getByRole("button", { name: "Save product" }));

    expect(screen.getByText("Name is required.")).toBeInTheDocument();
    expect(screen.getByText("Valid price is required.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits a valid payload", async () => {
    const onSubmit = vi.fn();

    render(<ProductForm onSubmit={onSubmit} />);

    await userEvent.type(screen.getByLabelText("Product name"), "Widget");

    await userEvent.type(screen.getByLabelText("Price"), "9.99");

    await userEvent.click(screen.getByRole("button", { name: "Save product" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Widget",
        sizes: [{ size: "", price: 9.99 }],
        stock: 1,
        isActive: true,
      })
    );
  });

  it("submits the size as typed", async () => {
    const onSubmit = vi.fn();

    render(<ProductForm onSubmit={onSubmit} />);
    await fillRequired();
    await userEvent.type(screen.getByLabelText("Size"), "12 × 14 in");
    await userEvent.click(screen.getByRole("button", { name: "Save product" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        sizes: [{ size: "12 × 14 in", price: 9.99 }],
      })
    );
  });

  it.each([
    ["Photos", "requiresPhotos"],
    ["Description", "requiresDescription"],
  ])("submits whether customers must add: %s", async (label, key) => {
    const onSubmit = vi.fn();

    render(<ProductForm onSubmit={onSubmit} />);
    await fillRequired();
    await save();
    await userEvent.click(screen.getByRole("checkbox", { name: label }));
    await save();

    expect(
      onSubmit.mock.calls.map(([payload]) => payload[key])
    ).toEqual([false, true]);
  });

  it("submits several sizes, each with its own price", async () => {
    const onSubmit = vi.fn();
    render(<ProductForm onSubmit={onSubmit} />);
    await fillRequired();
    await userEvent.type(screen.getByLabelText("Size"), "10 in");
    await userEvent.click(
      screen.getByRole("button", { name: "Add another size" })
    );
    await save();
    expect(screen.getByText("Size is required.")).toBeInTheDocument();
    expect(screen.getByText("Valid price is required.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.type(screen.getAllByLabelText("Size")[1], "10 IN");
    await userEvent.type(screen.getAllByLabelText("Price")[1], "5");
    await save();
    expect(screen.getByText("This size is already listed.")).toBeInTheDocument();

    await userEvent.clear(screen.getAllByLabelText("Size")[1]);
    await userEvent.type(screen.getAllByLabelText("Size")[1], "8 in");
    await save();
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({
        sizes: [
          { size: "10 in", price: 9.99 },
          { size: "8 in", price: 5 },
        ],
      })
    );

    await userEvent.click(screen.getByRole("button", { name: "Remove size 2" }));
    await save();
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({ sizes: [{ size: "10 in", price: 9.99 }] })
    );
  });

  it("lets a single size be cleared", async () => {
    const onSubmit = vi.fn();

    render(
      <ProductForm
        onSubmit={onSubmit}
        initialValues={{ name: "Widget", sizes: [{ size: "8 in", price: 9.99 }] }}
      />
    );
    await userEvent.clear(screen.getByLabelText("Size"));
    await userEvent.click(screen.getByRole("button", { name: "Save product" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ sizes: [{ size: "", price: 9.99 }] })
    );
  });

  it("hands over newly picked photos for uploading", async () => {
    const onSubmit = vi.fn();

    render(<ProductForm onSubmit={onSubmit} />);
    await fillRequired();
    await userEvent.upload(screen.getByLabelText("Choose photos"), [
      await testPhoto("a.png"),
      await testPhoto("b.png"),
    ]);
    await screen.findByText("2 photos");
    expect(mainTile()).toBe(1);
    await save();

    const { photos } = onSubmit.mock.calls[0][0];
    expect(photos.mainProductImgIdx).toBe(0);
    expect(photos.items.map((photo: Blob) => photo.type)).toEqual([
      "image/jpeg",
      "image/jpeg",
    ]);
  });

  it("keeps existing photo links when they aren't changed", async () => {
    const onSubmit = vi.fn();

    render(
      <ProductForm
        onSubmit={onSubmit}
        initialValues={{
          name: "Widget",
          sizes: [{ size: "", price: 9.99 }],
          photos: storedPhotos("a.jpg"),
        }}
      />
    );
    await save();

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        photos: { items: [`${STORED}a.jpg`], mainProductImgIdx: 0 },
      })
    );
  });

  it("stars another main photo without moving it", async () => {
    const onSubmit = vi.fn();

    render(
      <ProductForm
        onSubmit={onSubmit}
        initialValues={{
          name: "Widget",
          sizes: [{ size: "", price: 9.99 }],
          photos: storedPhotos("a.jpg", "b.jpg", "c.jpg"),
        }}
      />
    );
    expect(screen.queryByRole("button", { name: /^move/i })).toBeNull();
    await userEvent.click(
      screen.getByRole("button", { name: "Make photo 3 the main photo" })
    );
    expect(mainTile()).toBe(3);
    await save();

    expect(onSubmit.mock.calls[0][0].photos).toEqual({
      items: ["a.jpg", "b.jpg", "c.jpg"].map((name) => `${STORED}${name}`),
      mainProductImgIdx: 2,
    });
  });

  it("removes the main photo, and can undo it", async () => {
    render(
      <ProductForm
        onSubmit={vi.fn()}
        initialValues={{ photos: storedPhotos("a.jpg", "b.jpg") }}
      />
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Make photo 2 the main photo" })
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Remove photo 2" })
    );
    expect(screen.getByText("1 photo")).toBeInTheDocument();
    expect(mainTile()).toBe(1);

    await userEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByText("2 photos")).toBeInTheDocument();
    expect(mainTile()).toBe(2);
  });

  it("sends no photos when the last one is removed", async () => {
    const onSubmit = vi.fn();

    render(
      <ProductForm
        onSubmit={onSubmit}
        initialValues={{
          name: "Widget",
          sizes: [{ size: "", price: 9.99 }],
          photos: storedPhotos("a.jpg"),
        }}
      />
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Remove photo 1" })
    );
    await save();

    expect(onSubmit.mock.calls[0][0].photos).toEqual({ items: [], mainProductImgIdx: -1 });
  });

  it("has no limit on the number of photos", async () => {
    render(
      <ProductForm
        onSubmit={vi.fn()}
        initialValues={{
          photos: storedPhotos(..."12345678".split("").map((n) => `${n}.jpg`)),
        }}
      />
    );
    await userEvent.upload(screen.getByLabelText("Choose photos"), [
      await testPhoto("9.png"),
      await testPhoto("10.png"),
    ]);

    expect(await screen.findByText("10 photos")).toBeInTheDocument();
    expect(screen.queryByText(/You can add up to/)).toBeNull();
    expect(screen.getByRole("button", { name: /Add photos/ })).toBeEnabled();
  });

  it("shows an error and keeps the form filled in when saving fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onSubmit = vi.fn().mockRejectedValueOnce(new Error("db down"));

    render(<ProductForm onSubmit={onSubmit} />);

    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Save product" }));

    expect(
      await screen.findByText(
        "Sorry, the product couldn't be saved. Please try again in a moment."
      )
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Product name")).toHaveValue("Widget");
    expect(screen.getByRole("button", { name: "Save product" })).toBeEnabled();
  });

  it("clears the error when saving again succeeds", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const onSubmit = vi
      .fn()
      .mockRejectedValueOnce(new Error("db down"))
      .mockResolvedValueOnce(undefined);

    render(<ProductForm onSubmit={onSubmit} />);

    await fillRequired();
    const save = screen.getByRole("button", { name: "Save product" });
    await userEvent.click(save);
    await screen.findByText(/couldn't be saved/);

    await userEvent.click(save);

    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(/couldn't be saved/)).not.toBeInTheDocument();
  });

  it("calls onCancel", async () => {
    const onCancel = vi.fn();

    render(<ProductForm onSubmit={vi.fn()} onCancel={onCancel} />);

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalled();
  });
});
