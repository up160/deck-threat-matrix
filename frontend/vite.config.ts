import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { relaxCspForDev } from "./src/devCsp";
export default defineConfig({
  base: "./",
  plugins: [
    react(),
    {
      name: "dev-only-relaxed-csp",
      apply: "serve",
      transformIndexHtml: relaxCspForDev,
    },
  ],
  server: { host: "127.0.0.1" },
  preview: { host: "127.0.0.1" },
});
