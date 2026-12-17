#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const BASE = process.env.REPLICA_BASE || "http://localhost:3000";
const OUT = process.env.PLAY_STATES_OUT || path.join(ROOT, "audit/play-states/replica");
const ALLOW_ANY_REPLY = process.env.ALLOW_ANY_REPLY === "1";
const [VP_W, VP_H] = (process.env.PLAY_VIEWPORT || "1440x900").split("x");
const STATES = ["setup", "active", "e4", "hint", "danger", "better", "plans1", "plans2"];
const THRESHOLD = 0.0025;
const wait = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function ab(...args) {
  try { return execFileSync("agent-browser", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim(); }
  catch { return ""; }
}
function ev(js) {
  const raw = ab("eval", js);
  try {
    const once = JSON.parse(raw);
    if (typeof once === "string") { try { return JSON.parse(once); } catch { return once; } }
    return once;
  } catch { return raw; }
}
function snap(name) {
  const js = "(() => { const t=document.querySelector('.talk'); const dlg=document.querySelector('dialog.moment'); const main=document.querySelector('main'); const r=dlg?dlg.getBoundingClientRect():null; return JSON.stringify({url:location.pathname+location.search,h:document.body.scrollHeight,sw:document.documentElement.scrollWidth,heading:document.querySelector('h1')?.innerText||'',status:document.querySelector('main > p')?.innerText||'',buttons:[...document.querySelectorAll('button')].map(b=>b.innerText.trim()||b.getAttribute('aria-label')||'').filter(Boolean),talk:t?t.innerText:'',modal:dlg?{open:dlg.open,label:dlg.getAttribute('aria-label'),rect:r?[r.x,r.y,r.width,r.height]:null,text:dlg.innerText.slice(0,1200)}:null,mainText:main?main.innerText.slice(0,1800):''}) })()";
  const raw = ab("eval", js);
  let d = raw; try { const once = JSON.parse(raw); d = typeof once === "string" ? JSON.parse(once) : once; } catch { /* keep raw */ }
  writeFileSync(path.join(OUT, name + ".json"), JSON.stringify(d, null, 1));
  ab("screenshot", "--full", path.join(OUT, name + ".png"));
}
const clickText = (prefix) => ev(`(() => { const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim().startsWith(${JSON.stringify(prefix)})); if(b){b.click(); return b.innerText.trim()} return 'MISSING'; })()`);
const clickSq = (sq) => ev(`(() => { const q=document.querySelector('[data-square="${sq}"]'); if(q){q.click(); return 'ok'} return 'MISSING'; })()`);

mkdirSync(OUT, { recursive: true });
ab("open", BASE + "/play"); ab("set", "viewport", VP_W, VP_H); ab("set", "media", "reduced-motion"); wait(1800);
ev("localStorage.clear(); location.reload(); 'ok'"); wait(2200);
snap("setup");
clickText("Start playing"); wait(1500);
snap("active");
clickSq("e2"); wait(650); clickSq("e4");
let reply = "";
for (let i = 0; i < 34; i++) {
  wait(500);
  reply = ev("(() => { const h=document.querySelector('.talk h2'); return h?h.innerText:''; })()") || "";
  if (typeof reply === "string" && reply.startsWith("I played")) break;
}
wait(900);
snap("e4");
if (reply !== "I played e5.") { if (!ALLOW_ANY_REPLY) { console.error("Expected 'I played e5.', got:", reply); process.exit(1); } }
clickText("Give me a hint"); wait(1500); snap("hint");
clickText("What"); wait(900); snap("danger");
clickText("Who"); wait(900); snap("better");
clickText("Show me plans"); wait(900); snap("plans1");
clickText("Skip to the plans"); wait(900); snap("plans2");
let shown = "";
for (let i = 0; i < 14; i++) {
  shown = ev("(() => { const b=[...document.querySelectorAll('button')].find(x=>x.innerText.trim().startsWith('Show it on the board')); return b?'ok':''; })()") || "";
  if (shown === "ok") break;
  wait(500);
}
clickText("Show it on the board"); wait(1400); snap("modal");
ab("screenshot", path.join(OUT, "modal-viewport.png"));

let failed = 0;
for (const s of STATES) {
  const file = s === "modal" ? "modal-viewport.png" : s + ".png";
  const o = path.join(process.env.ORIGINAL_DIR || "audit/play-states/original", file);
  const r = path.join(process.env.OUT_DIR || "audit/play-states/replica", file);
  if (!existsSync(path.join(ROOT, o)) || !existsSync(path.join(ROOT, r))) { console.log(`${s}: MISSING`); failed++; continue; }
  const out = spawnSync("python3", ["scripts/diff_images.py", o, r], { cwd: ROOT, encoding: "utf8" });
  let d; try { d = JSON.parse((out.stdout || "").trim().split("\n").pop()); } catch { console.log(`${s}: diff error`); failed++; continue; }
  const ok = d.same_size && d.diff_ratio <= THRESHOLD;
  if (!ok) failed++;
  console.log(`${s.padEnd(8)} ${(d.diff_ratio * 100).toFixed(2)}% ${d.same_size ? "same-size" : `size ${d.width}x${d.height}`} ${ok ? "PASS" : "FAIL"}`);
}
const modal = JSON.parse(readFileSync(path.join(ROOT, "audit/play-states/replica/modal.json"), "utf8"));
const base = JSON.parse(readFileSync(path.join(ROOT, "audit/play-states/original/modal.json"), "utf8"));
const rect = modal?.modal?.rect || [];
const baseRect = base?.modal?.rect || [];
const geomOk = Boolean(modal?.modal?.open) && rect.length === 4 && baseRect.length === 4 && Math.abs(rect[2] - baseRect[2]) < 0.51 && Math.abs(rect[3] - baseRect[3]) < 0.51;
if (!geomOk) failed++;
console.log(`modal    ${geomOk ? "PASS" : "FAIL"} rect=${JSON.stringify(rect)}`);
console.log(`Summary: ${STATES.length + 1 - failed}/${STATES.length + 1} checks passed`);
process.exit(failed ? 1 : 0);
