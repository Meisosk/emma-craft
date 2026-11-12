import { useEffect } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import { Box } from "@mui/material";
import { useTrackPageView } from "../hooks/useTrackPageView";
import { HeroBanner } from "sosk-ui-lib";
import bowlImage from "../assets/hero bowl.jpg";
import { Products } from "../components/Products";
import ContactSection from "../components/ContactForm";

export const PRODUCTS_SECTION_ID = "products";

function useScrollToHash() {
  const { hash, key } = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    if (navigationType === "POP") return;
    const target = hash ? document.getElementById(hash.slice(1)) : null;
    if (!target) return;
    const scroll = () => target.scrollIntoView({ behavior: "smooth" });
    scroll();
    const imagesAbove = Array.from(document.images).filter(
      (img) =>
        !img.complete &&
        img.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING
    );
    imagesAbove.forEach((img) =>
      img.addEventListener("load", scroll, { once: true })
    );
    return () =>
      imagesAbove.forEach((img) => img.removeEventListener("load", scroll));
  }, [hash, key, navigationType]);
}

function WelcomePage() {
  useTrackPageView("/");
  useScrollToHash();

  return (
    <Box>
      <HeroBanner
        title="Find the Perfect Gift for Every Occasion"
        subtitle="Discover unique and thoughtful gifts that will make your loved ones smile. From personalized treasures to timeless classics, we have something special for everyone."
        imageSrc={bowlImage}
        imageAlt="Personalized gift bowl"
      />
      <Box id={PRODUCTS_SECTION_ID} sx={{ scrollMarginTop: { xs: 72, sm: 80 } }}>
        <Products />
      </Box>
      <ContactSection />
    </Box>
  );
}

export default WelcomePage;
