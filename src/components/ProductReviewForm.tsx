import { useState, type FormEvent } from "react";
import { Alert, Box, Button, Stack } from "@mui/material";
import { PhotoAttachments, TextField, usePhotoAttachments } from "sosk-ui-lib";
import {
  MAX_REVIEW_NAME,
  MAX_REVIEW_QUOTE,
  ProductReviewInput,
} from "../lib/productReviews";

export default function ProductReviewForm(props: {
  onSubmit: (input: ProductReviewInput) => Promise<void>;
  onCancel: () => void;
}) {
  const { onSubmit, onCancel } = props;
  const [name, setName] = useState("");
  const [quote, setQuote] = useState("");
  const [quoteError, setQuoteError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [saveError, setSaveError] = useState(false);
  const photos = usePhotoAttachments(1);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!quote.trim()) {
      setQuoteError(true);
      return;
    }

    setSubmitting(true);
    setSaveError(false);
    try {
      await onSubmit({ name, quote, photo: photos.attachments[0]?.file });
    } catch (err) {
      console.error("Failed to save review:", err);
      setSaveError(true);
      setSubmitting(false);
    }
  };

  return (
    <Box component="form" noValidate onSubmit={handleSubmit}>
      <Stack spacing={2} sx={{ p: 2 }}>
        <TextField
          size="small"
          label="Name (optional)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          helperText="Shown as Anonymous if left blank."
          disabled={submitting}
          slotProps={{ htmlInput: { maxLength: MAX_REVIEW_NAME } }}
        />
        <TextField
          size="small"
          label="Quote"
          required
          multiline
          minRows={3}
          value={quote}
          onChange={(e) => {
            setQuote(e.target.value);
            setQuoteError(false);
          }}
          error={quoteError}
          helperText={quoteError && "Quote is required."}
          disabled={submitting}
          slotProps={{ htmlInput: { maxLength: MAX_REVIEW_QUOTE } }}
        />
        <PhotoAttachments
          size="small"
          label="Photo (optional)"
          photos={photos}
          sending={submitting}
        />
        {saveError && (
          <Alert severity="error">
            Sorry, the review couldn't be saved. Please try again in a moment.
          </Alert>
        )}
      </Stack>
      <Stack
        direction="row"
        spacing={2}
        sx={{
          justifyContent: "flex-end",
          borderTop: 2,
          borderColor: "divider",
          p: 2,
        }}
      >
        <Button
          variant="outlined"
          color="inherit"
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="contained"
          disabled={submitting || photos.adding}
        >
          {submitting ? "Saving…" : "Save review"}
        </Button>
      </Stack>
    </Box>
  );
}
