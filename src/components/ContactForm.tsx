import { Box, Container, Link, Typography } from "@mui/material";
import { ContactForm, ContactFormData, DetailList } from "sosk-ui-lib";
import { trackEvent } from "../hooks/useTrackEvent";
import { CONTACT_MESSAGE_SENT_EVENT } from "../lib/analytics";
import { sendContactMessage } from "../lib/contactMessages";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  CONTACT_SECTION_ID,
  CONTACT_SUBJECTS,
  MAX_MESSAGE_PHOTOS,
} from "../lib/constants";

const handleContactSubmit = (data: ContactFormData, photos: Blob[]) =>
  sendContactMessage(data, photos).then(() =>
    trackEvent(CONTACT_MESSAGE_SENT_EVENT, "/")
  );

export default function ContactSection() {
  return (
    <Container
      component="section"
      id={CONTACT_SECTION_ID}
      maxWidth="lg"
      sx={{
        display: "grid",
        gridTemplateColumns: { md: "1fr 1fr" },
        gap: { xs: 3.5, md: 7 },
        py: { xs: 6, md: 8 },
      }}
    >
      <Box>
        <Typography variant="h3" component="h2">
          Contact me
        </Typography>
        <Typography
          color="text.secondary"
          sx={{ mt: 1.25, maxWidth: "44ch" }}
        >
          Questions, orders and custom requests are all welcome. I'll get back
          to you as soon as I can.
        </Typography>
        <DetailList
          items={[
            { label: "Phone", value: CONTACT_PHONE },
            {
              label: "Email",
              value: (
                <Link href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</Link>
              ),
            },
          ]}
          sx={{ mt: 2.25 }}
        />
      </Box>

      <Box
        sx={{
          p: 3,
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
          bgcolor: "background.surface",
        }}
      >
        <ContactForm
          onSubmit={handleContactSubmit}
          subjectOptions={CONTACT_SUBJECTS}
          maxPhotos={MAX_MESSAGE_PHOTOS}
        />
      </Box>
    </Container>
  );
}
