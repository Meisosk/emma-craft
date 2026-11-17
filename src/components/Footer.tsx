import { Typography } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import { SiteFooter } from "sosk-ui-lib";
import { BRAND_FONT } from "../theme/theme";
import {
  CONTACT_EMAIL,
  CONTACT_SECTION_ID,
  HELP_ORDERING_ID,
  HELP_PICKUP_ID,
  PRODUCTS_SECTION_ID,
  SHOP_NAME,
} from "../lib/constants";

function Footer() {
  return (
    <SiteFooter
      brand={
        <Typography
          sx={{
            fontFamily: BRAND_FONT,
            fontSize: 28,
            fontStyle: "italic",
            fontWeight: 600,
            lineHeight: 1.1,
          }}
        >
          {SHOP_NAME}
        </Typography>
      }
      description="Handmade gifts and home pieces, made with care."
      columns={[
        {
          title: "Shop",
          items: [
            <RouterLink to={`/#${PRODUCTS_SECTION_ID}`}>All products</RouterLink>,
            <RouterLink to={`/#${CONTACT_SECTION_ID}`}>Custom orders</RouterLink>,
          ],
        },
        {
          title: "Help",
          items: [
            <RouterLink to={`/help#${HELP_ORDERING_ID}`}>
              How ordering works
            </RouterLink>,
            <RouterLink to={`/help#${HELP_PICKUP_ID}`}>
              Pickup and payment
            </RouterLink>,
          ],
        },
        {
          title: "Contact",
          wide: true,
          items: [
            <RouterLink to={`/#${CONTACT_SECTION_ID}`}>
              Send me a message
            </RouterLink>,
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>,
          ],
        },
      ]}
      bottom="© 2026 Meir Soskil"
      bottomAlign="right"
      colors={{
        background: "footer.background",
        text: "footer.text",
        heading: "footer.heading",
        divider: "footer.divider",
      }}
    />
  );
}

export default Footer;
