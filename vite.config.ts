import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwind()],
  server: {
    proxy: {
      "/api": {
        target:
          loadEnv(mode, ".", "API_URL").API_URL || "http://127.0.0.1:5080",
        ws: true,
      },
    },
  },
}));
