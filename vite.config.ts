import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    exclude: ["sosk-ui-lib"],
    include: [
      "react-dom/client",
      "@mui/material/styles",
      "recharts",
      "@emotion/styled",
      "@emotion/react",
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
});
