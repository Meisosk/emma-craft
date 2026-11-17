import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  optimizeDeps: {
    exclude: mode === "test" ? [] : ["sosk-ui-lib"],
    include: [
      "react-dom/client",
      "@mui/material/styles",
      "recharts",
      "@emotion/styled",
      "@emotion/react",
      "@mui/icons-material/EditOutlined",
      "@mui/icons-material/FavoriteBorder",
      "@mui/icons-material/StorefrontOutlined",
    ],
  },
  resolve: {
    dedupe: [
      "react",
      "react-dom",
      "@emotion/react",
      "@emotion/styled",
      "@mui/material",
    ],
  },
}));
