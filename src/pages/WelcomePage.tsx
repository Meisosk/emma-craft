import { Box, Button } from "@mui/material";
import Footer from "../components/Footer";
import { useTrackPageView } from "../hooks/useTrackPageView";
import { useTrackEvent } from "../hooks/useTrackEvent";
import PermissionBanner from "../components/PermissionBanner";
import HeroBanner from "../components/HeroBanner";
import { Products } from "../components/Products";

function WelcomePage() {
  useTrackPageView("/");
  const trackEvent = useTrackEvent();

  return (
    <Box>
      <PermissionBanner />
      <HeroBanner />
      <Products />

      <Button
        onClick={() => trackEvent("cta_click", "/", { label: "Get Started" })}
      >
        Get Started
      </Button>

      <Footer />
    </Box>
  );
}

export default WelcomePage;
