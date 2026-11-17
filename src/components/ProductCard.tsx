import { MediaCard, ImageFieldValue } from "sosk-ui-lib";
import { useAuth } from "../hooks/useAuth";
import { Product, ProductInput } from "../types";
import ProductForm from "./ProductForm";
import HiddenChip from "./HiddenChip";
import { QuickAddToCart } from "./AddToCart";
import { useTrackEvent } from "../hooks/useTrackEvent";
import { PRODUCT_CLICK_EVENT } from "../lib/analytics";
import { useNavigate } from "react-router-dom";

interface ProductCardProps {
  product: Product;
  existingTags?: string[];
  onEdit?: (id: string, updates: Partial<ProductInput>) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
  fromProductList?: boolean;
}

export default function ProductCard(props: ProductCardProps) {
  const {
    product,
    existingTags = [],
    onEdit,
    onDelete,
    fromProductList = true,
  } = props;
  const { effectiveUser } = useAuth();
  const trackEvent = useTrackEvent();
  const navigate = useNavigate();

  const canManage = !!effectiveUser && !!onEdit && !!onDelete;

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
      variant="outlined"
      density="compact"
      image={product.image}
      imageAlt={product.name}
      imageAspectRatio="1 / 1"
      title={product.name}
      titleComponent="h3"
      subtitle={product.size ? `Size: ${product.size}` : undefined}
      highlight={`$${product.price.toFixed(2)}`}
      footer={!product.isActive ? <HiddenChip /> : undefined}
      actions={<QuickAddToCart product={product} />}
      sx={{ cursor: "pointer", bgcolor: "background.surface" }}
      onClick={() => {
        trackEvent(PRODUCT_CLICK_EVENT, "/products", {
          productId: product.id,
          name: product.name,
        });
        // Pass the loaded product along so the details page can skip refetching it.
        navigate(`/products/${product.id}`, {
          state: { product, fromProductList },
        });
      }}
      {...(canManage && {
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
