import { useId, useState } from "react";
import {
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
import { useCart } from "../hooks/useCart";
import { ConfirmDialog, QuantityPicker } from "sosk-ui-lib";
import { CartItem } from "../types";
import { MAX_QUANTITY } from "../lib/cart";
import { PRODUCTS_SECTION_ID } from "../pages/WelcomePage";

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
}

export default function CartDrawer({ open, onClose }: CartDrawerProps) {
  const { items, total, setQuantity, remove } = useCart();
  const [pendingRemoval, setPendingRemoval] = useState<CartItem | null>(null);
  const cartTitleId = useId();

  return (
    <>
      <Drawer
        anchor="right"
        open={open}
        onClose={onClose}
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
              Your cart
            </Typography>
            <IconButton aria-label="Close cart" onClick={onClose} edge="end">
              <CloseIcon />
            </IconButton>
          </Stack>

          {items.length === 0 ? (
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
                direction="row"
                sx={{
                  justifyContent: "space-between",
                  px: 3,
                  py: 2,
                  borderTop: 1,
                  borderColor: "divider",
                }}
              >
                <Typography variant="h6">Total</Typography>
                <Typography
                  variant="h6"
                  data-testid="cart-total"
                  sx={{ fontWeight: 700 }}
                >
                  ${total.toFixed(2)}
                </Typography>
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
