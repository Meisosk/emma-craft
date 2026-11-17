import { createContext } from "react";

export type ShopSearchContextValue = {
  search: string;
  setSearch: (search: string) => void;
};

export const ShopSearchContext = createContext<
  ShopSearchContextValue | undefined
>(undefined);
