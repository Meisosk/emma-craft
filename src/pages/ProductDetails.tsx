import { useParams, Link, useLocation, useNavigate } from "react-router";
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  Skeleton,
  Stack,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import { useProduct } from "../hooks/useProduct";
import HiddenChip from "../components/HiddenChip";
import AddToCart from "../components/AddToCart";
import { useTrackPageView } from "../hooks/useTrackPageView";

export default function ProductDetails() {
  const { id } = useParams<{ id: string }>();
  const { product, loading, error } = useProduct(id);
  // One bucket for all product pages so the admin's per-page chart stays
  // readable; which products get clicked is tracked by ProductCard.
  useTrackPageView("/products");
  const location = useLocation();
  const navigate = useNavigate();
  const cameFromShop = !!(location.state as { fromShop?: boolean } | null)
    ?.fromShop;

  return (
    <Box sx={{ m: { xs: 3, lg: 8 } }}>
      <Button
        component={Link}
        to="/"
        onClick={(e) => {
          if (!cameFromShop) return;
          e.preventDefault();
          navigate(-1);
        }}
        startIcon={<ArrowBackIcon />}
        sx={{ mb: 3 }}
      >
        Back to products
      </Button>

      {loading ? (
        <Grid container spacing={4}>
          <Grid size={{ xs: 12, md: 6 }}>
            <Skeleton variant="rounded" height={450} sx={{ borderRadius: 4 }} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Skeleton width="60%" height={48} />
            <Skeleton width="30%" height={40} />
            <Skeleton height={120} />
          </Grid>
        </Grid>
      ) : error ? (
        <Alert severity="error">{error}</Alert>
      ) : !product ? (
        <Alert severity="info">That product couldn't be found.</Alert>
      ) : (
        <Grid container spacing={4}>
          <Grid size={{ xs: 12, md: 6 }}>
            {product.image ? (
              <Box
                component="img"
                src={product.image}
                alt={product.name}
                sx={{
                  width: "100%",
                  maxHeight: 600,
                  objectFit: "cover",
                  borderRadius: 4,
                  bgcolor: "background.default",
                }}
              />
            ) : (
              <Box
                sx={{
                  height: 450,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  bgcolor: "grey.100",
                  color: "text.secondary",
                  borderRadius: 4,
                }}
              >
                <Typography>No Image Available</Typography>
              </Box>
            )}
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <Stack spacing={2}>
              <Typography variant="h4" sx={{ fontWeight: 600 }}>
                {product.name}
              </Typography>
              <Typography
                variant="h5"
                sx={{ fontWeight: 700, color: "primary.main" }}
              >
                ${product.price.toFixed(2)}
              </Typography>
              {product.size && (
                <Typography color="text.secondary">
                  Size: {product.size}
                </Typography>
              )}
              {(!product.isActive || product.tags.length > 0) && (
                <Stack
                  direction="row"
                  spacing={1}
                  useFlexGap
                  sx={{ flexWrap: "wrap" }}
                >
                  {!product.isActive && <HiddenChip />}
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
              )}
              <Box sx={{ py: 1 }}>
                <AddToCart product={product} />
              </Box>
              {product.description && (
                <Typography
                  color="text.secondary"
                  sx={{ whiteSpace: "pre-line" }}
                >
                  {product.description}
                </Typography>
              )}
            </Stack>
          </Grid>
        </Grid>
      )}
    </Box>
  );
}
