import { defineConfig } from "@playwright/test";
const baseURL = "http://127.0.0.1:5198";
export default defineConfig({
  testDir: "./e2e",
  use: { baseURL, channel: process.env.PLAYWRIGHT_CHANNEL || undefined },
  webServer: {
    command: "npx vite preview --host 127.0.0.1 --port 5198 --strictPort",
    url: baseURL,
  },
});
