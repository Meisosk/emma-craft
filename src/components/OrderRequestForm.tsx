import { useState, type FormEvent } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import { TextField } from "sosk-ui-lib";
import { useCart } from "../hooks/useCart";
import { NO_AVAILABLE_ITEMS, sendOrderRequest } from "../lib/orderRequests";
import { OrderCustomer, SubmittedOrderRequest } from "../types";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

interface OrderRequestFormProps {
  customer: OrderCustomer;
  onChange: (customer: OrderCustomer) => void;
  onBack: () => void;
  onSent: (order: SubmittedOrderRequest) => void;
  onUnavailable: () => void;
}

type Errors = Partial<Record<"name" | "email", string>>;

function validate(customer: OrderCustomer): Errors {
  const errors: Errors = {};
  if (!customer.name.trim()) errors.name = "Please enter your name";
  if (!customer.email.trim()) errors.email = "Please enter your email";
  else if (!EMAIL_PATTERN.test(customer.email.trim()))
    errors.email = "Please enter a valid email";
  return errors;
}

export default function OrderRequestForm({
  customer,
  onChange,
  onBack,
  onSent,
  onUnavailable,
}: OrderRequestFormProps) {
  const { items, total } = useCart();
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const field =
    (key: keyof OrderCustomer) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange({ ...customer, [key]: event.target.value });

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validate(customer);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSending(true);
    setSendError(null);
    try {
      onSent(await sendOrderRequest(customer, items));
    } catch (err) {
      console.error("Failed to send order request:", err);
      if ((err as { message?: string }).message?.includes(NO_AVAILABLE_ITEMS)) {
        onUnavailable();
        return;
      }
      setSendError(
        "Sorry, your request couldn't be sent. Please try again in a moment."
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <Stack
      component="form"
      noValidate
      onSubmit={handleSubmit}
      spacing={2}
      sx={{ flexGrow: 1, overflowY: "auto", p: 3 }}
    >
      <Typography color="text.secondary">
        Send your cart to Emma and she'll get in touch to arrange making your
        items, payment and pickup.
      </Typography>
      <TextField
        size="small"
        label="Name"
        required
        autoComplete="name"
        value={customer.name}
        onChange={field("name")}
        error={!!errors.name}
        helperText={errors.name}
        slotProps={{ htmlInput: { maxLength: 200 } }}
      />
      <TextField
        size="small"
        label="Email"
        type="email"
        required
        autoComplete="email"
        value={customer.email}
        onChange={field("email")}
        error={!!errors.email}
        helperText={errors.email}
        slotProps={{ htmlInput: { maxLength: 320 } }}
      />
      <TextField
        size="small"
        label="Phone (optional)"
        type="tel"
        autoComplete="tel"
        value={customer.phone}
        onChange={field("phone")}
        slotProps={{ htmlInput: { maxLength: 50 } }}
      />
      <TextField
        size="small"
        label="Note (optional)"
        multiline
        minRows={3}
        value={customer.note}
        onChange={field("note")}
        placeholder="Colours, dates, anything Emma should know"
        slotProps={{ htmlInput: { maxLength: 2000 } }}
      />
      {sendError && <Alert severity="error">{sendError}</Alert>}
      <Stack
        spacing={1}
        sx={{ pt: 2, borderTop: 1, borderColor: "divider" }}
      >
        <Typography sx={{ fontWeight: 600 }}>Your order</Typography>
        <Stack
          component="ul"
          aria-label="Your order"
          spacing={0.75}
          sx={{ listStyle: "none", m: 0, p: 0 }}
        >
          {items.map((item) => (
            <Stack
              component="li"
              key={item.productId}
              direction="row"
              spacing={1.5}
              sx={{ alignItems: "center" }}
            >
              {item.image ? (
                <Box
                  component="img"
                  src={item.image}
                  alt=""
                  sx={{
                    width: 36,
                    height: 36,
                    objectFit: "cover",
                    borderRadius: 1,
                    flexShrink: 0,
                  }}
                />
              ) : (
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: 1,
                    bgcolor: "grey.100",
                    flexShrink: 0,
                  }}
                />
              )}
              <Typography variant="body2" sx={{ flexGrow: 1, minWidth: 0 }}>
                {item.quantity} × {item.name}
                {item.size && (
                  <Typography component="span" variant="body2" color="text.secondary">
                    {" "}
                    ({item.size})
                  </Typography>
                )}
              </Typography>
              <Typography variant="body2">
                ${(item.price * item.quantity).toFixed(2)}
              </Typography>
            </Stack>
          ))}
        </Stack>
        <Stack
          direction="row"
          sx={{ justifyContent: "space-between", alignItems: "center", pt: 1 }}
        >
          <Typography variant="h6">Total</Typography>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>
            ${total.toFixed(2)}
          </Typography>
        </Stack>
      </Stack>
      <Stack direction="row" spacing={2} sx={{ justifyContent: "flex-end" }}>
        <Button
          onClick={onBack}
          disabled={sending}
          sx={{ borderRadius: 999, textTransform: "none" }}
        >
          Back to cart
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={sending}
          startIcon={sending ? <CircularProgress size={16} color="inherit" /> : undefined}
          sx={{ borderRadius: 999, textTransform: "none", px: 3 }}
        >
          {sending ? "Sending…" : "Send request"}
        </Button>
      </Stack>
    </Stack>
  );
}
