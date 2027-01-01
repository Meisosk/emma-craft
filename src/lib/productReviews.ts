import { supabase } from "./supabase";

export const MAX_REVIEW_NAME = 100;
export const MAX_REVIEW_QUOTE = 1000;

export type ProductReview = {
  id: string;
  name: string;
  quote: string;
  image?: string;
  anonymous: boolean;
};

export type ProductReviewInput = {
  name: string;
  quote: string;
  photo?: Blob;
};

interface ProductReviewRow {
  id: string;
  name: string | null;
  quote: string;
  image: string | null;
}

const toReview = (row: ProductReviewRow): ProductReview => ({
  id: row.id,
  name: row.name ?? "Anonymous",
  quote: row.quote,
  image: row.image ?? undefined,
  anonymous: !row.name,
});

export async function getProductReviews(productId: string) {
  const { data, error } = await supabase
    .from("product_reviews")
    .select("*")
    .eq("product_id", productId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ProductReviewRow[]).map(toReview);
}

export async function createProductReview(
  productId: string,
  review: { name: string; quote: string; image?: string }
) {
  const { data, error } = await supabase
    .from("product_reviews")
    .insert({
      product_id: productId,
      name: review.name.trim() || null,
      quote: review.quote.trim(),
      image: review.image ?? null,
    })
    .select()
    .single();
  if (error) throw error;
  return toReview(data as ProductReviewRow);
}

export async function deleteProductReview(id: string) {
  const { error } = await supabase
    .from("product_reviews")
    .delete()
    .eq("id", id);
  if (error) throw error;
}
