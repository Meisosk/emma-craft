import { AppBar, Link, Toolbar } from "@mui/material";
import { Link as RouterLink } from "react-router-dom";

export const SHOP_NAME = "Emma Craft";

export default function Header() {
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
      <Toolbar sx={{ gap: 2 }}>
        <Link
          component={RouterLink}
          to="/"
          variant="h6"
          color="inherit"
          underline="none"
          noWrap
          sx={{ fontWeight: 700, flexGrow: 1, minWidth: 0 }}
        >
          {SHOP_NAME}
        </Link>
        {/* The cart icon (EC-003) goes here, on the right. */}
      </Toolbar>
    </AppBar>
  );
}
