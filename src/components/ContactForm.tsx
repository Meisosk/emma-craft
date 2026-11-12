import { Box, Stack, Typography } from "@mui/material";
import { alpha } from "@mui/material/styles";
import PhoneIcon from "@mui/icons-material/Phone";
import EmailIcon from "@mui/icons-material/Email";
import emailjs from "@emailjs/browser";
import { ContactForm, ContactFormData } from "sosk-ui-lib";
import { trackEvent } from "../hooks/useTrackEvent";
import { CONTACT_MESSAGE_SENT_EVENT } from "../lib/analytics";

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
    <Box
      id="contact"
      sx={(theme) => ({
        display: "flex",
        flexDirection: { xs: "column", sm: "row" },
        gap: 4,
        borderRadius: 2,
        p: { xs: 3, sm: 4 },
        background: `linear-gradient(to bottom, ${alpha(
          theme.palette.primary.main,
          0.25
        )}, ${alpha(theme.palette.secondary.main, 0.45)})`,
        boxShadow: `5px 5px 250px ${alpha(theme.palette.primary.main, 0.22)}`,
      })}
    >
      <Box sx={{ flex: 1 }}>
        <Typography variant="h4" sx={{ fontWeight: "bold" }} gutterBottom>
          Contact Us
        </Typography>
        <Typography variant="body1" sx={{ mb: 3, color: "text.primary" }}>
          Have a question about a product, want to place an order, or need
          assistance? Send us a message and we'll get back to you as soon as
          possible. We also accept custom order inquiries and can arrange
          payment and pickup in person.
        </Typography>
        <Stack spacing={2}>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <PhoneIcon sx={{ color: "primary.main" }} />
            <Typography>(240)-676-0834</Typography>
          </Stack>
          <Stack direction="row" spacing={2} sx={{ alignItems: "center" }}>
            <EmailIcon sx={{ color: "primary.main" }} />
            <Typography
              component="a"
              href="mailto:Emma.r.loshin@gmail.com"
              sx={{ color: "primary.main" }}
            >
              Emma.r.loshin@gmail.com
            </Typography>
          </Stack>
        </Stack>
      </Box>

      <Box sx={{ flex: 1 }}>
        <ContactForm onSubmit={handleContactSubmit} />
      </Box>
    </Box>
  );
}
