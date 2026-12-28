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
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import { useCart } from "../hooks/useCart";
import { QuantityPicker, StatusPanel } from "sosk-ui-lib";
import { CartItem } from "../types";
import { itemKey, itemLabel, MAX_QUANTITY } from "../lib/cart";
import { PRODUCTS_SECTION_ID } from "../lib/constants";
import RemoveFromCartDialog from "./RemoveFromCartDialog";
import { useTrackEvent } from "../hooks/useTrackEvent";
import { ORDER_REQUEST_STARTED_EVENT } from "../lib/analytics";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

export default function CartDrawer(props: CartDrawerProps) {
  const { open, onClose } = props;
  const { items, count, total, setQuantity, remove, notice, setNotice } =
    useCart();
  const trackEvent = useTrackEvent();
  const [pendingRemoval, setPendingRemoval] = useState<CartItem | null>(null);
  const [removalOpen, setRemovalOpen] = useState(false);
  const cartTitleId = useId();

  function handleClose() {
    onClose();
    setNotice(null);
  }

  function handleProceed() {
    handleClose();
    trackEvent(ORDER_REQUEST_STARTED_EVENT, "/cart", {
      itemCount: count,
      total,
    });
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
            sx: { width: { xs: "100%", sm: 440 } },
          },
        }}
      >
        <Stack sx={{ height: "100%" }}>
          <Stack
            direction="row"
            sx={{
              alignItems: "center",
              justifyContent: "space-between",
              px: 2.5,
              py: 1.5,
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            <Typography id={cartTitleId} variant="h4" component="h2">
              Your cart
            </Typography>
            <IconButton aria-label="Close cart" onClick={handleClose} edge="end">
              <CloseIcon />
            </IconButton>
          </Stack>

          {notice && (
            <Alert
              severity="warning"
              onClose={() => setNotice(null)}
              sx={{ mx: 2.5, mt: 2 }}
            >
              {notice}
            </Alert>
          )}

          {items.length === 0 ? (
            <StatusPanel
              icon={<ShoppingCartOutlinedIcon sx={{ fontSize: 30 }} />}
              title="Your cart is empty"
              titleVariant="h4"
              iconBackground="background.tint"
              sx={{ flexGrow: 1 }}
              actions={
                <Button
                  component={RouterLink}
                  to={`/#${PRODUCTS_SECTION_ID}`}
                  onClick={onClose}
                  variant="outlined"
                  size="large"
                >
                  Browse products
                </Button>
              }
            >
              <Typography color="text.secondary">
                Add something you love from the shop.
              </Typography>
            </StatusPanel>
          ) : (
            <>
              <Stack
                component="ul"
                divider={<Divider component="li" aria-hidden />}
                sx={{
                  flexGrow: 1,
                  overflowY: "auto",
                  listStyle: "none",
                  m: 0,
                  px: 2.5,
                }}
              >
                {items.map((item) => (
                  <Stack
                    component="li"
                    key={itemKey(item)}
                    direction="row"
                    spacing={1.75}
                    sx={{ py: 2 }}
                  >
                    {item.image ? (
                      <Box
                        component="img"
                        src={item.image}
                        alt=""
                        sx={{
                          width: 76,
                          height: 76,
                          objectFit: "cover",
                          borderRadius: 1,
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <Box
                        sx={{
                          width: 76,
                          height: 76,
                          borderRadius: 1,
                          bgcolor: "background.tint",
                          flexShrink: 0,
                        }}
                      />
                    )}
                    <Stack spacing={0.25} sx={{ flexGrow: 1, minWidth: 0 }}>
                      <Stack
                        direction="row"
                        spacing={1.25}
                        sx={{ justifyContent: "space-between" }}
                      >
                        <Link
                          component={RouterLink}
                          to={`/products/${item.productId}`}
                          onClick={onClose}
                          color="inherit"
                          underline="hover"
                          sx={{ fontWeight: 600, lineHeight: 1.3 }}
                        >
                          {item.name}
                        </Link>
                        <Typography sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                          ${(item.price * item.quantity).toFixed(2)}
                        </Typography>
                      </Stack>
                      <Typography variant="body2" color="text.secondary">
                        {item.size && `${item.size} · `}${item.price.toFixed(2)}{" "}
                        each
                      </Typography>
                      <Stack
                        direction="row"
                        sx={{
                          alignItems: "center",
                          justifyContent: "space-between",
                          pt: 1,
                        }}
                      >
                        <QuantityPicker
                          size="small"
                          shape="rounded"
                          max={MAX_QUANTITY}
                          label={`${itemLabel(item)} quantity`}
                          value={item.quantity}
                          onChange={(quantity) =>
                            setQuantity(itemKey(item), quantity)
                          }
                          sx={{
                            borderColor: "inputBorder",
                            bgcolor: "background.surface",
                          }}
                        />
                        <Button
                          size="small"
                          color="inherit"
                          aria-label={`Remove ${itemLabel(item)}`}
                          onClick={() => {
                            setPendingRemoval(item);
                            setRemovalOpen(true);
                          }}
                          sx={{
                            color: "text.secondary",
                            fontWeight: 400,
                            letterSpacing: 0,
                            textDecoration: "underline",
                            textTransform: "none",
                            textUnderlineOffset: 3,
                            "&:hover": { textDecoration: "underline" },
                          }}
                        >
                          Remove
                        </Button>
                      </Stack>
                    </Stack>
                  </Stack>
                ))}
              </Stack>
              <Stack
                spacing={1.5}
                sx={{
                  px: 2.5,
                  py: 2,
                  borderTop: 1,
                  borderColor: "divider",
                  bgcolor: "background.surface",
                }}
              >
                <Stack
                  direction="row"
                  sx={{ alignItems: "baseline", justifyContent: "space-between" }}
                >
                  <Typography variant="h6" component="span">
                    Total
                  </Typography>
                  <Typography
                    variant="h6"
                    component="span"
                    data-testid="cart-total"
                    sx={{ fontWeight: 700 }}
                  >
                    ${total.toFixed(2)}
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  No payment online. Emma will contact you to arrange payment
                  and pickup.
                </Typography>
                <Button
                  component={RouterLink}
                  to="/order"
                  variant="contained"
                  size="large"
                  fullWidth
                  onClick={handleProceed}
                >
                  Proceed to order request
                </Button>
              </Stack>
            </>
          )}
        </Stack>
      </Drawer>

      <RemoveFromCartDialog
        open={removalOpen}
        item={pendingRemoval}
        onClose={() => setRemovalOpen(false)}
        onRemove={() => {
          if (pendingRemoval) remove(itemKey(pendingRemoval));
          setRemovalOpen(false);
        }}
      />
    </>
  );
}
