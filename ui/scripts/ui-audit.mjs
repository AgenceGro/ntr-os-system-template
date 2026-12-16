#!/usr/bin/env node
/**
 * NTR-UI Headless Visual & DOM Geometry Audit (zero dependencies, runs against real localhost NTR-OS).
 *
 * Usage:
 *   node scripts/ui-audit.mjs /notes
 *   node scripts/ui-audit.mjs /@ntr-ui --themes=light,dark --widths=1440,680,390 --strict
 *   node scripts/ui-audit.mjs /admin/iam --email=admin@ntr.local --base=http://localhost:8080
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

function parseArgs(argv) {
  const opts = {
    route: "/",
    base: process.env.NTR_DEV_BASE_URL || "http://localhost:8080",
    email: "admin@ntr.local",
    themes: ["light", "dark"],
    widths: [1440, 680],
    height: 900,
    outDir: path.join(os.tmpdir(), "ntr-ui-audit"),
    strict: false,
    waitMs: 900,
  };
  for (const arg of argv) {
    if (!arg.startsWith("--")) {
      opts.route = arg.startsWith("/") ? arg : `/${arg}`;
    } else if (arg.startsWith("--base=")) {
      opts.base = arg.slice(7).replace(/\/+$/, "");
    } else if (arg.startsWith("--email=")) {
      opts.email = arg.slice(8);
    } else if (arg.startsWith("--themes=")) {
      opts.themes = arg.slice(9).split(",").map((s) => s.trim()).filter(Boolean);
    } else if (arg.startsWith("--widths=")) {
      opts.widths = arg.slice(9).split(",").map((n) => Number(n.trim())).filter((n) => n >= 320);
    } else if (arg.startsWith("--height=")) {
      opts.height = Math.max(480, Number(arg.slice(9)) || 900);
    } else if (arg.startsWith("--out=")) {
      opts.outDir = arg.slice(6);
    } else if (arg.startsWith("--wait=")) {
      opts.waitMs = Math.max(200, Number(arg.slice(7)) || 900);
    } else if (arg === "--strict") {
      opts.strict = true;
    }
  }
  return opts;
}

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error("Could not find local Chrome/Chromium. Set CHROME_PATH=/path/to/chrome.");
}

function findFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function waitForJSON(url, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function createCDP(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    const listeners = new Map();

    ws.addEventListener("open", () => {
      resolve({
        send(method, params = {}) {
          const id = nextId++;
          return new Promise((res, rej) => {
            pending.set(id, { res, rej });
            ws.send(JSON.stringify({ id, method, params }));
          });
        },
        on(method, fn) {
          const list = listeners.get(method) || [];
          list.push(fn);
          listeners.set(method, list);
        },
        close() {
          try { ws.close(); } catch {}
        },
      });
    });
    ws.addEventListener("error", reject);
    ws.addEventListener("message", (ev) => {
      const msg = JSON.parse(String(ev.data));
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message || JSON.stringify(msg.error)));
        else res(msg.result);
      } else if (msg.method && listeners.has(msg.method)) {
        for (const fn of listeners.get(msg.method)) fn(msg.params);
      }
    });
  });
}

const AUDIT_FN = `(() => {
  const issues = [];
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && parseFloat(s.opacity) > 0;
  };

  if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) {
    issues.push({
      severity: "error",
      kind: "horizontal-overflow",
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    });
  }

  const controlSel = 'button, input:not([type="hidden"]), select, [role="combobox"], [role="tab"]';
  const parents = new Set(Array.from(document.querySelectorAll(controlSel)).filter(vis).map((el) => el.parentElement).filter(Boolean));
  for (const parent of parents) {
    const controls = Array.from(parent.children).filter((el) => el.matches(controlSel) && vis(el));
    if (controls.length < 2) continue;
    const rows = [];
    for (const el of controls) {
      const r = el.getBoundingClientRect();
      const cy = r.top + r.height / 2;
      const row = rows.find((g) => Math.abs(g.cy - cy) < 16);
      if (row) row.items.push({ el, r, cy });
      else rows.push({ cy, items: [{ el, r, cy }] });
    }
    for (const row of rows) {
      if (row.items.length < 2) continue;
      const hs = row.items.map((x) => Math.round(x.r.height));
      const cys = row.items.map((x) => Math.round(x.cy));
      const dH = Math.max(...hs) - Math.min(...hs);
      const dY = Math.max(...cys) - Math.min(...cys);
      if (dH > 1 || dY > 2) {
        issues.push({
          severity: "error",
          kind: "sibling-control-misalignment",
          parentClass: String(parent.className || parent.tagName).slice(0, 60),
          heightDeltaPx: dH,
          verticalCenterDeltaPx: dY,
          items: row.items.map((x) => ({
            tag: x.el.tagName,
            text: (x.el.textContent || x.el.getAttribute("aria-label") || "").trim().slice(0, 28),
            height: Math.round(x.r.height),
          })),
        });
      }
    }
  }

  for (const grid of document.querySelectorAll("*")) {
    if (!vis(grid) || getComputedStyle(grid).display !== "grid") continue;
    const cards = Array.from(grid.children).filter((el) => vis(el) && el.getBoundingClientRect().height >= 64);
    if (cards.length < 2) continue;
    const byTop = new Map();
    for (const c of cards) {
      const r = c.getBoundingClientRect();
      const bucket = Math.round(r.top / 4) * 4;
      const list = byTop.get(bucket) || [];
      list.push(Math.round(r.height));
      byTop.set(bucket, list);
    }
    for (const [, hs] of byTop.entries()) {
      if (hs.length < 2) continue;
      const dH = Math.max(...hs) - Math.min(...hs);
      if (dH > 2) {
        issues.push({
          severity: "error",
          kind: "grid-row-height-mismatch",
          gridClass: String(grid.className || grid.tagName).slice(0, 60),
          heights: hs,
          heightDeltaPx: dH,
        });
      }
    }
  }

  for (const img of document.querySelectorAll("img")) {
    if (!vis(img)) continue;
    if (!img.complete || img.naturalWidth === 0) {
      issues.push({ severity: "error", kind: "broken-image", src: img.getAttribute("src") || "" });
    }
  }

  return { ok: issues.length === 0, issueCount: issues.length, issues };
})()`;

async function main() {
  const opts = parseArgs(process.argv.slice(2));

  try {
    const health = await fetch(`${opts.base}/healthz`);
    if (!health.ok) throw new Error(`HTTP ${health.status}`);
  } catch (err) {
    console.error(`[ui:audit] Local NTR-OS is not reachable at ${opts.base}/healthz (${err.message}).`);
    console.error(`[ui:audit] Start it first with: ntr dev up --infra-only (or ntr dev attach .)`);
    process.exit(2);
  }

  fs.mkdirSync(opts.outDir, { recursive: true });
  const chromePath = findChrome();
  const debugPort = await findFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), "ntr-ui-audit-chrome-"));

  const chrome = spawn(
    chromePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${debugPort}`,
      `--user-data-dir=${userDataDir}`,
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  const cleanup = () => {
    try { chrome.kill("SIGTERM"); } catch {}
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  };
  process.on("exit", cleanup);

  let totalErrors = 0;
  try {
    const targets = await waitForJSON(`http://127.0.0.1:${debugPort}/json/list`);
    const pageTarget = targets.find((t) => t.type === "page") || targets[0];
    const cdp = await createCDP(pageTarget.webSocketDebuggerUrl);

    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setEmulatedMedia", {
      features: [{ name: "prefers-reduced-motion", value: "reduce" }],
    });

    const consoleErrors = [];
    cdp.on("Runtime.exceptionThrown", (ev) => {
      consoleErrors.push(ev.exceptionDetails?.text || "Runtime exception");
    });

    // Sign in via dev-only quick-login and land directly on the requested route.
    const loginUrl = `${opts.base}/_ntr/dev/login?email=${encodeURIComponent(opts.email)}&next=${encodeURIComponent(opts.route)}`;
    await cdp.send("Page.navigate", { url: loginUrl });
    await new Promise((r) => setTimeout(r, opts.waitMs + 400));

    // Disable CSS transitions/animations deterministically for crisp screenshots.
    await cdp.send("Runtime.evaluate", {
      expression: `(() => {
        const s = document.createElement("style");
        s.textContent = "*, *::before, *::after { animation-duration: 0.001ms !important; transition-duration: 0.001ms !important; }";
        document.head.appendChild(s);
      })()`,
    });

    const slug = opts.route.replace(/^\/+/, "").replace(/[^a-zA-Z0-9_-]+/g, "-") || "home";
    for (const theme of opts.themes) {
      await cdp.send("Emulation.setEmulatedMedia", {
        features: [
          { name: "prefers-reduced-motion", value: "reduce" },
          { name: "prefers-color-scheme", value: theme === "dark" ? "dark" : "light" },
        ],
      });
      await cdp.send("Runtime.evaluate", {
        expression: `localStorage.setItem("ntr-os:theme-pref", ${JSON.stringify(theme)}); document.documentElement.setAttribute("data-theme", ${JSON.stringify(theme)});`,
      });

      for (const width of opts.widths) {
        await cdp.send("Emulation.setDeviceMetricsOverride", {
          width,
          height: opts.height,
          deviceScaleFactor: 2,
          mobile: width <= 480,
        });
        await cdp.send("Runtime.evaluate", { expression: "document.fonts.ready", awaitPromise: true });
        await new Promise((r) => setTimeout(r, opts.waitMs));

        const evalRes = await cdp.send("Runtime.evaluate", {
          expression: AUDIT_FN,
          returnByValue: true,
        });
        const report = evalRes.result?.value || { ok: false, issueCount: 1, issues: [] };
        const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
        const outFile = path.join(opts.outDir, `${slug}-${theme}-${width}px.png`);
        fs.writeFileSync(outFile, Buffer.from(shot.data, "base64"));

        const status = report.ok ? "OK" : `${report.issueCount} issue(s)`;
        console.log(`[ui:audit] ${theme} ${width}px -> ${status}  ${outFile}`);
        if (!report.ok) {
          totalErrors += report.issueCount;
          for (const issue of report.issues) {
            console.log(`  - [${issue.kind}] ${JSON.stringify(issue)}`);
          }
        }
      }
    }

    if (consoleErrors.length > 0) {
      totalErrors += consoleErrors.length;
      console.log(`[ui:audit] Runtime console errors (${consoleErrors.length}):`);
      for (const msg of consoleErrors) console.log(`  - ${msg}`);
    }

    cdp.close();
  } finally {
    cleanup();
  }

  if (opts.strict && totalErrors > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(`[ui:audit] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
});
