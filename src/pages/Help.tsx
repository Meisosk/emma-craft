import { Link as RouterLink } from "react-router-dom";
import { Box, Container, Link, Stack, Typography } from "@mui/material";
import { useTrackPageView } from "../hooks/useTrackPageView";
import { useScrollToHash } from "../hooks/useScrollToHash";
import {
  CONTACT_SECTION_ID,
  HELP_ORDERING_ID,
  HELP_PICKUP_ID,
} from "../lib/constants";

export default function Help() {
  useTrackPageView("/help");
  useScrollToHash();

  return (
    <Container
      maxWidth="lg"
      sx={{
        display: "grid",
        gridTemplateColumns: { md: "minmax(0, 1fr) 380px" },
        alignItems: "center",
        gap: { xs: 3, md: 7 },
        py: { xs: 4, md: 7 },
      }}
    >
      <Box>
        <Typography variant="h2" component="h1">
          Ordering and pickup
        </Typography>

        <Stack spacing={5} sx={{ mt: 4 }}>
          <Box component="section" id={HELP_ORDERING_ID}>
            <Typography variant="h3" component="h2">
              How ordering works
            </Typography>
            <Stack
              component="ol"
              spacing={1}
              sx={{ mt: 2, mb: 0, pl: 3, maxWidth: "62ch" }}
            >
              <li>Browse the shop and add the items you'd like to your cart.</li>
              <li>
                Open your cart and proceed to the order request. Add photos or
                describe what you'd like for each item, then send it with your
                name and email.
              </li>
              <li>
                Emma emails you to confirm the details and arrange payment and
                pickup.
              </li>
            </Stack>
            <Typography color="text.secondary" sx={{ mt: 2 }}>
              Nothing is paid online.
            </Typography>
          </Box>

          <Box component="section" id={HELP_PICKUP_ID}>
            <Typography variant="h3" component="h2">
              Pickup and payment
            </Typography>
            <Typography sx={{ mt: 2, maxWidth: "62ch" }}>
              There is no online checkout. After you send a request, Emma will
              contact you to arrange payment and pickup in person.
            </Typography>
            <Typography sx={{ mt: 2 }}>
              Have a question first?{" "}
              <Link component={RouterLink} to={`/#${CONTACT_SECTION_ID}`}>
                Send Emma a message
              </Link>
              .
            </Typography>
          </Box>
        </Stack>
      </Box>
      <Box
        component="img"
        src="/undraw_order-delivered_gy61.svg"
        alt=""
        sx={{
          width: "100%",
          maxWidth: { xs: 260, md: "none" },
          height: "auto",
          justifySelf: "center",
        }}
      />
    </Container>
  );
}
