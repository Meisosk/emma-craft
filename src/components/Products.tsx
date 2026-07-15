import { useMemo } from "react";
import { CircularProgress, Alert } from "@mui/material";
import { useProducts } from "../hooks/useProducts";
import { ItemGrid } from "sosk-ui-lib";
import { Product } from "../types";
import ProductCard from "./ProductCard";
import ProductForm from "./ProductForm";

export function Products() {
  const { products, loading, error, add } = useProducts();

  const existingTags = useMemo(
    () => Array.from(new Set(products.flatMap((p) => p.tags))).sort(),
    [products]
  );

  if (loading) return <CircularProgress />;
  if (error) return <Alert severity="error">{error}</Alert>;

  return (
    <ItemGrid<Product>
      items={products}
      getItemKey={(product) => product.id}
      renderItem={(product) => <ProductCard product={product} />}
      onAddNewItem={async (payload) => {
        await add(payload as Omit<Product, "id" | "createdAt" | "updatedAt">);
      }}
      addNewItemForm={({ onSubmit, onCancel }) => (
        <ProductForm
          existingTags={existingTags}
          onSubmit={onSubmit}
          onCancel={onCancel}
        />
      )}
      addNewItemLabel="Add New Product"
    />
  );
}
