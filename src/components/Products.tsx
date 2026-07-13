import { CircularProgress, Alert } from "@mui/material";
import { useProducts } from "../hooks/useProducts";
import { ItemGrid } from "sosk-ui-lib";
import { Product } from "../types";
import ProductCard from "./ProductCard";

export function Products() {
  const { products, loading, error } = useProducts();

  if (loading) return <CircularProgress />;
  if (error) return <Alert severity="error">{error}</Alert>;

  return (
    <ItemGrid<Product>
      items={products}
      getItemKey={(product) => product.id}
      renderItem={(product) => <ProductCard product={product} />}
    />
  );
}
