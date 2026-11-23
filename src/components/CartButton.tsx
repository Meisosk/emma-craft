import { useState } from "react";
import { Badge, Box, Button } from "@mui/material";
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
        startIcon={
          <Badge
            badgeContent={count}
            color="primary"
            sx={{ "& .MuiBadge-badge": { display: { sm: "none" } } }}
          >
            <ShoppingCartOutlinedIcon />
          </Badge>
        }
        sx={{
          minHeight: 44,
          minWidth: { xs: 44, sm: 64 },
          fontSize: "1rem",
          fontWeight: 600,
          letterSpacing: 0,
          textTransform: "none",
          whiteSpace: "nowrap",
          "& .MuiButton-startIcon": { mr: { xs: 0, sm: 1 } },
        }}
      >
        <Box component="span" sx={{ display: { xs: "none", sm: "inline" } }}>
          Cart ({count})
        </Box>
      </Button>
      <CartDrawer open={open} onClose={() => setOpen(false)} />
    </>
  );
}
