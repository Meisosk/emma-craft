import { useState } from "react";
import { Badge, IconButton } from "@mui/material";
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
      <IconButton
        color="inherit"
        aria-label={`Cart, ${count} ${count === 1 ? "item" : "items"}`}
        onClick={openCart}
      >
        <Badge badgeContent={count} color="primary">
          <ShoppingCartOutlinedIcon />
        </Badge>
      </IconButton>
      <CartDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}
