import { useId } from "react";
import { Box, Button, Dialog, Stack, Typography } from "@mui/material";
import { CartItem } from "../types";

interface RemoveFromCartDialogProps {
  open: boolean;
  item: CartItem | null;
  onClose: () => void;
  onRemove: () => void;
}

export default function RemoveFromCartDialog(props: RemoveFromCartDialogProps) {
  const { open, item, onClose, onRemove } = props;
  const titleId = useId();

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      aria-labelledby={titleId}
      slotProps={{ paper: { sx: { p: 3, borderRadius: 2 } } }}
    >
      <Typography id={titleId} variant="h4" component="h2">
        Remove from your cart?
      </Typography>
      {item && (
        <Stack
          direction="row"
          spacing={1.75}
          sx={{
            alignItems: "center",
            mt: 2.5,
            p: 1.5,
            borderRadius: 1,
            bgcolor: "background.tint",
          }}
        >
          <Box
            component={item.image ? "img" : "div"}
            src={item.image || undefined}
            alt=""
            sx={{
              width: 56,
              height: 56,
              objectFit: "cover",
              borderRadius: 1,
              bgcolor: "background.surface",
              flexShrink: 0,
            }}
          />
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontWeight: 600, lineHeight: 1.3 }}>
              {item.name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {item.size && `${item.size} · `}Qty {item.quantity} · $
              {(item.price * item.quantity).toFixed(2)}
            </Typography>
          </Box>
        </Stack>
      )}
      <Stack direction="row" spacing={1.5} sx={{ justifyContent: "flex-end", mt: 3 }}>
        <Button
          variant="outlined"
          onClick={onClose}
          sx={{ flex: { xs: 1, sm: "none" } }}
        >
          Keep it
        </Button>
        <Button
          variant="contained"
          onClick={onRemove}
          sx={{ flex: { xs: 1, sm: "none" } }}
        >
          Remove
        </Button>
      </Stack>
    </Dialog>
  );
}
