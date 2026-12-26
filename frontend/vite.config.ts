import react from "@vitejs/plugin-react";
import { configDefaults } from "vitest/config";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  test: { exclude: [...configDefaults.exclude, "e2e/**"] },
  server: {
    proxy: {
      // Keep the Host header (no changeOrigin) so it matches the browser's
      // Origin and passes the backend's same-origin check.
      "/api": { target: "http://127.0.0.1:8080", ws: true, xfwd: true },
    },
  },
});
