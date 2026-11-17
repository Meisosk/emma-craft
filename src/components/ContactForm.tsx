import { Box, Container, Link, Typography } from "@mui/material";
import emailjs from "@emailjs/browser";
import { ContactForm, ContactFormData, DetailList } from "sosk-ui-lib";
import { trackEvent } from "../hooks/useTrackEvent";
import { CONTACT_MESSAGE_SENT_EVENT } from "../lib/analytics";
import {
  CONTACT_EMAIL,
  CONTACT_PHONE,
  CONTACT_SECTION_ID,
} from "../lib/constants";

const SERVICE_ID = import.meta.env.VITE_EMAILJS_SERVICE_ID;
const TEMPLATE_ID = import.meta.env.VITE_EMAILJS_TEMPLATE_ID;
const PUBLIC_KEY = import.meta.env.VITE_EMAILJS_PUBLIC_KEY;

const handleContactSubmit = (data: ContactFormData) =>
  emailjs
    .send(
      SERVICE_ID,
      TEMPLATE_ID,
      {
        from_name: data.name,
        from_email: data.email,
        subject: data.subject,
        message: data.message,
      },
      PUBLIC_KEY
    )
    .then(() => trackEvent(CONTACT_MESSAGE_SENT_EVENT, "/"));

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
        <ContactForm onSubmit={handleContactSubmit} />
      </Box>
    </Container>
  );
}
