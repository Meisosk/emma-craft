import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Container } from "@mui/material";
import { useTrackPageView } from "../hooks/useTrackPageView";
import { useScrollToHash } from "../hooks/useScrollToHash";
import FavoriteBorderIcon from "@mui/icons-material/FavoriteBorder";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import StorefrontOutlinedIcon from "@mui/icons-material/StorefrontOutlined";
import { FeatureList, HeroBanner } from "sosk-ui-lib";
import bowlImage from "../assets/hero bowl.jpg";
import { Products } from "../components/Products";
import ShopByCategory from "../components/ShopByCategory";
import UpcomingMarkets from "../components/UpcomingMarkets";
import ContactSection from "../components/ContactForm";
import { useProducts } from "../hooks/useProducts";
import { CONTACT_SECTION_ID, PRODUCTS_SECTION_ID } from "../lib/constants";

const HIGHLIGHTS = [
  {
    icon: <FavoriteBorderIcon fontSize="small" />,
    title: "Handmade by Emma",
    text: "Every item is made by hand.",
  },
  {
    icon: <EditOutlinedIcon fontSize="small" />,
    title: "Made to order",
    text: "Send a request and Emma makes it for you.",
  },
  {
    icon: <StorefrontOutlinedIcon fontSize="small" />,
    title: "Local pickup",
    text: "Payment and pickup are arranged in person.",
  },
];

function WelcomePage() {
  useTrackPageView("/");
  useScrollToHash();
  const productsState = useProducts();

  return (
    <Box>
      <HeroBanner
        eyebrow="Handmade gifts"
        title="Welcome to my shop!"
        subtitle="Everything is made-to-order with care in Silver Spring, MD! Shop below to find the perfect piece for you (or someone else!), then put in an order request and I’ll be in touch about payment and pickup/shipping. I hope to hear from you soon!"
        imageSrc={bowlImage}
        imageAlt="Personalized gift bowl"
        imagePosition="left"
        align="left"
        background="background.tint"
        minHeight="auto"
        maxWidth={1152}
        actions={
          <>
            <Button
              component={RouterLink}
              to={`/#${PRODUCTS_SECTION_ID}`}
              variant="contained"
              size="large"
            >
              Shop now
            </Button>
            <Button
              component={RouterLink}
              to={`/#${CONTACT_SECTION_ID}`}
              variant="outlined"
              size="large"
            >
              Message Me
            </Button>
          </>
        }
        slotProps={{
          root: { sx: { py: { xs: 3.5, md: 6.5 } } },
          image: {
            sx: {
              aspectRatio: "4 / 3",
              maxHeight: { xs: "none", sm: "none", md: "none" },
              borderRadius: 1,
              boxShadow: "none",
            },
          },
          title: {
            variant: "h1",
            component: "h1",
            sx: { color: "text.primary" },
          },
          subtitle: {
            variant: "body1",
            sx: { maxWidth: "50ch", fontSize: 17 },
          },
        }}
      />
      <ShopByCategory products={productsState.products} />
      <Container
        component="section"
        id={PRODUCTS_SECTION_ID}
        maxWidth="lg"
        sx={{ py: { xs: 5, md: 6.5 } }}
      >
        <Products state={productsState} />
      </Container>
      <FeatureList items={HIGHLIGHTS} background="background.tint" />
      <UpcomingMarkets />
      <ContactSection />
    </Box>
  );
}

export default WelcomePage;
