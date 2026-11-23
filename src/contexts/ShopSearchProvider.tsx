import { useMemo, useState, type ReactNode } from "react";
import { ShopSearchContext } from "./ShopSearchContext";

export function ShopSearchProvider(props: { children: ReactNode }) {
  const { children } = props;
  const [search, setSearch] = useState("");
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const value = useMemo(
    () => ({ search, setSearch, selectedTags, setSelectedTags }),
    [search, selectedTags]
  );

  return (
    <ShopSearchContext.Provider value={value}>
      {children}
    </ShopSearchContext.Provider>
  );
}
