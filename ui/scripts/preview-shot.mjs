#!/usr/bin/env node
/**
 * NTR-OS System Zero-Dependency Headless Preview Screenshot & Geometry Audit CLI
 *
 * Connects to your running `make dev` NTR-OS instance (default http://localhost:8080),
 * renders any colocated `*.preview.tsx` fixture under `/__preview` in native
 * `prefers-reduced-motion: reduce` at 2x Retina DPI, runs `window.__NTR_AUDIT__()`,
 * and saves full-page + per-state cropped PNGs.
 *
 * Usage:
 *   pnpm preview:shot starter-items
 *   pnpm preview:shot starter-items --themes=light,dark --locales=en,fr --strict
 *   pnpm preview:shot starter-items --url=http://localhost:8080 --path=/systems/starter/__preview
 *   pnpm preview:shot --list
 */

import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = path.resolve(__dirname, "..");

function resolveDefaultPreviewPath() {
  const manifestPath = path.resolve(PKG_ROOT, "../system.ntr.yaml");
  if (fs.existsSync(manifestPath)) {
    const content = fs.readFileSync(manifestPath, "utf8");
    const routeMatch = content.match(/^\s*base_path:\s*["']?([^"'\s#]+)["']?/m);
    if (routeMatch?.[1]) {
      const base = routeMatch[1].replace(/\/+$/, "");
      return `${base}/__preview`;
    }
    const idMatch = content.match(/^\s*id:\s*["']?([^"'\s#]+)["']?/m);
    if (idMatch?.[1]) {
      const slug = idMatch[1].split("/").pop();
      if (slug) return `/${slug}/__preview`;
    }
  }
  return "/__preview";
}

function parseArgs(argv) {
  const opts = {
    id: "",
    list: false,
    url: process.env.NTR_DEV_URL || "http://localhost:8080",
    pathPrefix: resolveDefaultPreviewPath(),
    themes: ["light", "dark"],
    locales: ["en"],
    width: 1440,
    height: 900,
    dpr: 2,
    states: true,
    state: "",
    chrome: "0",
    out: path.join(os.tmpdir(), "ntr-preview-shots"),
    strict: false,
    json: false,
  };

  for (const raw of argv) {
    if (raw === "--list") opts.list = true;
    else if (raw === "--states") opts.states = true;
    else if (raw === "--no-states") opts.states = false;
    else if (raw === "--strict") opts.strict = true;
    else if (raw === "--json") opts.json = true;
    else if (raw.startsWith("--url=")) opts.url = raw.slice("--url=".length).replace(/\/+$/, "");
    else if (raw.startsWith("--path=")) opts.pathPrefix = raw.slice("--path=".length);
    else if (raw.startsWith("--themes=")) opts.themes = raw.slice("--themes=".length).split(",").map((s) => s.trim()).filter(Boolean);
    else if (raw.startsWith("--theme=")) opts.themes = [raw.slice("--theme=".length).trim()];
    else if (raw.startsWith("--locales=")) opts.locales = raw.slice("--locales=".length).split(",").map((s) => s.trim()).filter(Boolean);
    else if (raw.startsWith("--locale=")) opts.locales = [raw.slice("--locale=".length).trim()];
    else if (raw.startsWith("--width=")) opts.width = Math.max(320, Number(raw.slice("--width=".length)) || 1440);
    else if (raw.startsWith("--height=")) opts.height = Math.max(320, Number(raw.slice("--height=".length)) || 900);
    else if (raw.startsWith("--dpr=")) opts.dpr = Math.max(1, Math.min(3, Number(raw.slice("--dpr=".length)) || 2));
    else if (raw.startsWith("--state=")) opts.state = raw.slice("--state=".length).trim();
    else if (raw.startsWith("--chrome=")) opts.chrome = raw.slice("--chrome=".length).trim();
    else if (raw.startsWith("--out=")) opts.out = path.resolve(raw.slice("--out=".length));
    else if (!raw.startsWith("-") && !opts.id) opts.id = raw.trim();
  }
  return opts;
}

function discoverPreviewFiles(dir, acc = []) {
  if (!fs.existsSync(dir)) return acc;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "dist") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      discoverPreviewFiles(full, acc);
    } else if (/\.preview\.tsx?$/.test(entry.name)) {
      const content = fs.readFileSync(full, "utf8");
      const idMatch = content.match(/export\s+(?:const\s+preview\b|default\b)[\s\S]*?\bid\s*:\s*["'`]([^"'`]+)["'`]/);
      const fallbackSlug = entry.name
        .replace(/\.preview\.tsx?$/, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
        .toLowerCase();
      acc.push({ id: idMatch?.[1] || fallbackSlug, file: path.relative(PKG_ROOT, full) });
    }
  }
  return acc;
}

function findChromeBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  ].filter(Boolean);

  for (const bin of candidates) {
    if (fs.existsSync(bin)) return bin;
  }
  for (const cmd of ["google-chrome", "chromium", "chromium-browser"]) {
    try {
      const found = execFileSync("which", [cmd], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
      if (found) return found;
    } catch {
      // continue
    }
  }
  return null;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 9222;
      srv.close(() => resolve(port));
    });
    srv.on("error", reject);
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method && this.listeners.has(msg.method)) {
        for (const fn of this.listeners.get(msg.method)) fn(msg.params);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

async function startChrome(chromeBin) {
  const port = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ntr-chrome-"));
  const proc = spawn(
    chromeBin,
    [
      "--headless=new",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--hide-scrollbars",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  const deadline = Date.now() + 12000;
  let wsUrl = "";
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const pageTarget = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
        if (pageTarget) {
          wsUrl = pageTarget.webSocketDebuggerUrl;
          break;
        }
      }
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  if (!wsUrl) {
    proc.kill("SIGKILL");
    throw new Error("Failed to connect to headless Chrome CDP endpoint");
  }

  return {
    wsUrl,
    cleanup() {
      try {
        proc.kill("SIGTERM");
      } catch {
        // ignore
      }
      try {
        fs.rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    },
  };
}

async function evalJson(cdp, expression) {
  const res = await cdp.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true,
  });
  if (res.exceptionDetails) {
    throw new Error(res.exceptionDetails.text || "Runtime evaluation failed");
  }
  return res.result?.value;
}

async function waitForPreviewReady(cdp, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const ready = await evalJson(cdp, "Boolean(window.__NTR_PREVIEW_READY__)").catch(() => false);
    if (ready) return;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("Timed out waiting for window.__NTR_PREVIEW_READY__ (is `make dev` running and signed in?)");
}

async function main() {
  const startedAt = Date.now();
  const opts = parseArgs(process.argv.slice(2));
  const discovered = discoverPreviewFiles(path.join(PKG_ROOT, "src"));

  if (opts.list) {
    if (opts.json) {
      console.log(JSON.stringify(discovered, null, 2));
    } else {
      console.log(`Discovered ${discovered.length} preview fixture(s):`);
      for (const d of discovered) console.log(`  - ${d.id}  (${d.file})`);
    }
    return;
  }

  const targetId = opts.id || discovered[0]?.id;
  if (!targetId) {
    console.error("No *.preview.tsx fixtures found under src/. Add a Component.preview.tsx file first.");
    process.exit(1);
  }

  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    console.error("Could not locate Chrome/Chromium binary. Install Chrome or set CHROME_PATH.");
    process.exit(1);
  }

  const outDir = path.join(opts.out, targetId);
  fs.mkdirSync(outDir, { recursive: true });

  let chrome = null;
  let cdp = null;

  try {
    chrome = await startChrome(chromeBin);
    cdp = new CdpClient(chrome.wsUrl);
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });

    const results = [];
    let totalIssues = 0;
    let totalConsoleErrors = 0;

    for (const theme of opts.themes) {
      for (const locale of opts.locales) {
        const consoleErrors = [];
        cdp.listeners.set("Runtime.consoleAPICalled", [
          (p) => {
            if (p.type === "error") {
              consoleErrors.push(p.args?.map((a) => a.value ?? a.description ?? "").join(" ") || "console.error");
            }
          },
        ]);
        cdp.listeners.set("Runtime.exceptionThrown", [
          (p) => consoleErrors.push(p.exceptionDetails?.text || "Uncaught exception"),
        ]);

        await cdp.send("Emulation.setDeviceMetricsOverride", {
          width: opts.width,
          height: opts.height,
          deviceScaleFactor: opts.dpr,
          mobile: false,
        });

        const query = new URLSearchParams({
          preview: targetId,
          theme,
          locale,
          motion: "reduce",
          chrome: opts.chrome,
        });
        if (opts.state) query.set("state", opts.state);

        const targetUrl = `${opts.url}${opts.pathPrefix}?${query.toString()}`;
        await cdp.send("Page.navigate", { url: targetUrl });
        await waitForPreviewReady(cdp);

        await evalJson(
          cdp,
          "new Promise((r) => document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(r))))",
        );

        const audit = await evalJson(cdp, "window.__NTR_AUDIT__ ? window.__NTR_AUDIT__() : { ok: true, issueCount: 0, issues: [], states: [] }");
        const metrics = await evalJson(
          cdp,
          "({ width: Math.max(document.documentElement.scrollWidth, window.innerWidth), height: Math.max(document.documentElement.scrollHeight, window.innerHeight) })",
        );

        const files = [];
        const fullPath = path.join(outDir, `${targetId}-${theme}-${locale}-full.png`);
        const fullShot = await cdp.send("Page.captureScreenshot", {
          format: "png",
          captureBeyondViewport: true,
          clip: { x: 0, y: 0, width: Math.min(metrics.width, opts.width), height: metrics.height, scale: opts.dpr },
        });
        fs.writeFileSync(fullPath, Buffer.from(fullShot.data, "base64"));
        files.push({ state: "full", path: fullPath });

        if (opts.states && Array.isArray(audit.states)) {
          for (const st of audit.states) {
            if (st.width <= 0 || st.height <= 0) continue;
            const pad = 8;
            const clipX = Math.max(0, st.x - pad);
            const clipY = Math.max(0, st.y - pad);
            const clipW = Math.min(metrics.width - clipX, st.width + pad * 2);
            const clipH = Math.min(metrics.height - clipY, st.height + pad * 2);
            const stateShot = await cdp.send("Page.captureScreenshot", {
              format: "png",
              captureBeyondViewport: true,
              clip: { x: clipX, y: clipY, width: clipW, height: clipH, scale: opts.dpr },
            });
            const statePath = path.join(outDir, `${targetId}-${theme}-${locale}-${st.id}.png`);
            fs.writeFileSync(statePath, Buffer.from(stateShot.data, "base64"));
            files.push({ state: st.id, path: statePath });
          }
        }

        totalIssues += audit.issueCount ?? 0;
        totalConsoleErrors += consoleErrors.length;
        results.push({
          theme,
          locale,
          url: targetUrl,
          auditOk: Boolean(audit.ok),
          issueCount: audit.issueCount ?? 0,
          issues: audit.issues ?? [],
          consoleErrors,
          files,
        });
      }
    }

    const durationMs = Date.now() - startedAt;
    if (opts.json) {
      console.log(JSON.stringify({ fixture: targetId, durationMs, totalIssues, totalConsoleErrors, outDir, runs: results }, null, 2));
    } else {
      console.log(`\nNTR System Preview Shot: ${targetId} (${(durationMs / 1000).toFixed(2)}s, ${opts.width}x${opts.height} @${opts.dpr}x, reduced-motion)`);
      for (const run of results) {
        const badge = run.auditOk && run.consoleErrors.length === 0 ? "PASS" : "FAIL";
        console.log(`  [${badge}] theme=${run.theme} locale=${run.locale} | geometryIssues=${run.issueCount} | consoleErrors=${run.consoleErrors.length}`);
        for (const f of run.files) console.log(`         ${f.state.padEnd(18)} -> ${f.path}`);
        if (run.issues.length > 0) console.log(`         issues: ${JSON.stringify(run.issues)}`);
      }
      console.log("");
    }

    if (opts.strict && (totalIssues > 0 || totalConsoleErrors > 0)) {
      process.exitCode = 1;
    }
  } finally {
    cdp?.close();
    chrome?.cleanup();
  }
}

main().catch((err) => {
  console.error(`[preview:shot] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
