import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Compiles the System's React + TypeScript UI into a static ESM micro-frontend bundle
// externalizing shared Shell singletons (react, react-dom, @ntr-os/ui, @ntr-os/sdk).
export default defineConfig({
  plugins: [react()],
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
