import { AppBar, Box, Container, Link, Stack } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";
import CartButton from "./CartButton";
import ShopSearch from "./ShopSearch";
import { BRAND_FONT } from "../theme/theme";
import { CONTACT_SECTION_ID, SHOP_NAME, SHOP_TAGLINE } from "../lib/constants";

export default function Header(props: { wide: boolean }) {
  const { wide } = props;
  return (
    <AppBar
      component="header"
      position="static"
      elevation={0}
      sx={{
        bgcolor: "background.paper",
        color: "text.primary",
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      <Container
        maxWidth="lg"
        sx={{
          display: "grid",
          gridTemplateColumns: wide ? "1fr auto 1fr" : "1fr auto",
          alignItems: "center",
          columnGap: wide ? 2.5 : 1.5,
          py: wide ? 2.5 : 1.5,
        }}
      >
        {wide && <ShopSearch sx={{ maxWidth: 320 }} />}
        <Link
          component={RouterLink}
          to="/"
          color="inherit"
          underline="none"
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: wide ? "center" : "flex-start",
            minWidth: 0,
          }}
        >
          <Box
            component="span"
            sx={{
              fontFamily: BRAND_FONT,
              fontStyle: "italic",
              fontWeight: 600,
              fontSize: {
                xs: "clamp(1rem, calc(11.7vw - 1.35rem), 1.5rem)",
                sm: "clamp(1.875rem, 3.8vw, 2.5rem)",
              },
              lineHeight: 1,
              whiteSpace: "nowrap",
            }}
          >
            {SHOP_NAME}
          </Box>
          <Box
            component="span"
            aria-hidden
            sx={{
              mt: 0.5,
              color: "text.secondary",
              fontSize: 11,
              letterSpacing: "0.24em",
              textTransform: "uppercase",
            }}
          >
            {SHOP_TAGLINE}
          </Box>
        </Link>
        <Stack
          direction="row"
          spacing={wide ? 2.5 : 1.5}
          sx={{ alignItems: "center", justifyContent: "flex-end" }}
        >
          <Link
            component={RouterLink}
            to="/"
            color="inherit"
            underline="hover"
            sx={{ fontWeight: 600 }}
          >
            Home
          </Link>
          <Link
            component={RouterLink}
            to="/about"
            color="inherit"
            underline="hover"
            sx={{ fontWeight: 600 }}
          >
            About
          </Link>
          {wide && (
            <Link
              component={RouterLink}
              to={`/#${CONTACT_SECTION_ID}`}
              color="inherit"
              underline="hover"
              sx={{ fontWeight: 600 }}
            >
              Contact
            </Link>
          )}
          <CartButton />
        </Stack>
      </Container>
    </AppBar>
  );
}
