import { Chip, Stack } from "@mui/material";
import { MediaCard, ImageFieldValue } from "sosk-ui-lib";
import { useAuth } from "../hooks/useAuth";
import { Product, ProductInput } from "../types";
import ProductForm from "./ProductForm";
import HiddenChip from "./HiddenChip";
import { useTrackEvent } from "../hooks/useTrackEvent";
import { PRODUCT_CLICK_EVENT } from "../lib/analytics";
import { useNavigate } from "react-router-dom";

interface ProductCardProps {
  product: Product;
  existingTags: string[];
  onEdit: (id: string, updates: Partial<ProductInput>) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

export default function ProductCard({
  product,
  existingTags,
  onEdit,
  onDelete,
}: ProductCardProps) {
  const { effectiveUser } = useAuth();
  const trackEvent = useTrackEvent();
  const navigate = useNavigate();

  const isAdmin = !!effectiveUser;

  function stringToImageFieldValue(
    image: string | undefined
  ): ImageFieldValue | null {
    if (!image) return null;
    const match = image.match(/^data:(.+);base64,(.+)$/);
    const base64 = match ? match[2] : image;
    const fileType = match ? match[1] : "image/jpeg";
    const padding = (base64.match(/=*$/) ?? [""])[0].length;
    const fileSize = Math.floor((base64.length * 3) / 4) - padding;
    return { base64: image, fileName: "product-image", fileType, fileSize };
  }

  return (
    <MediaCard
      image={product.image}
      imageAlt={product.name}
      title={product.name}
      description={product.description}
      highlight={`$${product.price.toFixed(2)}`}
      onClick={() => {
        trackEvent(PRODUCT_CLICK_EVENT, "/products", {
          productId: product.id,
          name: product.name,
        });
        // Pass the loaded product along so the details page can skip refetching it.
        navigate(`/products/${product.id}`, {
          state: { product, fromShop: true },
        });
      }}
      footer={
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: "wrap" }}>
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
      }
      {...(isAdmin && {
        onEdit: async (payload: Record<string, unknown>) => {
          await onEdit(product.id, payload as Partial<ProductInput>);
        },
        editForm: ({
          onSubmit,
          onCancel,
        }: {
          onSubmit: (payload: Record<string, unknown>) => void | Promise<void>;
          onCancel: () => void;
        }) => (
          <ProductForm
            existingTags={existingTags}
            initialValues={{
              ...product,
              image: stringToImageFieldValue(product.image),
            }}
            onSubmit={onSubmit}
            onCancel={onCancel}
          />
        ),
        editLabel: "Edit Product",
        onDelete: async () => {
          await onDelete(product.id);
        },
        deleteLabel: "Delete Product",
        deleteConfirmMessage: (
          <>
            Are you sure you want to delete <strong>{product.name}</strong>?
            This action cannot be undone.
          </>
        ),
      })}
    />
  );
}
