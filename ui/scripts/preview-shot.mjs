#!/usr/bin/env node
/**
 * NTR-OS System Preview Studio v2 — Zero-Dependency Warm-Daemon Screenshot & Audit CLI
 *
 * Connects to your running `make dev` NTR-OS instance (default http://localhost:8080),
 * keeps a warm headless Chrome CDP daemon (auto-exits after 5 min idle), and switches
 * fixtures/states/themes/locales/widths in-page via `window.__NTR_PREVIEW_CONTROL__`
 * with zero full-page reloads (~0.4–0.9s per warm run).
 *
 * Usage:
 *   pnpm preview:shot starter-items
 *   pnpm preview:shot starter-items --widths=1440,680,390 --themes=light,dark --locales=en,fr --strict
 *   pnpm preview:shot starter-items --state=populated --skin=slate --accent=violet
 *   pnpm preview:shot --list
 *   pnpm preview:shot --stop-daemon
 */

import { spawn, execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, "..");
const IDLE_TIMEOUT_MS = 5 * 60 * 1000;

function resolveDefaultPreviewPath() {
  const manifestPath = path.resolve(PKG_ROOT, "../system.ntr.yaml");
  if (fs.existsSync(manifestPath)) {
    const content = fs.readFileSync(manifestPath, "utf8");
    const routeMatch = content.match(/^\s*base_path:\s*["']?([^"'\s#]+)["']?/m);
    if (routeMatch?.[1]) {
      return `${routeMatch[1].replace(/\/+$/, "")}/__preview`;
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
    url: (process.env.NTR_DEV_URL || "http://localhost:8080").replace(/\/+$/, ""),
    pathPrefix: resolveDefaultPreviewPath(),
    themes: ["light", "dark"],
    locales: ["en"],
    widths: [1440],
    height: 900,
    dpr: 2,
    skin: "default",
    accent: "blue",
    density: "compact",
    fontSize: "md",
    principalType: "INTERNAL",
    state: "",
    chrome: "0",
    out: path.join(os.tmpdir(), "ntr-preview-shots"),
    strict: false,
    strictAll: false,
    json: false,
    daemon: true,
    stopDaemon: false,
    isDaemonProcess: false,
    daemonStateFile: "",
  };

  for (const raw of argv) {
    if (raw === "--list") opts.list = true;
    else if (raw === "--strict") opts.strict = true;
    else if (raw === "--strict-all") {
      opts.strict = true;
      opts.strictAll = true;
    } else if (raw === "--json") opts.json = true;
    else if (raw === "--no-daemon") opts.daemon = false;
    else if (raw === "--stop-daemon") opts.stopDaemon = true;
    else if (raw === "--__daemon") opts.isDaemonProcess = true;
    else if (raw.startsWith("--__state-file=")) opts.daemonStateFile = raw.slice("--__state-file=".length);
    else if (raw.startsWith("--url=")) opts.url = raw.slice("--url=".length).replace(/\/+$/, "");
    else if (raw.startsWith("--path=")) opts.pathPrefix = raw.slice("--path=".length);
    else if (raw.startsWith("--themes="))
      opts.themes = raw.slice("--themes=".length).split(",").map((s) => s.trim()).filter(Boolean);
    else if (raw.startsWith("--theme=")) opts.themes = [raw.slice("--theme=".length).trim()];
    else if (raw.startsWith("--locales="))
      opts.locales = raw.slice("--locales=".length).split(",").map((s) => s.trim()).filter(Boolean);
    else if (raw.startsWith("--locale=")) opts.locales = [raw.slice("--locale=".length).trim()];
    else if (raw.startsWith("--widths=")) {
      const parsed = raw
        .slice("--widths=".length)
        .split(",")
        .map((s) => Math.max(320, Number(s.trim()) || 0))
        .filter((n) => n >= 320);
      if (parsed.length > 0) opts.widths = parsed;
    } else if (raw.startsWith("--width=")) {
      opts.widths = [Math.max(320, Number(raw.slice("--width=".length)) || 1440)];
    } else if (raw.startsWith("--height=")) opts.height = Math.max(320, Number(raw.slice("--height=".length)) || 900);
    else if (raw.startsWith("--dpr=")) opts.dpr = Math.max(1, Math.min(3, Number(raw.slice("--dpr=".length)) || 2));
    else if (raw.startsWith("--skin=")) opts.skin = raw.slice("--skin=".length).trim() || "default";
    else if (raw.startsWith("--accent=")) opts.accent = raw.slice("--accent=".length).trim() || "blue";
    else if (raw.startsWith("--density=")) opts.density = raw.slice("--density=".length).trim() || "compact";
    else if (raw.startsWith("--font=")) opts.fontSize = raw.slice("--font=".length).trim() || "md";
    else if (raw.startsWith("--principal=")) opts.principalType = raw.slice("--principal=".length).trim().toUpperCase() || "INTERNAL";
    else if (raw.startsWith("--state=")) opts.state = raw.slice("--state=".length).trim();
    else if (raw.startsWith("--chrome=")) opts.chrome = raw.slice("--chrome=".length).trim();
    else if (raw.startsWith("--out=")) opts.out = path.resolve(raw.slice("--out=".length));
    else if (!raw.startsWith("--") && !opts.id) opts.id = raw.trim().toLowerCase();
  }
  return opts;
}

function getDaemonStatePath(baseUrl, pathPrefix) {
  const key = crypto
    .createHash("sha256")
    .update(`system|${PKG_ROOT}|${baseUrl}|${pathPrefix}`)
    .digest("hex")
    .slice(0, 12);
  return path.join(os.tmpdir(), `ntr-preview-daemon-${key}.json`);
}

function discoverPreviewFiles(dir) {
  const found = [];
  function walk(current) {
    if (!fs.existsSync(current)) return;
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === "dist") continue;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.preview\.tsx?$/.test(entry.name)) {
        const content = fs.readFileSync(full, "utf8");
        const idMatch = content.match(/\bid\s*:\s*["']([^"']+)["']/);
        const fallbackId = entry.name
          .replace(/\.preview\.tsx?$/, "")
          .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
          .toLowerCase();
        found.push({
          id: idMatch ? idMatch[1] : fallbackId,
          file: path.relative(PKG_ROOT, full),
        });
      }
    }
  }
  walk(dir);
  return found.sort((a, b) => a.id.localeCompare(b.id));
}

function findChromeBinary() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates =
    process.platform === "darwin"
      ? [
          "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
          "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
          "/Applications/Chromium.app/Contents/MacOS/Chromium",
          "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
          "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        ]
      : process.platform === "win32"
        ? [
            path.join(process.env.PROGRAMFILES || "", "Google/Chrome/Application/chrome.exe"),
            path.join(process.env["PROGRAMFILES(X86)"] || "", "Google/Chrome/Application/chrome.exe"),
            path.join(process.env.LOCALAPPDATA || "", "Google/Chrome/Application/chrome.exe"),
          ]
        : [
            "/usr/bin/google-chrome",
            "/usr/bin/google-chrome-stable",
            "/usr/bin/chromium",
            "/usr/bin/chromium-browser",
          ];

  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  for (const cmd of ["google-chrome", "chromium", "chromium-browser"]) {
    try {
      const resolved = execFileSync("which", [cmd], { encoding: "utf8" }).trim();
      if (resolved) return resolved;
    } catch {
      // ignore
    }
  }
  return null;
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 0;
      srv.close(() => resolve(port));
    });
  });
}

class CdpClient {
  constructor(wsUrl) {
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
    this.closed = false;
    this.ws = new WebSocket(wsUrl);
    this.ready = new Promise((resolve, reject) => {
      this.ws.addEventListener("open", () => resolve());
      this.ws.addEventListener("error", (err) => reject(err));
    });
    this.ws.addEventListener("close", () => {
      this.closed = true;
      for (const [, p] of this.pending) p.reject(new Error("CDP WebSocket closed"));
      this.pending.clear();
    });
    this.ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message || JSON.stringify(msg.error)));
        else resolve(msg.result);
      } else if (msg.method) {
        const handlers = this.listeners.get(msg.method) || [];
        for (const fn of handlers) fn(msg.params);
      }
    });
  }

  async send(method, params = {}) {
    await this.ready;
    if (this.closed) throw new Error("CDP connection closed");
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
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ntr-sys-chrome-"));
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
    await new Promise((r) => setTimeout(r, 80));
  }
  if (!wsUrl) {
    proc.kill("SIGKILL");
    throw new Error("Failed to connect to headless Chrome CDP endpoint");
  }

  return {
    proc,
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
    await new Promise((r) => setTimeout(r, 35));
  }
  throw new Error(
    "Timed out waiting for window.__NTR_PREVIEW_READY__ (ensure `make dev` is running and authenticated or reachable).",
  );
}

class WarmCaptureSession {
  constructor(baseUrl, chromeBin) {
    this.baseUrl = baseUrl;
    this.chromeBin = chromeBin;
    this.chrome = null;
    this.cdp = null;
    this.bootedPathPrefix = null;
    this.queue = Promise.resolve();
  }

  async ensureReady() {
    if (this.cdp && !this.cdp.closed) return;
    this.chrome?.cleanup();
    this.chrome = await startChrome(this.chromeBin);
    this.cdp = new CdpClient(this.chrome.wsUrl);
    await this.cdp.send("Page.enable");
    await this.cdp.send("Runtime.enable");
    await this.cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });
    this.bootedPathPrefix = null;
  }

  enqueue(fn) {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => {});
    return run;
  }

  async capture(reqOpts) {
    return this.enqueue(async () => {
      const startedAt = Date.now();
      await this.ensureReady();
      const cdp = this.cdp;

      const outDir = path.join(reqOpts.out, reqOpts.id);
      fs.mkdirSync(outDir, { recursive: true });

      const hasBridge =
        this.bootedPathPrefix === reqOpts.pathPrefix &&
        (await evalJson(cdp, "typeof window.__NTR_PREVIEW_CONTROL__ === 'object'").catch(() => false));

      if (!hasBridge) {
        await cdp.send("Emulation.setDeviceMetricsOverride", {
          width: reqOpts.widths[0],
          height: reqOpts.height,
          deviceScaleFactor: reqOpts.dpr,
          mobile: reqOpts.widths[0] <= 480,
        });
        const bootQuery = new URLSearchParams({
          preview: reqOpts.id,
          theme: reqOpts.themes[0],
          locale: reqOpts.locales[0],
          skin: reqOpts.skin,
          accent: reqOpts.accent,
          density: reqOpts.density,
          font: reqOpts.fontSize,
          principal: reqOpts.principalType,
          motion: "reduce",
          chrome: reqOpts.chrome,
        });
        if (reqOpts.state) bootQuery.set("state", reqOpts.state);
        const bootUrl = `${this.baseUrl}${reqOpts.pathPrefix}?${bootQuery.toString()}`;
        await cdp.send("Page.navigate", { url: bootUrl });
        await waitForPreviewReady(cdp);
        this.bootedPathPrefix = reqOpts.pathPrefix;
      }

      const catalog = await evalJson(
        cdp,
        "window.__NTR_PREVIEW_CONTROL__ ? window.__NTR_PREVIEW_CONTROL__.getCatalog() : []",
      );
      const specMeta = Array.isArray(catalog)
        ? catalog.find((s) => s.id.toLowerCase() === reqOpts.id.toLowerCase())
        : null;

      let stateIds = [];
      if (reqOpts.state) stateIds = [reqOpts.state];
      else if (specMeta && Array.isArray(specMeta.states) && specMeta.states.length > 0) {
        stateIds = specMeta.states.map((st) => st.id);
      } else {
        stateIds = ["default"];
      }

      const runs = [];
      let totalErrors = 0;
      let totalWarnings = 0;
      let totalConsoleErrors = 0;
      const multiWidth = reqOpts.widths.length > 1;

      for (const width of reqOpts.widths) {
        await cdp.send("Emulation.setDeviceMetricsOverride", {
          width,
          height: reqOpts.height,
          deviceScaleFactor: reqOpts.dpr,
          mobile: width <= 480,
        });

        for (const theme of reqOpts.themes) {
          for (const locale of reqOpts.locales) {
            for (const stateId of stateIds) {
              const consoleErrors = [];
              const onConsole = (p) => {
                if (p.type === "error") {
                  consoleErrors.push(
                    p.args?.map((a) => a.value ?? a.description ?? "").join(" ") || "console.error",
                  );
                }
              };
              const onException = (p) => {
                consoleErrors.push(p.exceptionDetails?.text || "Uncaught exception");
              };
              cdp.listeners.set("Runtime.consoleAPICalled", [onConsole]);
              cdp.listeners.set("Runtime.exceptionThrown", [onException]);

              const patch = {
                preview: reqOpts.id,
                state: stateId,
                theme,
                locale,
                skin: reqOpts.skin,
                accent: reqOpts.accent,
                density: reqOpts.density,
                fontSize: reqOpts.fontSize,
                principalType: reqOpts.principalType,
                reduceMotion: true,
                chrome: reqOpts.chrome,
                width: null,
              };

              await evalJson(
                cdp,
                `(() => { window.__NTR_PREVIEW_READY__ = false; window.__NTR_PREVIEW_CONTROL__.setConfig(${JSON.stringify(patch)}); return true; })()`,
              );
              await waitForPreviewReady(cdp);

              await evalJson(
                cdp,
                "new Promise((r) => document.fonts.ready.then(() => requestAnimationFrame(() => requestAnimationFrame(r))))",
              );

              const audit = await evalJson(
                cdp,
                "window.__NTR_AUDIT__ ? window.__NTR_AUDIT__() : { ok: true, errorCount: 0, warningCount: 0, issueCount: 0, issues: [], states: [] }",
              );
              const metrics = await evalJson(
                cdp,
                "({ width: Math.max(document.documentElement.scrollWidth, window.innerWidth), height: Math.max(document.documentElement.scrollHeight, window.innerHeight) })",
              );

              const stateRect = Array.isArray(audit.states) && audit.states[0] ? audit.states[0] : null;
              const pad = 12;
              const clip = stateRect && stateRect.width > 0 && stateRect.height > 0 && reqOpts.chrome === "0"
                ? {
                    x: Math.max(0, stateRect.x - pad),
                    y: Math.max(0, stateRect.y - pad),
                    width: Math.min(metrics.width - Math.max(0, stateRect.x - pad), stateRect.width + pad * 2),
                    height: Math.min(metrics.height - Math.max(0, stateRect.y - pad), stateRect.height + pad * 2),
                    scale: reqOpts.dpr,
                  }
                : {
                    x: 0,
                    y: 0,
                    width: Math.min(metrics.width, width),
                    height: metrics.height,
                    scale: reqOpts.dpr,
                  };

              const shot = await cdp.send("Page.captureScreenshot", {
                format: "png",
                captureBeyondViewport: true,
                clip,
              });

              const widthPrefix = multiWidth ? `${width}w-` : "";
              const filePath = path.join(
                outDir,
                `${reqOpts.id}-${widthPrefix}${theme}-${locale}-${stateId}.png`,
              );
              fs.writeFileSync(filePath, Buffer.from(shot.data, "base64"));

              const errCount = audit.errorCount ?? 0;
              const warnCount = audit.warningCount ?? 0;
              totalErrors += errCount;
              totalWarnings += warnCount;
              totalConsoleErrors += consoleErrors.length;

              runs.push({
                width,
                theme,
                locale,
                state: stateId,
                auditOk: Boolean(audit.ok),
                errorCount: errCount,
                warningCount: warnCount,
                issues: audit.issues ?? [],
                consoleErrors,
                file: filePath,
              });
            }
          }
        }
      }

      return {
        fixture: reqOpts.id,
        durationMs: Date.now() - startedAt,
        reducedMotion: true,
        dpr: reqOpts.dpr,
        widths: reqOpts.widths,
        skin: reqOpts.skin,
        accent: reqOpts.accent,
        density: reqOpts.density,
        totalErrors,
        totalWarnings,
        totalConsoleErrors,
        outDir,
        runs,
      };
    });
  }

  cleanup() {
    this.cdp?.close();
    this.chrome?.cleanup();
  }
}

async function runDaemonProcess(opts) {
  const chromeBin = findChromeBinary();
  if (!chromeBin) process.exit(1);

  const session = new WarmCaptureSession(opts.url, chromeBin);
  const daemonPort = await getFreePort();

  let idleTimer = null;
  const shutdown = () => {
    if (idleTimer) clearTimeout(idleTimer);
    try {
      if (opts.daemonStateFile && fs.existsSync(opts.daemonStateFile)) {
        fs.unlinkSync(opts.daemonStateFile);
      }
    } catch {
      // ignore
    }
    session.cleanup();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 500).unref();
  };

  const resetIdle = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(shutdown, IDLE_TIMEOUT_MS);
  };

  const server = http.createServer((req, res) => {
    resetIdle();
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, pid: process.pid, baseUrl: opts.url }));
      return;
    }
    if (req.method === "POST" && req.url === "/shutdown") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      setTimeout(shutdown, 30);
      return;
    }
    if (req.method === "POST" && req.url === "/capture") {
      let body = "";
      req.on("data", (chunk) => {
        body += chunk;
      });
      req.on("end", async () => {
        try {
          const payload = JSON.parse(body);
          const summary = await session.capture(payload);
          res.writeHead(200, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: true, summary }));
        } catch (err) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : String(err) }));
        }
      });
      return;
    }
    res.writeHead(404);
    res.end();
  });

  server.listen(daemonPort, "127.0.0.1", () => {
    if (opts.daemonStateFile) {
      fs.writeFileSync(
        opts.daemonStateFile,
        JSON.stringify({ pid: process.pid, daemonPort, baseUrl: opts.url, startedAt: Date.now() }),
      );
    }
    resetIdle();
  });

  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

async function readLiveDaemon(stateFile) {
  if (!fs.existsSync(stateFile)) return null;
  try {
    const info = JSON.parse(fs.readFileSync(stateFile, "utf8"));
    const res = await fetch(`http://127.0.0.1:${info.daemonPort}/health`, {
      signal: AbortSignal.timeout(800),
    });
    if (res.ok) return info;
  } catch {
    // stale
  }
  try {
    fs.unlinkSync(stateFile);
  } catch {
    // ignore
  }
  return null;
}

async function ensureWarmDaemon(opts, stateFile) {
  const existing = await readLiveDaemon(stateFile);
  if (existing) return { info: existing, coldStart: false };

  const childArgs = [
    __filename,
    "--__daemon",
    `--__state-file=${stateFile}`,
    `--url=${opts.url}`,
    `--path=${opts.pathPrefix}`,
  ];
  const child = spawn(process.execPath, childArgs, {
    cwd: PKG_ROOT,
    detached: true,
    stdio: "ignore",
  });
  child.unref();

  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const live = await readLiveDaemon(stateFile);
    if (live) return { info: live, coldStart: true };
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error("Timed out starting NTR Preview warm daemon");
}

function printSummary(summary, daemonModeLabel) {
  console.log(
    `\nNTR System Preview Shot v2: ${summary.fixture} (${(summary.durationMs / 1000).toFixed(2)}s · ${daemonModeLabel} · widths=${summary.widths.join(",")} @${summary.dpr}x · reduced-motion)`,
  );
  for (const run of summary.runs) {
    const badge = run.auditOk && run.consoleErrors.length === 0 ? "PASS" : "FAIL";
    const warnPart = run.warningCount > 0 ? ` | warnings=${run.warningCount}` : "";
    console.log(
      `  [${badge}] ${run.width}px ${run.theme}/${run.locale} state=${run.state} | errors=${run.errorCount}${warnPart} | console=${run.consoleErrors.length}`,
    );
    console.log(`         -> ${run.file}`);
    if (run.issues.length > 0) {
      for (const iss of run.issues) {
        console.log(`         [${iss.severity.toUpperCase()}] (${iss.kind}) ${iss.summary}`);
      }
    }
    if (run.consoleErrors.length > 0) {
      console.log(`         consoleErrors: ${JSON.stringify(run.consoleErrors)}`);
    }
  }
  console.log("");
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.isDaemonProcess) {
    await runDaemonProcess(opts);
    return;
  }

  const stateFile = getDaemonStatePath(opts.url, opts.pathPrefix);

  if (opts.stopDaemon) {
    const live = await readLiveDaemon(stateFile);
    if (live) {
      await fetch(`http://127.0.0.1:${live.daemonPort}/shutdown`, { method: "POST" }).catch(() => {});
      console.log(`Stopped NTR Preview warm daemon (pid ${live.pid}).`);
    } else {
      console.log("No active NTR Preview warm daemon running.");
    }
    return;
  }

  const discovered = discoverPreviewFiles(path.join(PKG_ROOT, "src"));
  if (opts.list) {
    if (opts.json) console.log(JSON.stringify(discovered, null, 2));
    else {
      console.log(`Discovered ${discovered.length} preview fixture(s):`);
      for (const d of discovered) console.log(`  - ${d.id}  (${d.file})`);
    }
    return;
  }

  const targetId = opts.id || discovered[0]?.id;
  if (!targetId) {
    console.error("No *.preview.tsx fixtures found under src/. Pass a fixture ID or add a Component.preview.tsx file.");
    process.exit(1);
  }
  opts.id = targetId;

  const chromeBin = findChromeBinary();
  if (!chromeBin) {
    console.error("Could not locate Chrome/Chromium binary. Install Chrome or set CHROME_PATH.");
    process.exit(1);
  }

  let summary;
  let daemonLabel = "one-shot";

  if (opts.daemon) {
    const { info, coldStart } = await ensureWarmDaemon(opts, stateFile);
    daemonLabel = coldStart ? "daemon cold-start" : "warm daemon";
    const res = await fetch(`http://127.0.0.1:${info.daemonPort}/capture`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(opts),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      throw new Error(data.error || `Daemon returned HTTP ${res.status}`);
    }
    summary = data.summary;
  } else {
    const session = new WarmCaptureSession(opts.url, chromeBin);
    try {
      summary = await session.capture(opts);
    } finally {
      session.cleanup();
    }
  }

  if (opts.json) {
    console.log(JSON.stringify(summary, null, 2));
  } else {
    printSummary(summary, daemonLabel);
  }

  if (
    (opts.strict && (summary.totalErrors > 0 || summary.totalConsoleErrors > 0)) ||
    (opts.strictAll && summary.totalWarnings > 0)
  ) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`[preview:shot] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
