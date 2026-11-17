import { useState } from "react";
import { Button, Stack, Typography } from "@mui/material";
import CheckIcon from "@mui/icons-material/Check";
import { QuantityPicker } from "sosk-ui-lib";
import { useAddToCart } from "../hooks/useAddToCart";
import { Product } from "../types";
import { MAX_QUANTITY } from "../lib/cart";

export default function AddToCart(props: { product: Product }) {
  const { product } = props;
  const { added, addToCart } = useAddToCart(product);
  const [quantity, setQuantity] = useState(1);

  function handleAdd() {
    addToCart(quantity);
    setQuantity(1);
  }

  return (
    <Stack
      direction="row"
      spacing={1.5}
      useFlexGap
      sx={{ flexWrap: "wrap", alignItems: "flex-end" }}
    >
      <Stack spacing={0.75}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          Quantity
        </Typography>
        <QuantityPicker
          shape="rounded"
          value={quantity}
          onChange={setQuantity}
          max={MAX_QUANTITY}
          sx={{
            height: 48,
            borderColor: "inputBorder",
            bgcolor: "background.surface",
          }}
        />
      </Stack>
      <Button
        variant="contained"
        size="large"
        startIcon={added ? <CheckIcon /> : undefined}
        onClick={handleAdd}
        sx={{ flex: "1 1 200px" }}
      >
        {added ? "Added" : "Add to Cart"}
      </Button>
    </Stack>
  );
}

export function QuickAddToCart(props: { product: Product }) {
  const { product } = props;
  const { added, addToCart } = useAddToCart(product);
  const label = added ? "Added" : "Add to cart";

  return (
    <Button
      fullWidth
      variant="outlined"
      aria-label={`${label}: ${product.name}`}
      startIcon={added ? <CheckIcon fontSize="small" /> : undefined}
      onClick={() => addToCart(1)}
      sx={{
        minHeight: 44,
        bgcolor: "background.surface",
        fontSize: 13,
        letterSpacing: "0.08em",
        whiteSpace: "nowrap",
      }}
    >
      {label}
    </Button>
  );
}
