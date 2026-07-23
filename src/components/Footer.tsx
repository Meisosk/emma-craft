import { alpha, Box, Typography } from "@mui/material";

function Footer() {
  return (
    <Box
      component="footer"
      sx={{
        display: "flex",
        justifyContent: "flex-end",
        borderTop: 1,
        borderColor: "secondary.main",
        backgroundColor: (theme) => alpha(theme.palette.secondary.main, 0.35),
      }}
    >
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        © 2026 Meir Soskil
      </Typography>
    </Box>
  );
}

export default Footer;
