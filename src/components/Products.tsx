import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  ListItemIcon,
  ListSubheader,
  Menu,
  MenuItem,
  Stack,
  Typography,
} from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SearchIcon from "@mui/icons-material/Search";
import CheckIcon from "@mui/icons-material/Check";
import TuneIcon from "@mui/icons-material/Tune";
import { ItemGrid, MediaCardSkeleton, StatusPanel } from "sosk-ui-lib";
import type { ProductsState } from "../hooks/useProducts";
import { useAuth } from "../hooks/useAuth";
import { useShopSearch } from "../hooks/useShopSearch";
import { Product, ProductInput } from "../types";
import ProductCard from "./ProductCard";
import ProductForm from "./ProductForm";
import { useTrackEvent } from "../hooks/useTrackEvent";
import { TAG_FILTER_EVENT } from "../lib/analytics";
import { PRODUCT_GRID } from "../lib/constants";
import { lowestPrice } from "../lib/utils";

export interface ProductsViewProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  isAdmin: boolean;
  add: (payload: ProductInput) => Promise<void>;
  edit: (id: string, updates: Partial<ProductInput>) => Promise<void>;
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

const toolbarButtonSx = {
  minHeight: 40,
  textTransform: "none",
  letterSpacing: 0,
  fontWeight: 600,
  borderColor: "inputBorder",
  color: "text.primary",
  bgcolor: "background.surface",
  whiteSpace: "nowrap",
  "&:hover": { borderColor: "text.primary", bgcolor: "background.surface" },
} as const;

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
      return sorted.sort((a, b) => lowestPrice(a.sizes) - lowestPrice(b.sizes));
    case "price-desc":
      return sorted.sort((a, b) => lowestPrice(b.sizes) - lowestPrice(a.sizes));
  }
}

function filterProducts(
  products: Product[],
  search: string,
  selectedTags: string[]
): Product[] {
  const query = search.trim().toLowerCase();
  return products.filter(
    (p) =>
      (!query ||
        p.name.toLowerCase().includes(query) ||
        p.description?.toLowerCase().includes(query)) &&
      (selectedTags.length === 0 ||
        p.tags.some((tag) => selectedTags.includes(tag)))
  );
}

export function ProductsView(props: ProductsViewProps) {
  const { products, loading, error, isAdmin, add, edit, remove } = props;
  const trackEvent = useTrackEvent();
  const { search, setSearch, selectedTags, setSelectedTags } = useShopSearch();
  const [sortBy, setSortBy] = useState<SortOption>("name-asc");
  const [tagMenuAnchor, setTagMenuAnchor] = useState<HTMLElement | null>(null);
  const [sortMenuAnchor, setSortMenuAnchor] = useState<HTMLElement | null>(
    null
  );

  const existingTags = useMemo(
    () => Array.from(new Set(products.flatMap((p) => p.tags))).sort(),
    [products]
  );

  const sortedProducts = useMemo(
    () => sortProducts(filterProducts(products, search, selectedTags), sortBy),
    [products, search, selectedTags, sortBy]
  );

  const isFiltered = search.trim() !== "" || selectedTags.length > 0;

  const toggleTag = (tag: string) => {
    if (!selectedTags.includes(tag)) trackEvent(TAG_FILTER_EVENT, "/", { tag });
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const clearFilters = () => {
    setSearch("");
    setSelectedTags([]);
  };

  const selectedSort =
    SORT_OPTIONS.find((o) => o.value === sortBy) ?? SORT_OPTIONS[0];

  if (error) return <Alert severity="error">{error}</Alert>;

  return (
    <ItemGrid<Product>
      items={sortedProducts}
      loading={loading}
      getItemKey={(product) => product.id}
      margin={0}
      {...PRODUCT_GRID}
      renderSkeleton={() => (
        <MediaCardSkeleton
          variant="outlined"
          density="compact"
          imageAspectRatio="1 / 1"
        />
      )}
      header={
        <Stack spacing={2}>
          <Stack
            direction="row"
            useFlexGap
            sx={{
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
              pb: 1.75,
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            <Typography variant="h3" component="h2">
              All products
            </Typography>

            <Stack
              direction="row"
              useFlexGap
              sx={{ flexWrap: "wrap", alignItems: "center", gap: 1.5 }}
            >
              <Typography variant="body2" color="text.secondary">
                {loading
                  ? "Loading products…"
                  : isFiltered
                  ? `${sortedProducts.length} of ${products.length} products`
                  : `${products.length} products`}
              </Typography>

              <Button
                variant="outlined"
                aria-label="Filter by tag"
                startIcon={<TuneIcon fontSize="small" />}
                onClick={(e) => setTagMenuAnchor(e.currentTarget)}
                disabled={existingTags.length === 0}
                sx={toolbarButtonSx}
              >
                Filter
                {selectedTags.length > 0 && (
                  <Box
                    component="span"
                    sx={{
                      ml: 1,
                      minWidth: 20,
                      height: 20,
                      px: 0.75,
                      borderRadius: 999,
                      bgcolor: "primary.main",
                      color: "primary.contrastText",
                      fontSize: 12,
                      lineHeight: "20px",
                      textAlign: "center",
                    }}
                  >
                    {selectedTags.length}
                  </Box>
                )}
              </Button>

              <Button
                variant="outlined"
                endIcon={<KeyboardArrowDownIcon fontSize="small" />}
                onClick={(e) => setSortMenuAnchor(e.currentTarget)}
                sx={toolbarButtonSx}
              >
                <Box
                  component="span"
                  sx={{ color: "text.secondary", fontWeight: 400, mr: 0.5 }}
                >
                  Sort:
                </Box>
                {selectedSort.label}
              </Button>
            </Stack>
          </Stack>

          <Menu
            anchorEl={tagMenuAnchor}
            open={Boolean(tagMenuAnchor)}
            onClose={() => setTagMenuAnchor(null)}
            slotProps={{ paper: { sx: { minWidth: 220 } } }}
          >
            <ListSubheader sx={{ lineHeight: "36px" }}>Filter by tag</ListSubheader>
            {existingTags.map((tag) => {
              const selected = selectedTags.includes(tag);
              return (
                <MenuItem
                  key={tag}
                  role="menuitemcheckbox"
                  aria-checked={selected}
                  onClick={() => toggleTag(tag)}
                >
                  <Checkbox
                    checked={selected}
                    size="small"
                    disableRipple
                    tabIndex={-1}
                    sx={{ p: 0, mr: 1.5 }}
                  />
                  {tag}
                </MenuItem>
              );
            })}
          </Menu>

          <Menu
            anchorEl={sortMenuAnchor}
            open={Boolean(sortMenuAnchor)}
            onClose={() => setSortMenuAnchor(null)}
            anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
            transformOrigin={{ vertical: "top", horizontal: "right" }}
            slotProps={{ paper: { sx: { minWidth: 220 } } }}
          >
            {SORT_OPTIONS.map((option) => (
              <MenuItem
                key={option.value}
                selected={option.value === sortBy}
                onClick={() => {
                  setSortBy(option.value);
                  setSortMenuAnchor(null);
                }}
              >
                <ListItemIcon>
                  {option.value === sortBy && <CheckIcon fontSize="small" />}
                </ListItemIcon>
                {option.label}
              </MenuItem>
            ))}
          </Menu>

          {isFiltered && (
            <Stack
              direction="row"
              spacing={1}
              useFlexGap
              sx={{ flexWrap: "wrap", alignItems: "center" }}
            >
              {search.trim() && (
                <Chip
                  label={`“${search.trim()}”`}
                  onDelete={() => setSearch("")}
                  size="small"
                />
              )}
              {selectedTags.map((tag) => (
                <Chip
                  key={tag}
                  label={tag}
                  onDelete={() => toggleTag(tag)}
                  size="small"
                />
              ))}
              <Button
                size="small"
                onClick={clearFilters}
                sx={{
                  textTransform: "none",
                  letterSpacing: 0,
                  fontWeight: 400,
                  color: "text.secondary",
                }}
              >
                Clear all
              </Button>
            </Stack>
          )}

          {!loading && isFiltered && sortedProducts.length === 0 && (
            <StatusPanel
              icon={<SearchIcon sx={{ fontSize: 30 }} />}
              title="No products found"
              titleVariant="h4"
              iconBackground="background.tint"
              sx={{ py: 8 }}
              actions={
                <Button variant="outlined" size="large" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            >
              <Typography color="text.secondary">
                Try a different search or remove some filters.
              </Typography>
            </StatusPanel>
          )}
        </Stack>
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
          await add(payload as ProductInput);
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

export function Products(props: { state: ProductsState }) {
  const { state } = props;
  const { products, loading, error, add, edit, remove } = state;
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
