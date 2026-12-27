import { Box, Button, Stack, Typography, useMediaQuery } from "@mui/material";
import { PhotoGallery } from "sosk-ui-lib";
import { useAuth } from "../hooks/useAuth";
import { usePhotoOrder } from "../hooks/usePhotoOrder";
import { mainPhoto } from "../lib/utils";
import type { Product } from "../types";

export default function ProductPhotos(props: { product: Product }) {
  const { product } = props;
  const { photos, status, reorder, undo } = usePhotoOrder(product);
  const { effectiveUser } = useAuth();
  const touch = useMediaQuery("(hover: none)", { noSsr: true });
  const canReorder = photos.length > 1 && !!effectiveUser;

  const orderMessage = {
    idle: `${touch ? "Hold and drag" : "Drag"} to change the order`,
    saving: "Saving…",
    saved: "Order saved",
    restored: "Order put back",
    failed:
      "That couldn't be saved, so the order was put back. Please try again.",
  }[status];

  return (
    <Box sx={{ minWidth: 0 }}>
      <PhotoGallery
        photos={photos}
        name={product.name}
        mainUrl={mainPhoto(product)}
        onMove={canReorder ? reorder : undefined}
        viewerBackground="#2B211C"
      />

      {canReorder && (
        <Stack
          direction="row"
          spacing={0.5}
          sx={{ alignItems: "center", minHeight: { xs: 44, sm: 32 }, mt: 0.5 }}
        >
          <Typography
            role="status"
            variant="body2"
            color={status === "failed" ? "error" : "text.secondary"}
          >
            {orderMessage}
          </Typography>
          {status === "saved" && (
            <Button
              size="small"
              onClick={undo}
              sx={{ minHeight: { xs: 44, sm: 32 } }}
            >
              Undo
            </Button>
          )}
        </Stack>
      )}
    </Box>
  );
}
