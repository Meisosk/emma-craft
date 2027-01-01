import { useEffect, useState } from "react";
import { deleteProductImage, uploadProductImage } from "../lib/productImages";
import {
  createProductReview,
  deleteProductReview,
  getProductReviews,
  ProductReview,
  ProductReviewInput,
} from "../lib/productReviews";

export function useProductReviews(productId: string) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    getProductReviews(productId)
      .then(setReviews)
      .catch((err) => {
        console.error("Failed to load reviews:", err);
        setError(true);
      })
      .finally(() => setLoading(false));
  }, [productId]);

  const add = async (input: ProductReviewInput) => {
    const { photo, ...fields } = input;
    const image = photo && (await uploadProductImage(photo));
    try {
      const created = await createProductReview(productId, { ...fields, image });
      setReviews((prev) => [created, ...prev]);
    } catch (err) {
      await deleteProductImage(image);
      throw err;
    }
  };

  const remove = async (review: ProductReview) => {
    await deleteProductReview(review.id);
    setReviews((prev) => prev.filter(({ id }) => id !== review.id));
    await deleteProductImage(review.image);
  };

  return { reviews, loading, error, add, remove };
}
