import { useId, useState } from "react";
import { Alert, Box, Button, Stack, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import { ConfirmDialog, ReviewList, TitledDialog } from "sosk-ui-lib";
import { useAuth } from "../hooks/useAuth";
import { useProductReviews } from "../hooks/useProductReviews";
import { ProductReview } from "../lib/productReviews";
import ProductReviewForm from "./ProductReviewForm";

export default function ProductReviews(props: { productId: string }) {
  const { productId } = props;
  const headingId = useId();
  const { effectiveUser } = useAuth();
  const { reviews, loading, error, add, remove } = useProductReviews(productId);
  const [formOpen, setFormOpen] = useState(false);
  const [removing, setRemoving] = useState<ProductReview | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);
  const isAdmin = !!effectiveUser;

  if (!isAdmin && reviews.length === 0) return null;

  const closeForm = () => setFormOpen(false);

  return (
    <Box
      component="section"
      aria-labelledby={headingId}
      sx={{
        mt: { xs: 6, md: 8 },
        py: { xs: 5, md: 7 },
        bgcolor: "background.tint",
        boxShadow: (theme) => `0 0 0 100vmax ${theme.palette.background.tint}`,
        clipPath: "inset(0 -100vmax)",
      }}
    >
      <Stack
        direction="row"
        useFlexGap
        sx={{
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1.5,
          mb: 3,
        }}
      >
        <Typography id={headingId} variant="h3" component="h2">
          Reviews
        </Typography>
        {isAdmin && (
          <Button
            variant="outlined"
            startIcon={<AddIcon />}
            onClick={() => setFormOpen(true)}
          >
            Add review
          </Button>
        )}
      </Stack>

      {isAdmin && error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Reviews couldn't be loaded.
        </Alert>
      )}
      {isAdmin && !error && !loading && reviews.length === 0 && (
        <Typography color="text.secondary">
          No reviews yet. This section stays hidden from visitors until there's
          one.
        </Typography>
      )}

      {reviews.length > 0 && (
        <ReviewList
          items={reviews}
          onRemove={
            isAdmin
              ? (review) => {
                  setRemoving(review);
                  setRemoveOpen(true);
                }
              : undefined
          }
          cardBackground="background.surface"
          viewerBackground="#2B211C"
        />
      )}

      <TitledDialog open={formOpen} onClose={closeForm} title="Add review">
        <ProductReviewForm
          onCancel={closeForm}
          onSubmit={async (input) => {
            await add(input);
            closeForm();
          }}
        />
      </TitledDialog>

      <ConfirmDialog
        open={removeOpen}
        onClose={() => setRemoveOpen(false)}
        onConfirm={async () => {
          if (removing) await remove(removing);
        }}
        title="Remove review"
        message={
          removing && (
            <>
              Remove the review by <strong>{removing.name}</strong>?
            </>
          )
        }
        confirmLabel="Remove"
        errorMessage="Sorry, the review couldn't be removed. Please try again."
      />
    </Box>
  );
}
