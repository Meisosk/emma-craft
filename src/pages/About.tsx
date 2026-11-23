import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Container, Stack, Typography } from "@mui/material";
import { useTrackPageView } from "../hooks/useTrackPageView";
import bowlImage from "../assets/hero bowl.jpg";
import { CONTACT_SECTION_ID, PRODUCTS_SECTION_ID } from "../lib/constants";

export default function About() {
  useTrackPageView("/about");

  return (
    <Container
      maxWidth="lg"
      sx={{
        display: "grid",
        gridTemplateColumns: { md: "minmax(0, 1fr) minmax(0, 1fr)" },
        alignItems: "center",
        gap: { xs: 3.5, md: 7 },
        py: { xs: 4, md: 7 },
      }}
    >
      <Box
        component="img"
        src={bowlImage}
        alt="Personalized gift bowl"
        sx={{
          display: "block",
          width: "100%",
          aspectRatio: "4 / 3",
          objectFit: "cover",
          borderRadius: 1,
        }}
      />
      <Box>
        <Typography variant="h2" component="h1">
          Meet Emma
        </Typography>
        <Stack spacing={2} sx={{ mt: 3, maxWidth: "58ch" }}>
          <Typography>
            Hi, I'm Emma. Everything in this shop is handmade by me, one piece
            at a time.
          </Typography>
          <Typography>
            Most of what you see here is made to order. When you send a request,
            I make your items just for you, so there's room to add a name, pick
            your colors or plan around a special date.
          </Typography>
          <Typography>
            Have an idea that isn't in the shop? I love custom orders. Send me a
            message and tell me what you have in mind.
          </Typography>
        </Stack>
        <Stack direction="row" useFlexGap sx={{ flexWrap: "wrap", gap: 1.5, mt: 4 }}>
          <Button
            component={RouterLink}
            to={`/#${PRODUCTS_SECTION_ID}`}
            variant="contained"
            size="large"
          >
            Browse the shop
          </Button>
          <Button
            component={RouterLink}
            to={`/#${CONTACT_SECTION_ID}`}
            variant="outlined"
            size="large"
          >
            Send me a message
          </Button>
        </Stack>
      </Box>
    </Container>
  );
}
