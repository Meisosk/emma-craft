import { useMemo, useState, type ReactNode } from "react";
import { ShopSearchContext } from "./ShopSearchContext";

export function ShopSearchProvider(props: { children: ReactNode }) {
  const { children } = props;
  const [search, setSearch] = useState("");
  const value = useMemo(() => ({ search, setSearch }), [search]);

  return (
    <ShopSearchContext.Provider value={value}>
      {children}
    </ShopSearchContext.Provider>
  );
}
