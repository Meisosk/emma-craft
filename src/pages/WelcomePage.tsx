import { Box } from "@mui/material";
import Footer from "../components/Footer";
import { useTrackPageView } from "../hooks/useTrackPageView";
import PermissionBanner from "../components/PermissionBanner";
import HeroBanner from "../components/HeroBanner";
import { Products } from "../components/Products";

function WelcomePage() {
  useTrackPageView("/");

  return (
    <Box>
      <PermissionBanner />
      <HeroBanner />
      <Products />

      <Footer />
    </Box>
  );
}

export default WelcomePage;
