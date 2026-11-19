import { useState, type FormEvent } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Stack,
  Typography,
} from "@mui/material";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import { TextField } from "sosk-ui-lib";
import { useCart } from "../hooks/useCart";
import { NO_AVAILABLE_ITEMS, submitOrderRequest } from "../lib/orderRequests";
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

export default function OrderRequestForm(props: OrderRequestFormProps) {
  const { customer, onChange, onBack, onSent, onUnavailable } = props;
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
      onSent(await submitOrderRequest(customer, items));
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
      sx={{ flexGrow: 1, minHeight: 0 }}
    >
      <Stack spacing={2} sx={{ flexGrow: 1, overflowY: "auto", px: 2.5, py: 2 }}>
        <Button
          onClick={onBack}
          disabled={sending}
          startIcon={<ChevronLeftIcon />}
          sx={{
            alignSelf: "flex-start",
            ml: -0.75,
            fontWeight: 600,
            letterSpacing: 0,
            textTransform: "none",
          }}
        >
          Back to cart
        </Button>
        <Stack
          spacing={1}
          sx={{
            px: 1.75,
            py: 1.5,
            border: 1,
            borderColor: "divider",
            borderRadius: 1,
            bgcolor: "background.surface",
          }}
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
                      width: 44,
                      height: 44,
                      objectFit: "cover",
                      borderRadius: 1,
                      flexShrink: 0,
                    }}
                  />
                ) : (
                  <Box
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: 1,
                      bgcolor: "background.tint",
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
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  ${(item.price * item.quantity).toFixed(2)}
                </Typography>
              </Stack>
            ))}
          </Stack>
          <Stack
            direction="row"
            sx={{
              alignItems: "baseline",
              justifyContent: "space-between",
              pt: 1,
              borderTop: 1,
              borderColor: "divider",
            }}
          >
            <Typography sx={{ fontWeight: 700 }}>Total</Typography>
            <Typography sx={{ fontWeight: 700 }}>${total.toFixed(2)}</Typography>
          </Stack>
        </Stack>
        <Typography variant="body2" color="text.secondary">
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
          placeholder="Names, colours, dates, anything Emma should know"
          slotProps={{ htmlInput: { maxLength: 2000 } }}
        />
        {sendError && <Alert severity="error">{sendError}</Alert>}
      </Stack>
      <Box
        sx={{
          px: 2.5,
          py: 2,
          borderTop: 1,
          borderColor: "divider",
          bgcolor: "background.surface",
        }}
      >
        <Button
          type="submit"
          variant="contained"
          size="large"
          fullWidth
          disabled={sending}
          startIcon={
            sending ? <CircularProgress size={16} color="inherit" /> : undefined
          }
        >
          {sending ? "Sending…" : "Send request"}
        </Button>
      </Box>
    </Stack>
  );
}
