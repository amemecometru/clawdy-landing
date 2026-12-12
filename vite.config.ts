import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";
import tailwindcss from "@tailwindcss/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import agents from "agents/vite";
import codemode from "@cloudflare/codemode/vite";

export default defineConfig({
  // agents() and codemode() must come BEFORE cloudflare() so their
  // exports are available when the Cloudflare plugin bundles the Worker.
  plugins: [react(), tailwindcss(), agents(), codemode(), cloudflare()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "./shared"),
    },
  },
  build: {
    chunkSizeWarningLimit: 10000,
  },
});
