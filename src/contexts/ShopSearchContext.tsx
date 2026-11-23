import { createContext, type Dispatch, type SetStateAction } from "react";

export type ShopSearchContextValue = {
  search: string;
  setSearch: (search: string) => void;
  selectedTags: string[];
  setSelectedTags: Dispatch<SetStateAction<string[]>>;
};

export const ShopSearchContext = createContext<
  ShopSearchContextValue | undefined
>(undefined);
