import { lstatSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const uiLibLinked =
  lstatSync(new URL("./node_modules/sosk-ui-lib", import.meta.url), {
    throwIfNoEntry: false,
  })?.isSymbolicLink() ?? false;

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  optimizeDeps: {
    exclude: mode !== "test" && uiLibLinked ? ["sosk-ui-lib"] : [],
    include: [
      "react-dom/client",
      "@mui/material/styles",
      "recharts",
      "@emotion/styled",
      "@emotion/react",
      "@mui/icons-material/EditOutlined",
      "@mui/icons-material/FavoriteBorder",
      "@mui/icons-material/StorefrontOutlined",
      "browser-image-compression",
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
