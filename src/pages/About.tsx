import { Link as RouterLink } from "react-router-dom";
import { Box, Button, Container, Stack, Typography } from "@mui/material";
import { useTrackPageView } from "../hooks/useTrackPageView";
import emmaAbout from "../assets/emmaabout.jpg";
import { CONTACT_SECTION_ID, PRODUCTS_SECTION_ID } from "../lib/constants";

export default function About() {
  useTrackPageView("/about");

  return (
    <Container
      maxWidth="lg"
      sx={{
        display: "grid",
        gridTemplateColumns: { md: "minmax(0, 1fr) minmax(0, 2fr)" },
        alignItems: "center",
        gap: { xs: 3.5, md: 7 },
        py: { xs: 4, md: 7 },
      }}
    >
      <Box
        component="img"
        src={emmaAbout}
        alt="Personalized gift bowl"
        sx={{
          display: "block",
          width: "100%",
          aspectRatio: "3 / 4",
          objectFit: "cover",
          borderRadius: 1,
        }}
      />
      <Box>
        <Typography variant="h2" component="h1">
          Meet Emma
        </Typography>
        <Stack spacing={2} sx={{ mt: 3, maxWidth: "100%" }}>
          <Typography>
            Hi! I'm Emma. Everything in this shop is handmade by me, one piece
            at a time.
          </Typography>
          <Typography>
            Growing up, I always loved arts and crafts. Throughout school, my
            basement “studio” was my favorite place to be, and I often spent
            hours there at a time - cutting, gluing, bedazzling. During the
            Covid-19 pandemic, while chaos erupted throughout the world, I found
            solace in the creative outlet of my small table. I'd run downstairs
            after Zoom classes were over (and may even have conducted a few
            online classes while making earrings . . .) and wouldn't leave until
            the idea I'd had in my head was executed in front of me. After the
            pandemic, I found that although many people's Covid hobbies fizzled
            out, crafting stuck with me as it had followed me my whole life.
            Now, many years later, I'm more equipped with crafting methods and
            mediums - like epoxy resin, resincrete, papercrafting, sublimation,
            sticker-making, and more - but the time I spend in my studio is
            still my favorite time of the day.
          </Typography>
          <Typography>
            If you want to support my dream of being able to run my small
            business full time, please consider purchasing a custom-made piece
            so I can keep doing what I love :)
          </Typography>
        </Stack>
        <Stack
          direction="row"
          useFlexGap
          sx={{ flexWrap: "wrap", gap: 1.5, mt: 4 }}
        >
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
