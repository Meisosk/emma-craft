import { useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  IconButton,
  InputAdornment,
  ListItemIcon,
  ListSubheader,
  Menu,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import CheckIcon from "@mui/icons-material/Check";
import TuneIcon from "@mui/icons-material/Tune";
import { ItemGrid } from "sosk-ui-lib";
import { useProducts } from "../hooks/useProducts";
import { useAuth } from "../hooks/useAuth";
import { Product, ProductInput } from "../types";
import ProductCard from "./ProductCard";
import ProductForm from "./ProductForm";
import { useTrackEvent } from "../hooks/useTrackEvent";
import { TAG_FILTER_EVENT } from "../lib/analytics";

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

const pillButtonSx = {
  borderRadius: 999,
  textTransform: "none",
  borderColor: "divider",
  color: "text.primary",
  px: 2,
  whiteSpace: "nowrap",
  "&:hover": { borderColor: "text.primary", bgcolor: "transparent" },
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
      return sorted.sort((a, b) => a.price - b.price);
    case "price-desc":
      return sorted.sort((a, b) => b.price - a.price);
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

export function ProductsView({
  products,
  loading,
  error,
  isAdmin,
  add,
  edit,
  remove,
}: ProductsViewProps) {
  const trackEvent = useTrackEvent();
  const [sortBy, setSortBy] = useState<SortOption>("name-asc");
  const [search, setSearch] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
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
      header={
        <Stack spacing={2}>
          <Stack
            direction={{ xs: "column-reverse", md: "row" }}
            spacing={2}
            sx={{
              justifyContent: "space-between",
              alignItems: { md: "center" },
              pb: 2,
              borderBottom: 1,
              borderColor: "divider",
            }}
          >
            <Typography variant="body2" color="text.secondary">
              {loading
                ? "Loading products…"
                : isFiltered
                ? `${sortedProducts.length} of ${products.length} products`
                : `${products.length} products`}
            </Typography>

            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1.5}
              sx={{ alignItems: { sm: "center" } }}
            >
              <TextField
                placeholder="Search products"
                size="small"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                sx={{
                  width: { xs: "100%", sm: 280 },
                  "& .MuiOutlinedInput-root": {
                    borderRadius: 999,
                    bgcolor: "background.paper",
                  },
                }}
                slotProps={{
                  htmlInput: { "aria-label": "Search products" },
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <SearchIcon fontSize="small" color="action" />
                      </InputAdornment>
                    ),
                    endAdornment: search && (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          aria-label="Clear search"
                          onClick={() => setSearch("")}
                          edge="end"
                        >
                          <CloseIcon fontSize="small" />
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />

              <Stack direction="row" spacing={1.5}>
                <Button
                  variant="outlined"
                  aria-label="Filter by tag"
                  startIcon={<TuneIcon fontSize="small" />}
                  onClick={(e) => setTagMenuAnchor(e.currentTarget)}
                  disabled={existingTags.length === 0}
                  sx={{ ...pillButtonSx, flex: { xs: 1, sm: "none" } }}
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
                  sx={{ ...pillButtonSx, flex: { xs: 1, sm: "none" } }}
                >
                  <Box component="span" sx={{ color: "text.secondary", mr: 0.5 }}>
                    Sort:
                  </Box>
                  {selectedSort.label}
                </Button>
              </Stack>
            </Stack>
          </Stack>

          <Menu
            anchorEl={tagMenuAnchor}
            open={Boolean(tagMenuAnchor)}
            onClose={() => setTagMenuAnchor(null)}
            slotProps={{ paper: { sx: { minWidth: 220, borderRadius: 2 } } }}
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
            slotProps={{ paper: { sx: { minWidth: 220, borderRadius: 2 } } }}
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
                sx={{ textTransform: "none", color: "text.secondary" }}
              >
                Clear all
              </Button>
            </Stack>
          )}

          {!loading && isFiltered && sortedProducts.length === 0 && (
            <Stack spacing={1} sx={{ alignItems: "center", py: 8 }}>
              <SearchIcon sx={{ fontSize: 40, color: "text.disabled" }} />
              <Typography variant="h6">No products found</Typography>
              <Typography color="text.secondary">
                Try a different search or remove some filters.
              </Typography>
              <Button
                variant="outlined"
                onClick={clearFilters}
                sx={{ ...pillButtonSx, mt: 1 }}
              >
                Clear filters
              </Button>
            </Stack>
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
