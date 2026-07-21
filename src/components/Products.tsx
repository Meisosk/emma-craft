import { useMemo } from "react";
import { Alert } from "@mui/material";
import { useProducts } from "../hooks/useProducts";
import { useAuth } from "../hooks/useAuth";
import { ItemGrid } from "sosk-ui-lib";
import { Product } from "../types";
import ProductCard from "./ProductCard";
import ProductForm from "./ProductForm";

export interface ProductsViewProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  isAdmin: boolean;
  add: (
    payload: Omit<Product, "id" | "createdAt" | "updatedAt">
  ) => Promise<void>;
  edit: (id: string, updates: Partial<Product>) => Promise<void>;
  remove: (id: string) => Promise<void>;
}

export function ProductsView({
  products,
  loading,
  error,
  isAdmin,
  add,
  edit,
  remove,
}: ProductsViewProps) {
  const existingTags = useMemo(
    () => Array.from(new Set(products.flatMap((p) => p.tags))).sort(),
    [products]
  );

  if (error) return <Alert severity="error">{error}</Alert>;

  return (
    <ItemGrid<Product>
      items={products}
      loading={loading}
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

export function Products() {
  const { products, loading, error, add, edit, remove } = useProducts();
  const { effectiveUser } = useAuth();

  return (
    <ProductsView
      products={products}
      loading={loading}
      error={error}
      isAdmin={!!effectiveUser}
      add={add}
      edit={edit}
      remove={remove}
    />
  );
}
