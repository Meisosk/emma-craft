import { Chip, Stack } from "@mui/material";
import { MediaCard } from "sosk-ui-lib";
import { Product } from "../types";

export default function ProductCard({ product }: { product: Product }) {
  return (
    <MediaCard
      image={product.image}
      imageAlt={product.name}
      title={product.name}
      description={product.description}
      highlight={`$${product.price.toFixed(2)}`}
      footer={
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
          {product.tags.map((tag) => (
            <Chip
              key={tag}
              label={tag}
              size="small"
              color="secondary"
              variant="outlined"
            />
          ))}
        </Stack>
      }
    />
  );
}
