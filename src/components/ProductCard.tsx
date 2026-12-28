import { MediaCard } from "sosk-ui-lib";
import { useAuth } from "../hooks/useAuth";
import { lowestPrice, mainPhoto } from "../lib/utils";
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
  const hasChoice = product.sizes.length > 1;
  const sizes = product.sizes.map(({ size }) => size).join(", ");

  const openProduct = () => {
    trackEvent(PRODUCT_CLICK_EVENT, "/products", {
      productId: product.id,
      name: product.name,
    });
    // Pass the loaded product along so the details page can skip refetching it.
    navigate(`/products/${product.id}`, {
      state: { product, fromProductList },
    });
  };

  return (
    <MediaCard
      variant="outlined"
      density="compact"
      image={mainPhoto(product)}
      imageAlt={product.name}
      imageAspectRatio="1 / 1"
      title={product.name}
      titleComponent="h3"
      subtitle={sizes && `${hasChoice ? "Sizes" : "Size"}: ${sizes}`}
      highlight={`${hasChoice ? "From " : ""}$${lowestPrice(product.sizes).toFixed(2)}`}
      footer={!product.isActive ? <HiddenChip /> : undefined}
      actions={<QuickAddToCart product={product} onChooseSize={openProduct} />}
      sx={{ cursor: "pointer", bgcolor: "background.surface" }}
      onClick={openProduct}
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
              photos: {
                items: product.photos.items.map((url) => ({ url })),
                mainUrl: mainPhoto(product) ?? null,
              },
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
