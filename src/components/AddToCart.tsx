import { useEffect, useState } from "react";
import { Button, Stack } from "@mui/material";
import AddShoppingCartIcon from "@mui/icons-material/AddShoppingCart";
import CheckIcon from "@mui/icons-material/Check";
import { useCart } from "../hooks/useCart";
import { QuantityPicker } from "sosk-ui-lib";
import { Product } from "../types";
import { MAX_QUANTITY } from "../lib/cart";
import { ADD_TO_CART_EVENT } from "../lib/analytics";
import { useTrackEvent } from "../hooks/useTrackEvent";

export default function AddToCart({ product }: { product: Product }) {
  const { add } = useCart();
  const trackEvent = useTrackEvent();
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(false), 2000);
    return () => clearTimeout(timer);
  }, [added]);

  function handleAdd() {
    add(product, quantity);
    trackEvent(ADD_TO_CART_EVENT, "/products", {
      productId: product.id,
      name: product.name,
      quantity,
    });
    setQuantity(1);
    setAdded(true);
  }

  return (
    <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
      <QuantityPicker
        value={quantity}
        onChange={setQuantity}
        max={MAX_QUANTITY}
      />
      <Button
        variant="contained"
        size="large"
        startIcon={added ? <CheckIcon /> : <AddShoppingCartIcon />}
        onClick={handleAdd}
        sx={{ borderRadius: 999, textTransform: "none", px: 3 }}
      >
        {added ? "Added" : "Add to Cart"}
      </Button>
    </Stack>
  );
}
