import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Relative base so the built site works from any static host path,
// including a project subpath (e.g. GitHub Pages /<repo>/).
export default defineConfig({
  base: "./",
  plugins: [react(), tailwindcss()],
});
