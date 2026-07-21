import { useMemo, useState } from "react";
import { Alert, Box } from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import { ItemGrid, Autocomplete } from "sosk-ui-lib";
import { useProducts } from "../hooks/useProducts";
import { useAuth } from "../hooks/useAuth";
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

type SortOption =
  | "name-asc"
  | "name-desc"
  | "date-desc"
  | "date-asc"
  | "price-asc"
  | "price-desc";

interface SortOptionItem {
  value: SortOption;
  label: string;
}

const SORT_OPTIONS: SortOptionItem[] = [
  { value: "name-asc", label: "Name (A-Z)" },
  { value: "name-desc", label: "Name (Z-A)" },
  { value: "date-desc", label: "Date Added (Newest)" },
  { value: "date-asc", label: "Date Added (Oldest)" },
  { value: "price-asc", label: "Price (Low to High)" },
  { value: "price-desc", label: "Price (High to Low)" },
];

function sortProducts(products: Product[], sortBy: SortOption): Product[] {
  const sorted = [...products];
  switch (sortBy) {
    case "name-asc":
      return sorted.sort((a, b) => a.name.localeCompare(b.name));
    case "name-desc":
      return sorted.sort((a, b) => b.name.localeCompare(a.name));
    case "date-desc":
      return sorted.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    case "date-asc":
      return sorted.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    case "price-asc":
      return sorted.sort((a, b) => a.price - b.price);
    case "price-desc":
      return sorted.sort((a, b) => b.price - a.price);
  }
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
  const [sortBy, setSortBy] = useState<SortOption>("name-asc");

  const existingTags = useMemo(
    () => Array.from(new Set(products.flatMap((p) => p.tags))).sort(),
    [products]
  );

  const sortedProducts = useMemo(
    () => sortProducts(products, sortBy),
    [products, sortBy]
  );

  const selectedSort =
    SORT_OPTIONS.find((o) => o.value === sortBy) ?? SORT_OPTIONS[0];

  if (error) return <Alert severity="error">{error}</Alert>;

  return (
    <ItemGrid<Product>
      items={sortedProducts}
      loading={loading}
      getItemKey={(product) => product.id}
      header={
        <Box sx={{ display: "flex", justifyContent: "flex-start" }}>
          <Autocomplete<SortOptionItem>
            label="Sort by"
            variant="minimal"
            size="small"
            popupIcon={<KeyboardArrowDownIcon fontSize="small" />}
            options={SORT_OPTIONS}
            value={selectedSort}
            onChange={(newValue) => setSortBy(newValue.value)}
            getOptionLabel={(option) => option.label}
            isOptionEqualToValue={(option, value) =>
              option.value === value.value
            }
          />
        </Box>
      }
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
