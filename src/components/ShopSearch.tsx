import type { SxProps, Theme } from "@mui/material";
import { useNavigate } from "react-router-dom";
import { SearchField } from "sosk-ui-lib";
import { useShopSearch } from "../hooks/useShopSearch";
import { PRODUCTS_SECTION_ID } from "../lib/constants";

export default function ShopSearch(props: { sx?: SxProps<Theme> }) {
  const { sx } = props;
  const { search, setSearch } = useShopSearch();
  const navigate = useNavigate();

  return (
    <SearchField
      value={search}
      onChange={setSearch}
      onSubmit={() => navigate(`/#${PRODUCTS_SECTION_ID}`)}
      placeholder="Search the shop"
      label="Search products"
      sx={[
        { borderColor: "inputBorder", bgcolor: "background.surface" },
        ...(Array.isArray(sx) ? sx : sx ? [sx] : []),
      ]}
    />
  );
}
