import { useState } from "react";
import {
  Box,
  Chip,
  Stack,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  Button,
  Typography,
} from "@mui/material";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import { MediaCard, ImageFieldValue } from "sosk-ui-lib";
import { useAuth } from "../contexts/AuthContext";
import { Product } from "../types";
import ProductForm from "./ProductForm";
import CloseIcon from "@mui/icons-material/Close";

interface ProductCardProps {
  product: Product;
  existingTags: string[];
  onEdit: (id: string, updates: Partial<Product>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function ProductCard({
  product,
  existingTags,
  onEdit,
  onDelete,
}: ProductCardProps) {
  const { effectiveUser } = useAuth();
  const isAdmin = !!effectiveUser;

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleUpdate = async (payload: Record<string, unknown>) => {
    await onEdit(
      product.id,
      payload as Partial<Omit<Product, "id" | "createdAt" | "updatedAt">>
    );
    setEditOpen(false);
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await onDelete(product.id);
      setDeleteOpen(false);
    } finally {
      setDeleting(false);
    }
  };

  function stringToImageFieldValue(
    image: string | undefined
  ): ImageFieldValue | null {
    if (!image) return null;

    const match = image.match(/^data:(.+);base64,(.+)$/);
    const base64 = match ? match[2] : image;
    const fileType = match ? match[1] : "image/jpeg"; // fallback guess

    // base64 → byte size: each 4 chars ≈ 3 bytes, minus padding
    const padding = (base64.match(/=*$/) ?? [""])[0].length;
    const fileSize = Math.floor((base64.length * 3) / 4) - padding;

    return {
      base64: image, // keep original format the form/rest of app expects
      fileName: "product-image", // no original filename stored, so synthesized
      fileType,
      fileSize,
    };
  }

  return (
    <Box sx={{ position: "relative", height: "100%" }}>
      {isAdmin && (
        <Stack
          direction="row"
          spacing={0.5}
          sx={{
            position: "absolute",
            top: 8,
            right: 8,
            zIndex: 1,
            bgcolor: "background.paper",
            borderRadius: 1,
            boxShadow: 1,
          }}
        >
          <IconButton
            size="small"
            onClick={() => setEditOpen(true)}
            aria-label="Edit product"
          >
            <EditIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            onClick={() => setDeleteOpen(true)}
            aria-label="Delete product"
          >
            <DeleteIcon fontSize="small" color="error" />
          </IconButton>
        </Stack>
      )}

      <MediaCard
        image={product.image}
        imageAlt={product.name}
        title={product.name}
        description={product.description}
        highlight={`$${product.price.toFixed(2)}`}
        footer={
          <Stack
            direction="row"
            spacing={1}
            useFlexGap
            sx={{ flexWrap: "wrap" }}
          >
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
        }
      />

      {isAdmin && (
        <Dialog
          open={editOpen}
          onClose={() => setEditOpen(false)}
          fullWidth
          maxWidth="sm"
        >
          <DialogTitle
            sx={{
              borderBottom: 2,
              borderColor: "divider",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            Edit Product
            <IconButton
              size="small"
              onClick={() => setEditOpen(false)}
              aria-label="Close"
            >
              <CloseIcon fontSize="small" />
            </IconButton>
          </DialogTitle>
          <DialogContent sx={{ padding: 0 }}>
            <ProductForm
              existingTags={existingTags}
              initialValues={{
                ...product,
                image: stringToImageFieldValue(product.image),
              }}
              onSubmit={handleUpdate}
              onCancel={() => setEditOpen(false)}
            />
          </DialogContent>
        </Dialog>
      )}
      <Dialog
        open={deleteOpen}
        onClose={() => !deleting && setDeleteOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle
          sx={{
            borderBottom: 2,
            borderColor: "divider",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          Delete Product
          <IconButton
            size="small"
            onClick={() => setDeleteOpen(false)}
            disabled={deleting}
            aria-label="Close"
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ padding: 0 }}>
          <Box sx={{ p: 2 }}>
            <Typography>
              Are you sure you want to delete <strong>{product.name}</strong>?
              This action cannot be undone.
            </Typography>
          </Box>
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
              onClick={() => setDeleteOpen(false)}
              disabled={deleting}
            >
              Cancel
            </Button>
            <Button
              onClick={handleDelete}
              color="error"
              variant="contained"
              disabled={deleting}
            >
              {deleting ? "Deleting…" : "Delete"}
            </Button>
          </Stack>
        </DialogContent>
      </Dialog>
    </Box>
  );
}
