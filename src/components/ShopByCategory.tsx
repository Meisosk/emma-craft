import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { CategoryTiles } from "sosk-ui-lib";
import { useShopSearch } from "../hooks/useShopSearch";
import { useTrackEvent } from "../hooks/useTrackEvent";
import { TAG_FILTER_EVENT } from "../lib/analytics";
import { shopCategories } from "../lib/categories";
import { PRODUCTS_SECTION_ID } from "../lib/constants";
import { Product } from "../types";

export default function ShopByCategory(props: { products: Product[] }) {
  const { products } = props;
  const navigate = useNavigate();
  const trackEvent = useTrackEvent();
  const { setSelectedTags } = useShopSearch();
  const categories = useMemo(() => shopCategories(products), [products]);

  if (categories.length < 2) return null;

  const choose = (tag: string) => {
    trackEvent(TAG_FILTER_EVENT, "/", { tag });
    setSelectedTags([tag]);
    navigate(`/#${PRODUCTS_SECTION_ID}`);
  };

  return (
    <CategoryTiles
      title="Shop by category"
      tileBackground="background.tint"
      items={categories.map((category) => ({
        label: category.tag,
        image: category.image,
        onClick: () => choose(category.tag),
      }))}
      sx={{ pt: { xs: 5, md: 6.5 } }}
    />
  );
}
