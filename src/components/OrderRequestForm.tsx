import { useState, type FormEvent } from "react";
import { Link as RouterLink } from "react-router-dom";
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
import { itemKey } from "../lib/cart";
import {
  MAX_NOTE_LENGTH,
  NO_AVAILABLE_ITEMS,
  orderNote,
  photoCount,
  submitOrderRequest,
  unitRequests,
} from "../lib/orderRequests";
import { ItemRequest, OrderCustomer, SubmittedOrderRequest } from "../types";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

interface OrderRequestFormProps {
  onSent: (order: SubmittedOrderRequest) => void;
  onUnavailable: () => void;
}

type Errors = Partial<Record<"name" | "email" | "note", string>>;

function validate(customer: OrderCustomer, note: string): Errors {
  const errors: Errors = {};
  if (!customer.name.trim()) errors.name = "Please enter your name";
  if (!customer.email.trim()) errors.email = "Please enter your email";
  else if (!EMAIL_PATTERN.test(customer.email.trim()))
    errors.email = "Please enter a valid email";
  if (note.length > MAX_NOTE_LENGTH)
    errors.note = `Your note and what you wrote for each item are ${note.length - MAX_NOTE_LENGTH} characters too long together. Please shorten them.`;
  return errors;
}

function RequestSummary(props: { request: ItemRequest }) {
  const { request } = props;
  const { photos, text } = request;

  return (
    <Box sx={{ minWidth: 0 }}>
      {photos.length > 0 && (
        <Typography variant="caption" component="p" color="text.secondary">
          {photoCount(photos.length)} uploaded
        </Typography>
      )}
      {text.trim() && (
        <Typography
          variant="caption"
          component="p"
          color="text.secondary"
          sx={{ display: "flex" }}
        >
          “
          <Typography component="span" variant="inherit" noWrap>
            {text.trim()}
          </Typography>
          ”
        </Typography>
      )}
    </Box>
  );
}

function OrderSummary() {
  const { items, total, draft } = useCart();

  return (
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
            key={itemKey(item)}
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
            <Box sx={{ flexGrow: 1, minWidth: 0 }}>
              <Typography variant="body2">
                {item.quantity} x {item.name}
                {item.size && (
                  <Typography
                    component="span"
                    variant="body2"
                    color="text.secondary"
                  >
                    {" "}
                    ({item.size})
                  </Typography>
                )}
              </Typography>
              {unitRequests(item, draft).map((request, i, units) => (
                <Stack key={i} direction="row" spacing={0.75}>
                  {units.length > 1 && (
                    <Typography variant="caption" sx={{ fontWeight: 600 }}>
                      #{i + 1}
                    </Typography>
                  )}
                  <RequestSummary request={request} />
                </Stack>
              ))}
            </Box>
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
  );
}

export default function OrderRequestForm(props: OrderRequestFormProps) {
  const { onSent, onUnavailable } = props;
  const { items, draft, setDraft } = useCart();
  const { customer } = draft;
  const [errors, setErrors] = useState<Errors>({});
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const field =
    (key: keyof OrderCustomer) =>
    (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      const { value } = event.target;
      setDraft((prev) => ({
        ...prev,
        customer: { ...prev.customer, [key]: value },
      }));
    };

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const note = orderNote(items, draft);
    const found = validate(customer, note);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSending(true);
    setSendError(null);
    try {
      onSent(await submitOrderRequest({ ...customer, note }, items));
    } catch (err) {
      console.error("Failed to send order request:", err);
      if ((err as { message?: string }).message?.includes(NO_AVAILABLE_ITEMS)) {
        onUnavailable();
        return;
      }
      setSendError(
        "Sorry, your request couldn't be sent. Please try again in a moment.",
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <Stack component="form" noValidate onSubmit={handleSubmit} spacing={3}>
      <Box>
        <Button
          component={RouterLink}
          to="/order"
          disabled={sending}
          startIcon={<ChevronLeftIcon />}
          sx={{
            ml: -0.75,
            mb: 1,
            fontWeight: 600,
            letterSpacing: 0,
            textTransform: "none",
          }}
        >
          Back
        </Button>
        <Typography variant="h2" component="h1">
          Send order request
        </Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          Send your order to Emma and she'll get in touch to arrange making your
          items, payment and pickup.
        </Typography>
      </Box>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { md: "minmax(0, 1fr) 340px" },
          alignItems: "start",
          gap: { xs: 3, md: 5 },
        }}
      >
        <Box sx={{ order: { md: 1 }, minWidth: 0 }}>
          <OrderSummary />
        </Box>
        <Stack spacing={2}>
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
            error={!!errors.note}
            helperText={errors.note}
            placeholder="Anything else Emma should know"
            slotProps={{ htmlInput: { maxLength: MAX_NOTE_LENGTH } }}
          />
          {sendError && <Alert severity="error">{sendError}</Alert>}
          <Button
            type="submit"
            variant="contained"
            size="large"
            fullWidth
            disabled={sending}
            startIcon={
              sending ? (
                <CircularProgress size={16} color="inherit" />
              ) : undefined
            }
          >
            {sending ? "Sending…" : "Send request"}
          </Button>
        </Stack>
      </Box>
    </Stack>
  );
}
