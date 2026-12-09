import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Compiles the System's React + TypeScript UI into a static ESM micro-frontend bundle
// externalizing shared Shell singletons via Core Shell's <script type="importmap">
// (react, react/jsx-runtime, react-dom, react-dom/client, @ntr-os/ui, @ntr-os/sdk).
export default defineConfig({
  plugins: [react()],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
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
      external: [
        "react",
        "react/jsx-runtime",
        "react-dom",
        "react-dom/client",
        "@ntr-os/ui",
        "@ntr-os/sdk",
      ],
    },
  },
});
