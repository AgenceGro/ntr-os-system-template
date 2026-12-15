import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

const SHELL_SHARED_IMPORTS: Record<string, string> = {
  react: "/shared/react.js",
  "react/jsx-runtime": "/shared/react-jsx-runtime.js",
  "react-dom": "/shared/react-dom.js",
  "react-dom/client": "/shared/react-dom-client.js",
  "@ntr-os/sdk": "/shared/ntr-sdk.js",
  "@ntr-os/ui": "/shared/ntr-ui.js",
  "@ntr-os/preview": "/shared/ntr-preview.js",
};

const SHELL_EXTERNALS = Object.keys(SHELL_SHARED_IMPORTS);

/**
 * Resolves the gateway mount prefix (/assets/systems/<12-hex-hash>/) for Vite dev mode
 * without requiring shell-specific env sourcing (works identically on Windows, macOS, and Linux).
 */
function resolveDevUiBase(): string {
  const fromEnv = process.env.NTR_DEV_UI_BASE?.trim();
  if (fromEnv) return fromEnv.endsWith("/") ? fromEnv : `${fromEnv}/`;

  const envFile = path.resolve(__dirname, "../.ntr-dev/system.env");
  if (fs.existsSync(envFile)) {
    const content = fs.readFileSync(envFile, "utf8");
    const match = content.match(/^NTR_DEV_UI_BASE=(.+)$/m);
    if (match?.[1]?.trim()) {
      const val = match[1].trim();
      return val.endsWith("/") ? val : `${val}/`;
    }
  }

  const manifestFile = path.resolve(__dirname, "../system.ntr.yaml");
  if (fs.existsSync(manifestFile)) {
    const content = fs.readFileSync(manifestFile, "utf8");
    const match = content.match(/^\s*id:\s*["']?([^"'\s#]+)["']?/m);
    if (match?.[1]) {
      const hash = crypto.createHash("sha256").update(match[1]).digest("hex").slice(0, 12);
      return `/assets/systems/${hash}/`;
    }
  }

  return "/";
}

/**
 * Resolves NTR-OS Shell shared singletons directly to the Shell's /shared/*.js ESM modules
 * during `vite serve` so the System shares the exact host React, @ntr-os/sdk, and @ntr-os/ui
 * instances behind ntr-gateway without Vite trying to bundle virtual @ntr-os/* packages.
 */
function ntrShellDevExternals(devBase: string): Plugin {
  const excluded = new Set([...SHELL_EXTERNALS, "react/jsx-dev-runtime"]);
  const prefixedShared = `${devBase}shared/`;
  return {
    name: "ntr-shell-dev-externals",
    apply: "serve",
    enforce: "pre",
    configResolved(config) {
      if (config.optimizeDeps?.include) {
        config.optimizeDeps.include = config.optimizeDeps.include.filter((dep) => {
          const base = dep.split(">").pop()?.trim() ?? dep;
          return !excluded.has(base);
        });
      }
    },
    resolveId(id) {
      const sharedUrl = SHELL_SHARED_IMPORTS[id];
      if (sharedUrl) {
        return { id: sharedUrl, external: true };
      }
      return null;
    },
    configureServer(server) {
      if (prefixedShared === "/shared/") return;
      // Vite's import-analysis prepends `base` to leading-'/' externals (/assets/systems/<hash>/shared/*).
      // Strip the base prefix back to root /shared/* so the browser reuses the Shell's exact singleton module cache.
      server.middlewares.use((_req, res, next) => {
        const origEnd = res.end.bind(res);
        res.end = function (chunk?: any, encoding?: any, cb?: any) {
          const ct = String(res.getHeader("content-type") ?? "");
          if (chunk && (ct.includes("javascript") || ct.includes("ecmascript"))) {
            const str = Buffer.isBuffer(chunk) ? chunk.toString("utf8") : String(chunk);
            if (str.includes(prefixedShared)) {
              const rewritten = str.split(prefixedShared).join("/shared/");
              res.setHeader("content-length", Buffer.byteLength(rewritten));
              return origEnd(rewritten, "utf8", typeof encoding === "function" ? encoding : cb);
            }
          }
          return origEnd(chunk, encoding, cb);
        } as typeof res.end;
        next();
      });
    },
  };
}

// Compiles the System's React + TypeScript UI into a static ESM micro-frontend bundle
// externalizing shared Shell singletons via Core Shell's <script type="importmap">
// (react, react/jsx-runtime, react-dom, react-dom/client, @ntr-os/ui, @ntr-os/sdk).
export default defineConfig(({ command }) => {
  const devBase = command === "serve" ? resolveDevUiBase() : "/";
  return {
  base: devBase,
  // In serve mode, rely on Vite's built-in esbuild automatic JSX transform (jsxDev: false)
  // rather than @vitejs/plugin-react Fast Refresh, because System ESM modules are dynamically
  // imported into the NTR-OS Shell (which does not inject Vite's window.$RefreshReg$ preamble).
  plugins: command === "serve" ? [ntrShellDevExternals(devBase)] : [react()],
  esbuild: command === "serve" ? { jsx: "automatic", jsxDev: false } : undefined,
  define: {
    "process.env.NODE_ENV": JSON.stringify(command === "serve" ? "development" : "production"),
  },
  optimizeDeps: {
    exclude: [...SHELL_EXTERNALS, "react/jsx-dev-runtime"],
  },
  server: {
    port: 5174,
    strictPort: true,
    cors: true,
    host: true,
    allowedHosts: true,
  },
  build: {
    outDir: "dist",
    lib: {
      entry: "src/index.tsx",
      formats: ["es"],
      fileName: () => "entry.js",
    },
    rollupOptions: {
      external: SHELL_EXTERNALS,
    },
  },
  };
});
