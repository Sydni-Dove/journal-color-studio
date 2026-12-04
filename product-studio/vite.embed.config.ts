import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The Feeler Journal pages as one script for Journal Color Studio (repository root: vendor/feeler/).
export default defineConfig({
  plugins: [react()],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    lib: { entry: "src/embed/feelerEmbed.tsx", name: "FeelerEmbedBundle", formats: ["iife"], fileName: () => "feeler-embed.js" },
    outDir: "../vendor/feeler",
    // The folder also holds feeler-studio.js/.css (written by hand): the build must never empty it.
    emptyOutDir: false,
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    rollupOptions: { output: { assetFileNames: (a) => (a.name?.endsWith(".css") ? "feeler-embed.css" : "fonts/[name][extname]") } },
  },
});
