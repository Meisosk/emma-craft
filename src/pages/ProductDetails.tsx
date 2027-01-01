import { useId, useMemo, useState } from "react";
import { useParams, Link, useLocation, useNavigate } from "react-router";
import {
  Alert,
  Box,
  Breadcrumbs,
  Container,
  Link as MuiLink,
  MenuItem,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import { DetailList, ItemGrid, TextField } from "sosk-ui-lib";
import { useProduct } from "../hooks/useProduct";
import { useProducts } from "../hooks/useProducts";
import HiddenChip from "../components/HiddenChip";
import AddToCart from "../components/AddToCart";
import ProductCard from "../components/ProductCard";
import ProductPhotos from "../components/ProductPhotos";
import ProductReviews from "../components/ProductReviews";
import { PRODUCT_GRID } from "../lib/constants";
import { useTrackPageView } from "../hooks/useTrackPageView";
import { pickRelatedProducts } from "../lib/relatedProducts";
import { Product } from "../types";
import NotFound from "./NotFound";

const photoSx = {
  width: "100%",
  aspectRatio: "1 / 1",
  border: 1,
  borderColor: "divider",
  borderRadius: 1,
} as const;

const twoColumnSx = {
  display: "grid",
  gridTemplateColumns: { md: "1fr 1fr" },
  gap: { xs: 3.5, md: 7 },
} as const;

function RelatedProducts(props: { product: Product }) {
  const { product } = props;
  const { products } = useProducts();
  const related = useMemo(
    () => pickRelatedProducts(product, products),
    [product, products]
  );

  if (related.length === 0) return null;

  return (
    <Box component="section" sx={{ mt: { xs: 6, md: 8 } }}>
      <ItemGrid<Product>
        items={related}
        getItemKey={(item) => item.id}
        margin={0}
        {...PRODUCT_GRID}
        header={
          <Typography variant="h3" component="h2">
            You may also like
          </Typography>
        }
        renderItem={(item) => (
          <ProductCard product={item} fromProductList={false} />
        )}
      />
    </Box>
  );
}

export default function ProductDetails() {
  const { id } = useParams<{ id: string }>();
  const { product, loading, error } = useProduct(id);
  const sizeId = useId();
  const [size, setSize] = useState("");
  const option =
    product?.sizes.find((choice) => choice.size === size) ?? product?.sizes[0];
  // One bucket for all product pages so the admin's per-page chart stays
  // readable; which products get clicked is tracked by ProductCard.
  useTrackPageView("/products");
  const location = useLocation();
  const navigate = useNavigate();
  const cameFromProductList = !!(
    location.state as { fromProductList?: boolean } | null
  )?.fromProductList;

  if (!loading && !error && !product) return <NotFound fullScreen={false} />;

  return (
    <Container maxWidth="lg" sx={{ pt: 2, pb: { xs: 6, md: 8 } }}>
      <Breadcrumbs
        aria-label="Breadcrumb"
        sx={{ mb: { xs: 2.5, md: 3.5 }, fontSize: 14 }}
      >
        <MuiLink
          component={Link}
          to="/"
          color="inherit"
          underline="hover"
          onClick={(e) => {
            if (!cameFromProductList) return;
            e.preventDefault();
            navigate(-1);
          }}
        >
          Home
        </MuiLink>
        {product && (
          <Typography
            aria-current="page"
            sx={{ color: "text.primary", fontSize: "inherit" }}
          >
            {product.name}
          </Typography>
        )}
      </Breadcrumbs>

      {loading ? (
        <Box sx={twoColumnSx}>
          <Skeleton variant="rounded" sx={{ ...photoSx, height: "auto" }} />
          <Box>
            <Skeleton width="60%" height={48} />
            <Skeleton width="30%" height={40} />
            <Skeleton height={120} />
          </Box>
        </Box>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : !product || !option ? null : (
        <>
          <Box sx={twoColumnSx}>
            <ProductPhotos key={product.id} product={product} />

            <Stack spacing={1.75}>
              <Box>
                {product.tags.length > 0 && (
                  <Typography
                    sx={{
                      mb: 1,
                      color: "primary.main",
                      fontSize: 13,
                      fontWeight: 700,
                      letterSpacing: "0.14em",
                      textTransform: "uppercase",
                    }}
                  >
                    {product.tags.join(" · ")}
                  </Typography>
                )}
                <Typography variant="h2" component="h1">
                  {product.name}
                </Typography>
              </Box>
              <Typography
                sx={{ color: "primary.main", fontSize: 26, fontWeight: 700 }}
              >
                ${option.price.toFixed(2)}
              </Typography>
              {!product.isActive && (
                <Box>
                  <HiddenChip />
                </Box>
              )}
              {product.description && (
                <Typography sx={{ maxWidth: "56ch", whiteSpace: "pre-line" }}>
                  {product.description}
                </Typography>
              )}
              {product.sizes.length === 1 ? (
                <DetailList
                  items={
                    option.size ? [{ label: "Size", value: option.size }] : []
                  }
                  sx={{
                    py: 1.75,
                    borderBlock: 1,
                    borderColor: "divider",
                    fontSize: 15,
                  }}
                />
              ) : (
                <TextField
                  select
                  id={sizeId}
                  label="Size"
                  value={option.size}
                  onChange={(e) => setSize(e.target.value)}
                  slotProps={{ select: { labelId: `${sizeId}-label` } }}
                >
                  {product.sizes.map(({ size, price }) => (
                    <MenuItem key={size} value={size}>
                      {size} – ${price.toFixed(2)}
                    </MenuItem>
                  ))}
                </TextField>
              )}
              <AddToCart key={product.id} product={product} option={option} />
              <Typography variant="body2" color="text.secondary">
                Nothing is paid online. Emma will be in touch to arrange payment
                and pickup.
              </Typography>
            </Stack>
          </Box>

          <ProductReviews key={product.id} productId={product.id} />

          <RelatedProducts product={product} />
        </>
      )}
    </Container>
  );
}
