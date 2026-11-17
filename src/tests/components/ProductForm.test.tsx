import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ChangeEvent, ReactNode } from "react";
import ProductForm from "../../components/ProductForm";

type TextFieldMockProps = {
  label: string;
  value?: unknown;
  onChange: (arg: ChangeEvent<HTMLInputElement> | number | undefined) => void;
  price?: boolean;
  error?: boolean;
  helperText?: ReactNode;
} & Record<string, unknown>;

type ImageFieldMockProps = {
  label: string;
  onChange: (value: unknown) => void;
} & Record<string, unknown>;

vi.mock("sosk-ui-lib", () => ({
  TextField: ({
    label,
    value,
    onChange,
    price,
    error,
    helperText,
  }: TextFieldMockProps) => (
    <div>
      <label htmlFor={label}>{label}</label>
      <input
        id={label}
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
  ),
  ImageField: ({ label, onChange }: ImageFieldMockProps) => (
    <div>
      {label}
      <button
        onClick={() =>
          onChange({
            base64: "data:image/jpeg;base64,cGhvdG8=",
            fileName: "photo.jpg",
            fileType: "image/jpeg",
            fileSize: 5,
          })
        }
      >
        Pick photo
      </button>
      <button onClick={() => onChange(null)}>Remove photo</button>
    </div>
  ),
}));

const existingImage = {
  base64: "https://example.supabase.co/storage/v1/object/public/b/old.jpg",
  fileName: "old.jpg",
  fileType: "image/jpeg",
  fileSize: 0,
};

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
        price: 9.99,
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
      expect.objectContaining({ size: "12 × 14 in" })
    );
  });

  it("sends null when the size is cleared", async () => {
    const onSubmit = vi.fn();

    render(
      <ProductForm
        onSubmit={onSubmit}
        initialValues={{ name: "Widget", price: 9.99, size: "8 in" }}
      />
    );
    await userEvent.clear(screen.getByLabelText("Size"));
    await userEvent.click(screen.getByRole("button", { name: "Save product" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ size: null })
    );
  });

  it("hands over a newly picked photo for uploading", async () => {
    const onSubmit = vi.fn();

    render(<ProductForm onSubmit={onSubmit} />);
    await fillRequired();
    await userEvent.click(screen.getByRole("button", { name: "Pick photo" }));
    await userEvent.click(screen.getByRole("button", { name: "Save product" }));

    const payload = onSubmit.mock.calls[0][0];
    expect(payload).not.toHaveProperty("image");
    expect(payload.imageFile).toBeInstanceOf(Blob);
    expect(payload.imageFile.type).toBe("image/jpeg");
    expect(await payload.imageFile.text()).toBe("photo");
  });

  it("keeps the existing photo link when the photo isn't changed", async () => {
    const onSubmit = vi.fn();

    render(
      <ProductForm
        onSubmit={onSubmit}
        initialValues={{ name: "Widget", price: 9.99, image: existingImage }}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Save product" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ image: existingImage.base64 })
    );
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty("imageFile");
  });

  it("sends null when the photo is removed", async () => {
    const onSubmit = vi.fn();

    render(
      <ProductForm
        onSubmit={onSubmit}
        initialValues={{ name: "Widget", price: 9.99, image: existingImage }}
      />
    );
    await userEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    await userEvent.click(screen.getByRole("button", { name: "Save product" }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ image: null })
    );
    expect(onSubmit.mock.calls[0][0]).not.toHaveProperty("imageFile");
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
