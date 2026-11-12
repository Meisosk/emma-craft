import { Box } from "@mui/material";
import { Outlet } from "react-router-dom";
import PermissionBanner from "./PermissionBanner";
import Header from "./Header";
import Footer from "./Footer";
import { useScrollRestoration } from "../hooks/useScrollRestoration";

// Shared frame for every visitor-facing page. The admin banner (only shown
// when signed in) and the header stick to the top together; the footer sits
// at the bottom even when the page content is short.
export default function Layout() {
  useScrollRestoration();

  return (
    <Box sx={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
      <Box
        sx={{
          position: "sticky",
          top: 0,
          zIndex: (theme) => theme.zIndex.appBar,
        }}
      >
        <PermissionBanner />
        <Header />
      </Box>
      <Box component="main" sx={{ flexGrow: 1 }}>
        <Outlet />
      </Box>
      <Footer />
    </Box>
  );
}
