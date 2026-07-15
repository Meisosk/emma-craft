import { useMemo } from "react";
import { CircularProgress, Alert } from "@mui/material";
import { useProducts } from "../hooks/useProducts";
import { useAuth } from "../contexts/AuthContext";
import { ItemGrid } from "sosk-ui-lib";
import { Product } from "../types";
import ProductCard from "./ProductCard";
import ProductForm from "./ProductForm";

export function Products() {
  const { products, loading, error, add, edit, remove } = useProducts();
  const { effectiveUser } = useAuth();
  const isAdmin = !!effectiveUser;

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
      renderItem={(product) => (
        <ProductCard
          product={product}
          existingTags={existingTags}
          onEdit={edit}
          onDelete={remove}
        />
      )}
      {...(isAdmin && {
        onAddNewItem: async (payload: Record<string, unknown>) => {
          await add(payload as Omit<Product, "id" | "createdAt" | "updatedAt">);
        },
        addNewItemForm: ({
          onSubmit,
          onCancel,
        }: {
          onSubmit: (payload: Record<string, unknown>) => void | Promise<void>;
          onCancel: () => void;
        }) => (
          <ProductForm
            existingTags={existingTags}
            onSubmit={onSubmit}
            onCancel={onCancel}
          />
        ),
      })}
      addNewItemLabel="Add New Product"
    />
  );
}
