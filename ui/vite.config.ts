import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Compiles the System's React + TypeScript UI into a static ESM micro-frontend bundle
// externalizing shared Shell singletons (react, react-dom, @ntr-os/ui, @ntr-os/sdk).
// In local dev (`ntr dev up`), ntr-gateway reverse-proxies /assets/systems/<hash>/ to :5174
// so edits hot-reload live inside the mounted NTR-OS Core Web Shell.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5174,
    strictPort: true,
    cors: true,
    host: true,
  },
  build: {
    outDir: "dist",
    lib: {
      entry: "src/index.tsx",
      formats: ["es"],
      fileName: () => "entry.js",
    },
    rollupOptions: {
      external: ["react", "react-dom", "@ntr-os/ui", "@ntr-os/sdk"],
    },
  },
});
