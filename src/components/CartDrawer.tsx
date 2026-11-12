import { useId, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  Link,
  Stack,
  Typography,
} from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import CloseIcon from "@mui/icons-material/Close";
import DeleteOutlinedIcon from "@mui/icons-material/DeleteOutlined";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import CheckCircleOutlineIcon from "@mui/icons-material/CheckCircleOutlineOutlined";
import { useCart } from "../hooks/useCart";
import { ConfirmDialog, QuantityPicker } from "sosk-ui-lib";
import { CartItem, OrderCustomer, SubmittedOrderRequest } from "../types";
import { MAX_QUANTITY } from "../lib/cart";
import { PRODUCTS_SECTION_ID } from "../pages/WelcomePage";
import OrderRequestForm from "./OrderRequestForm";
import { useTrackEvent } from "../hooks/useTrackEvent";
import { ORDER_REQUEST_STARTED_EVENT } from "../lib/analytics";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

type Step = "cart" | "details" | "sent";

type SentSummary = {
  name: string;
  email: string;
  missingCount: number;
};

const EMPTY_CUSTOMER: OrderCustomer = { name: "", email: "", phone: "", note: "" };

const TITLES: Record<Step, string> = {
  cart: "Your cart",
  details: "Send order request",
  sent: "Request sent",
};

export default function CartDrawer({ open, onClose }: CartDrawerProps) {
  const { items, count, total, setQuantity, remove, clear, refresh } = useCart();
  const trackEvent = useTrackEvent();
  const [pendingRemoval, setPendingRemoval] = useState<CartItem | null>(null);
  const [step, setStep] = useState<Step>("cart");
  const [customer, setCustomer] = useState<OrderCustomer>(EMPTY_CUSTOMER);
  const [sent, setSent] = useState<SentSummary | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const cartTitleId = useId();

  function handleClose() {
    onClose();
    setNotice(null);
    setStep("cart");
  }

  function handleUnavailable() {
    setNotice(
      "The items in your cart are no longer available, so your request wasn't sent."
    );
    setStep("cart");
    void refresh();
  }

  function handleProceed() {
    setStep("details");
    trackEvent(ORDER_REQUEST_STARTED_EVENT, "/cart", {
      itemCount: count,
      total,
    });
  }

  function handleSent(order: SubmittedOrderRequest) {
    setSent({
      name: customer.name.trim(),
      email: customer.email.trim(),
      missingCount: items.length - order.items.length,
    });
    clear();
    setCustomer(EMPTY_CUSTOMER);
    setStep("sent");
  }

  return (
    <>
      <Drawer
        anchor="right"
        open={open}
        onClose={handleClose}
        slotProps={{
          paper: {
            "aria-labelledby": cartTitleId,
            sx: { width: { xs: "100%", sm: 420 } },
          },
        }}
      >
        <Stack sx={{ height: "100%" }}>
          <Stack
            direction="row"
            sx={{
              alignItems: "center",
              justifyContent: "space-between",
              px: 3,
              py: 2,
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            <Typography
              id={cartTitleId}
              variant="h6"
              component="h2"
              sx={{ fontWeight: 700 }}
            >
              {TITLES[step]}
            </Typography>
            <IconButton aria-label="Close cart" onClick={handleClose} edge="end">
              <CloseIcon />
            </IconButton>
          </Stack>

          {notice && step === "cart" && (
            <Alert
              severity="warning"
              onClose={() => setNotice(null)}
              sx={{ mx: 3, mt: 2 }}
            >
              {notice}
            </Alert>
          )}

          {step === "sent" && sent ? (
            <Stack
              spacing={1.5}
              sx={{
                flexGrow: 1,
                alignItems: "center",
                justifyContent: "center",
                p: 3,
                textAlign: "center",
              }}
            >
              <CheckCircleOutlineIcon
                sx={{ fontSize: 56, color: "success.main" }}
              />
              <Typography variant="h6">Thanks, {sent.name}!</Typography>
              <Typography color="text.secondary">
                Your order request is on its way to Emma. She'll be in touch at{" "}
                <strong>{sent.email}</strong> to arrange payment and pickup.
              </Typography>
              {sent.missingCount > 0 && (
                <Typography color="text.secondary">
                  {sent.missingCount === 1
                    ? "One item is no longer available, so it wasn't included."
                    : `${sent.missingCount} items are no longer available, so they weren't included.`}
                </Typography>
              )}
              <Button
                component={RouterLink}
                to={`/#${PRODUCTS_SECTION_ID}`}
                onClick={handleClose}
                variant="outlined"
                sx={{ mt: 1, borderRadius: 999, textTransform: "none" }}
              >
                Continue shopping
              </Button>
            </Stack>
          ) : items.length === 0 ? (
            <Stack
              spacing={1}
              sx={{
                flexGrow: 1,
                alignItems: "center",
                justifyContent: "center",
                p: 3,
                textAlign: "center",
              }}
            >
              <ShoppingCartOutlinedIcon
                sx={{ fontSize: 48, color: "text.disabled" }}
              />
              <Typography variant="h6">Your cart is empty</Typography>
              <Typography color="text.secondary">
                Add something you love from the shop.
              </Typography>
              <Button
                component={RouterLink}
                to={`/#${PRODUCTS_SECTION_ID}`}
                onClick={onClose}
                variant="outlined"
                sx={{ mt: 1, borderRadius: 999, textTransform: "none" }}
              >
                Browse products
              </Button>
            </Stack>
          ) : step === "details" ? (
            <OrderRequestForm
              customer={customer}
              onChange={setCustomer}
              onBack={() => setStep("cart")}
              onSent={handleSent}
              onUnavailable={handleUnavailable}
            />
          ) : (
            <>
              <Stack
                component="ul"
                divider={<Divider component="li" aria-hidden />}
                sx={{ flexGrow: 1, overflowY: "auto", listStyle: "none", m: 0, px: 3 }}
              >
                {items.map((item) => (
                  <Stack
                    component="li"
                    key={item.productId}
                    direction="row"
                    spacing={2}
                    sx={{ py: 2 }}
                  >
                    {item.image ? (
                      <Box
                        component="img"
                        src={item.image}
                        alt=""
                        sx={{
                          width: 72,
                          height: 72,
                          objectFit: "cover",
                          borderRadius: 2,
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <Box
                        sx={{
                          width: 72,
                          height: 72,
                          borderRadius: 2,
                          bgcolor: "grey.100",
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <Stack spacing={0.5} sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Link
                        component={RouterLink}
                        to={`/products/${item.productId}`}
                        onClick={onClose}
                        color="inherit"
                        underline="hover"
                        sx={{ fontWeight: 600 }}
                      >
                        {item.name}
                      </Link>
                      {item.size && (
                        <Typography variant="body2" color="text.secondary">
                          Size: {item.size}
                        </Typography>
                      )}
                      <Typography variant="body2" color="text.secondary">
                        ${item.price.toFixed(2)} each
                      </Typography>
                      <Box sx={{ pt: 0.5 }}>
                        <QuantityPicker
                          size="small"
                          max={MAX_QUANTITY}
                          label={`${item.name} quantity`}
                          value={item.quantity}
                          onChange={(quantity) =>
                            setQuantity(item.productId, quantity)
                          }
                        />
                      </Box>
                    </Stack>
                    <Stack
                      sx={{
                        alignItems: "flex-end",
                        justifyContent: "space-between",
                      }}
                    >
                      <Typography sx={{ fontWeight: 600 }}>
                        ${(item.price * item.quantity).toFixed(2)}
                      </Typography>
                      <IconButton
                        size="small"
                        edge="end"
                        aria-label={`Remove ${item.name}`}
                        onClick={() => setPendingRemoval(item)}
                      >
                        <DeleteOutlinedIcon fontSize="small" />
                      </IconButton>
                    </Stack>
                  </Stack>
                ))}
              </Stack>
              <Stack
                spacing={2}
                sx={{ px: 3, py: 2, borderTop: 1, borderColor: "divider" }}
              >
                <Stack direction="row" sx={{ justifyContent: "space-between" }}>
                  <Typography variant="h6">Total</Typography>
                  <Typography
                    variant="h6"
                    data-testid="cart-total"
                    sx={{ fontWeight: 700 }}
                  >
                    ${total.toFixed(2)}
                  </Typography>
                </Stack>
                <Button
                  variant="contained"
                  size="large"
                  onClick={handleProceed}
                  sx={{ borderRadius: 999, textTransform: "none" }}
                >
                  Proceed to order request
                </Button>
              </Stack>
            </>
          )}
        </Stack>
      </Drawer>

      <ConfirmDialog
        open={!!pendingRemoval}
        onClose={() => setPendingRemoval(null)}
        onConfirm={() => {
          if (pendingRemoval) remove(pendingRemoval.productId);
        }}
        title="Remove item"
        message={
          <>
            Remove <strong>{pendingRemoval?.name}</strong> from your cart?
          </>
        }
        confirmLabel="Remove"
      />
    </>
  );
}
