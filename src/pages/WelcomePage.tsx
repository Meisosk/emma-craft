import { Box, Button, Typography } from "@mui/material";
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
      <Box
        sx={{
          backgroundColor: "background.default",
          minHeight: "calc(100vh - 25px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Box sx={{ display: "flex", flexDirection: "column" }}>
          <Typography variant="h4" sx={{ color: "primary.main" }}>
            Welcome to Emma Craft!
          </Typography>

          <Button
            onClick={() =>
              trackEvent("cta_click", "/", { label: "Get Started" })
            }
          >
            Get Started
          </Button>
        </Box>
      </Box>
      <Footer />
    </Box>
  );
}

export default WelcomePage;
