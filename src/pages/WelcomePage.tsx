import { Box } from "@mui/material";
import { useTrackPageView } from "../hooks/useTrackPageView";
import { HeroBanner } from "sosk-ui-lib";
import bowlImage from "../assets/hero bowl.jpg";
import { Products } from "../components/Products";
import ContactSection from "../components/ContactForm";

function WelcomePage() {
  useTrackPageView("/");

  return (
    <Box>
      <HeroBanner
        title="Find the Perfect Gift for Every Occasion"
        subtitle="Discover unique and thoughtful gifts that will make your loved ones smile. From personalized treasures to timeless classics, we have something special for everyone."
        imageSrc={bowlImage}
        imageAlt="Personalized gift bowl"
      />
      <Products />
      <ContactSection />
    </Box>
  );
}

export default WelcomePage;
