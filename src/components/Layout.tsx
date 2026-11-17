import { Box, Container, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import { Outlet } from "react-router-dom";
import PermissionBanner from "./PermissionBanner";
import Header from "./Header";
import Footer from "./Footer";
import ShopSearch from "./ShopSearch";
import { useScrollRestoration } from "../hooks/useScrollRestoration";

// Shared frame for every visitor-facing page. The admin banner (only shown
// when signed in) and the header stick to the top together; the footer sits
// at the bottom even when the page content is short. On phones the search box
// sits under the header and scrolls away, so the sticky part stays short.
export default function Layout() {
  useScrollRestoration();
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up("md"), { noSsr: true });

  return (
    <Box
      sx={{
        display: "flex",
        flexDirection: "column",
        minHeight: "100vh",
        bgcolor: "background.paper",
      }}
    >
      <Box
        sx={{
          position: "sticky",
          top: 0,
          zIndex: (theme) => theme.zIndex.appBar,
        }}
      >
        <PermissionBanner />
        <Header wide={wide} />
      </Box>
      {!wide && (
        <Box sx={{ borderBottom: 1, borderColor: "divider" }}>
          <Container maxWidth="lg" sx={{ py: 1.5 }}>
            <ShopSearch />
          </Container>
        </Box>
      )}
      <Box component="main" sx={{ flexGrow: 1 }}>
        <Outlet />
      </Box>
      <Footer />
    </Box>
  );
}
