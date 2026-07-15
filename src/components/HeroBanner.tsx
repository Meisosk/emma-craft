import { Box, Button, Typography } from "@mui/material";
import bowlImage from "../assets/hero bowl.jpg";

function HeroBanner() {
  return (
    <Box
      sx={{
        minHeight: "60vh",
        display: "flex",
        justifyContent: "center",
        alignItems: "center",
        bgcolor: "background.paper",
        px: 3,
      }}
    >
      <Box
        sx={{
          width: "100%",
          maxWidth: 1200,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Box sx={{ maxWidth: 550 }}>
          <Box>
            <Typography variant="h2" sx={{ color: "primary.main", mb: 2 }}>
              Find the Perfect Gift for Every Occasion
            </Typography>

            <Typography variant="h6" sx={{ color: "text.secondary" }}>
              Discover unique and thoughtful gifts that will make your loved
              ones smile. From personalized treasures to timeless classics, we
              have something special for everyone.
            </Typography>
          </Box>
          <Box sx={{ display: "flex", gap: 2, marginTop: 2 }}>
            <Button variant="contained">Button A</Button>
            <Button variant="outlined">Button B</Button>
          </Box>
        </Box>

        <Box sx={{ maxWidth: 550 }}>
          <Box
            component="img"
            src={bowlImage}
            alt="Personalized gift bowl"
            sx={{
              width: "100%",
              height: "auto",
              maxHeight: "400px",
              borderRadius: 2,
              objectFit: "cover",
              boxShadow: 4,
            }}
          />
        </Box>
      </Box>
    </Box>
  );
}

export default HeroBanner;
