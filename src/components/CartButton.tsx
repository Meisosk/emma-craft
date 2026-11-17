import { useState } from "react";
import { Button } from "@mui/material";
import ShoppingCartOutlinedIcon from "@mui/icons-material/ShoppingCartOutlined";
import { useCart } from "../hooks/useCart";
import CartDrawer from "./CartDrawer";

export default function CartButton() {
  const { count, refresh } = useCart();
  const [open, setOpen] = useState(false);

  function openCart() {
    setOpen(true);
    void refresh();
  }

  return (
    <>
      <Button
        color="inherit"
        aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
        onClick={openCart}
        startIcon={<ShoppingCartOutlinedIcon />}
        sx={{
          minHeight: 44,
          fontSize: "1rem",
          fontWeight: 600,
          letterSpacing: 0,
          textTransform: "none",
          whiteSpace: "nowrap",
        }}
      >
        Cart ({count})
      </Button>
      <CartDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}
