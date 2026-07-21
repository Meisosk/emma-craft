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
  ImageField: ({ label }: ImageFieldMockProps) => <div>{label}</div>,
}));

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

  it("calls onCancel", async () => {
    const onCancel = vi.fn();

    render(<ProductForm onSubmit={vi.fn()} onCancel={onCancel} />);

    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onCancel).toHaveBeenCalled();
  });
});
