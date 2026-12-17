#!/usr/bin/env node
// Repeatable visual regression: capture replica (and optionally the live original),
// diff every route/viewport pair, write audit/visual-report.md.
// Usage: node scripts/visual-regression.mjs [--live] [--threshold=0.0025]
import { execSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const ROUTES = [["home", "/"], ["games", "/games"], ["openings", "/openings"], ["play", "/play"], ["game", "/game/194136"]];
const VIEWPORTS = [[1440, 900], [390, 844]];
const SCROLL_YS = [600, 1200, 1800, 2400, 3000, 3600];
const LIVE = "https://study-chess-silk.vercel.app";
const LIVE_FLAG = process.argv.includes("--live");
const threshold = parseFloat((process.argv.find((a) => a.startsWith("--threshold=")) || "--threshold=0.0025").split("=")[1]);
const ORIG_DIR = path.join(ROOT, "audit/screenshots/original");
const REP_DIR = path.join(ROOT, "audit/screenshots/replica");
mkdirSync(ORIG_DIR, { recursive: true });
mkdirSync(REP_DIR, { recursive: true });

const sh = (cmd) => execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
const ab = (...args) => { const a = args[0] === "set viewport" ? ["set", "viewport", ...args.slice(1)] : args; const r = spawnSync("agent-browser", a.map(String), { encoding: "utf8" }); return (r.stdout || "") + (r.stderr || ""); };

async function ensureServer() {
  try { const r = sh("curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/"); if (r.trim() === "200") return null; } catch {}
  const p = spawn("npm", ["start"], { cwd: ROOT, detached: true, stdio: "ignore" });
  p.unref();
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 1000));
    try { if (sh("curl -s -o /dev/null -w '%{http_code}' http://localhost:3000/").trim() === "200") return p; } catch {}
  }
  throw new Error("server did not start on :3000");
}

async function capture(base, dir) {
  mkdirSync(path.join(dir, "scroll"), { recursive: true });
  for (const [w, h] of VIEWPORTS) {
    ab("set viewport", w, h);
    for (const [name, route] of ROUTES) {
      ab("open", `${base}${route}`);
      if (base.includes("localhost")) {
        ab("eval", "localStorage.setItem('studychess-lang','en'); localStorage.removeItem('studychess-play-v1'); 'ok'");
        ab("reload");
      }
      await new Promise((r) => setTimeout(r, 2200));
      for (let k = 0; k < 24; k++) {
        const st = ab("eval", "document.body.innerText.includes('Reading the whole game') ? 'loading' : 'ok'");
        if (st.includes("ok")) break;
        await new Promise((r) => setTimeout(r, 500));
      }
      await new Promise((r) => setTimeout(r, 800));
      ab("screenshot", path.join(dir, `${name}-${w}x${h}.png`));
      ab("screenshot", "--full", path.join(dir, `${name}-${w}x${h}-full.png`));
    }
  }
  ab("set viewport", 1440, 900);
  ab("open", `${base}/`);
  if (base.includes("localhost")) {
    ab("eval", "localStorage.setItem('studychess-lang','en'); 'ok'");
    ab("reload");
  }
  await new Promise((r) => setTimeout(r, 2600));
  for (const y of SCROLL_YS) {
    ab("eval", `window.scrollTo(0, ${y}); 'ok'`);
    await new Promise((r) => setTimeout(r, 900));
    ab("screenshot", path.join(dir, "scroll", `hero-${y}.png`));
  }
}

function diff(a, b) {
  if (!existsSync(a) || !existsSync(b)) return { diff_ratio: null };
  try { return JSON.parse(sh(`python3 scripts/diff_images.py "${a}" "${b}"`)); } catch { return { diff_ratio: null }; }
}

const server = await ensureServer();
await capture("http://localhost:3000", REP_DIR);
if (LIVE_FLAG) await capture(LIVE, ORIG_DIR);
else ab("set viewport", 1440, 900);

const rows = [];
let failed = 0;
for (const [w, h] of VIEWPORTS) {
  for (const [name] of ROUTES) {
    for (const suffix of ["", "-full"]) {
      const a = path.join(ORIG_DIR, `${name}-${w}x${h}${suffix}.png`);
      const b = path.join(REP_DIR, `${name}-${w}x${h}${suffix}.png`);
      const d = diff(a, b);
            const ok = d.diff_ratio !== null && d.diff_ratio <= threshold && d.same_size !== false;
      if (!ok) failed++;
      const dim = d.same_size === false ? "size differs" : d.same_size ? "same size" : "n/a";
      rows.push(`| ${name} | ${w}x${h}${suffix ? " full page" : ""} | ${d.diff_ratio === null ? "missing" : (d.diff_ratio * 100).toFixed(2) + "%"} | ${dim} | ${ok ? "pass" : "FAIL"} |`);
    }
  }
}
for (const y of SCROLL_YS) {
  const a = path.join(ORIG_DIR, "scroll", `hero-${y}.png`);
  const b = path.join(REP_DIR, "scroll", `hero-${y}.png`);
  const d = diff(a, b);
  const ok = d.diff_ratio !== null && d.diff_ratio <= threshold && d.same_size !== false;
  if (!ok) failed++;
  const dim = d.same_size === false ? "size differs" : d.same_size ? "same size" : "n/a";
  rows.push(`| home scroll | 1440x900 @ y=${y} | ${d.diff_ratio === null ? "missing" : (d.diff_ratio * 100).toFixed(2) + "%"} | ${dim} | ${ok ? "pass" : "FAIL"} |`);
}
const report = `# Visual regression report\n\nGenerated: ${new Date().toISOString()}\n\nThreshold: ${(threshold * 100).toFixed(2)}% changed pixels (per screenshot; every pixel whose max channel difference is > 0 counts, no noise floor). Both the viewport screenshot and the full-page screenshot must be within threshold and have identical dimensions.\n\n| Route | Viewport | Changed pixels | Dimensions | Result |\n|---|---|---|---|---|\n${rows.join("\n")}\n\nSummary: ${rows.length - failed}/${rows.length} checks within threshold.\n\nNote: for /games at 390px the original page overflows horizontally to 438px; the replica keeps the same 438px width for pixel parity and the comparison is same-size. Home scroll states at y=600, 1200, 1800, 2400, 3000 and 3600 are captured and diffed separately (the sticky hero is blank in an unscrolled full-page capture).\n\nNote: the original site is captured ${LIVE_FLAG ? "live in this run" : "from the audit baseline in audit/screenshots/original"}; the replica is captured from the local production server at localhost:3000.\n\n${existsSync(path.join(ROOT, "audit/diff-localization.md")) ? readFileSync(path.join(ROOT, "audit/diff-localization.md"), "utf8") : ""}`;
writeFileSync(path.join(ROOT, "audit/visual-report.md"), report);
console.log(report);
if (server) { try { process.kill(-server.pid); } catch {} }
process.exit(failed && threshold < 1 ? 1 : 0);
