import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The Feeler Journal pages as one script for Journal Color Studio (repository root: vendor/feeler/).
export default defineConfig({
  plugins: [react()],
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    lib: { entry: "src/embed/feelerEmbed.tsx", name: "FeelerEmbedBundle", formats: ["iife"], fileName: () => "feeler-embed.js" },
    outDir: "../vendor/feeler",
    emptyOutDir: true,
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    rollupOptions: { output: { assetFileNames: (a) => (a.name?.endsWith(".css") ? "feeler-embed.css" : "fonts/[name][extname]") } },
  },
});
